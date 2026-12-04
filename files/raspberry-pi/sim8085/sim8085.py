#!/usr/bin/env python3
"""
sim8085.py - Intel 8085 microprocessor simulator for Raspberry Pi
====================================================================

One file, no extra installs on Raspberry Pi OS. Python 3.7 or newer.

  python3 sim8085.py                    open the desktop window (GUI)
  python3 sim8085.py gui prog.asm       open a program in the window
  python3 sim8085.py run prog.asm       assemble and run in the terminal
  python3 sim8085.py debug prog.asm     step-by-step monitor in the terminal (works over SSH)
  python3 sim8085.py asm prog.asm       show the listing / write an Intel HEX file
  python3 sim8085.py examples           list the built-in example programs
  python3 sim8085.py examples add8      print an example (save it with > add8.asm)

Add --gpio to use real LEDs and switches on the Raspberry Pi GPIO header:
  OUT 01H  -> 8 LEDs    (bit 0..7 = GPIO 17, 27, 22, 5, 6, 13, 19, 26)
  IN  00H  <- 8 switches (bit 0..7 = GPIO 23, 24, 25, 12, 16, 20, 21, 4; switch to GND)
  SIM SOD  -> 1 LED     (GPIO 18)
Pins and port numbers can be changed with --led-pins, --switch-pins, --sod-pin,
--out-port and --in-port.  Run  python3 sim8085.py --help  for everything.

Part of the "Microprocessors and Microcontrollers" library.
"""

import argparse
import os
import re
import sys
import time

__version__ = "1.0"
CLOCK_HZ = 3_000_000  # typical 8085 clock, used for "real speed" and time estimates


# =====================================================================
#  CPU
# =====================================================================

REG = ("B", "C", "D", "E", "H", "L", "M", "A")
RP = ("B", "D", "H", "SP")
RP_STACK = ("B", "D", "H", "PSW")
CC = ("NZ", "Z", "NC", "C", "PO", "PE", "P", "M")
ALU = ("ADD", "ADC", "SUB", "SBB", "ANA", "XRA", "ORA", "CMP")
ALUI = ("ADI", "ACI", "SUI", "SBI", "ANI", "XRI", "ORI", "CPI")
FLAG = {"S": 0x80, "Z": 0x40, "AC": 0x10, "P": 0x04, "CY": 0x01}
FLAG_NAMES = ("S", "Z", "AC", "P", "CY")


class OpInfo:
    """Opcode table entry: text uses d8 / d16 / a16 placeholders; t = T-states (condition true), t2 = false."""
    __slots__ = ("text", "size", "t", "t2")

    def __init__(self, text, size, t, t2=None):
        self.text, self.size, self.t, self.t2 = text, size, t, (t if t2 is None else t2)


OPS = [None] * 256


def _def(op, text, size, t, t2=None):
    OPS[op] = OpInfo(text, size, t, t2)


for _d in range(8):
    for _s in range(8):
        _op = 0x40 | (_d << 3) | _s
        if _op != 0x76:
            _def(_op, "MOV %s,%s" % (REG[_d], REG[_s]), 1, 7 if 6 in (_d, _s) else 4)
for _r in range(8):
    _def(0x06 | (_r << 3), "MVI %s,d8" % REG[_r], 2, 10 if _r == 6 else 7)
    _def(0x04 | (_r << 3), "INR %s" % REG[_r], 1, 10 if _r == 6 else 4)
    _def(0x05 | (_r << 3), "DCR %s" % REG[_r], 1, 10 if _r == 6 else 4)
for _p in range(4):
    _def(0x01 | (_p << 4), "LXI %s,d16" % RP[_p], 3, 10)
    _def(0x03 | (_p << 4), "INX %s" % RP[_p], 1, 6)
    _def(0x0B | (_p << 4), "DCX %s" % RP[_p], 1, 6)
    _def(0x09 | (_p << 4), "DAD %s" % RP[_p], 1, 10)
    _def(0xC5 | (_p << 4), "PUSH %s" % RP_STACK[_p], 1, 12)
    _def(0xC1 | (_p << 4), "POP %s" % RP_STACK[_p], 1, 10)
for _i in range(8):
    for _r in range(8):
        _def(0x80 | (_i << 3) | _r, "%s %s" % (ALU[_i], REG[_r]), 1, 7 if _r == 6 else 4)
    _def(0xC6 | (_i << 3), "%s d8" % ALUI[_i], 2, 7)
for _c in range(8):
    _def(0xC2 | (_c << 3), "J%s a16" % CC[_c], 3, 10, 7)
    _def(0xC4 | (_c << 3), "C%s a16" % CC[_c], 3, 18, 9)
    _def(0xC0 | (_c << 3), "R%s" % CC[_c], 1, 12, 6)
    _def(0xC7 | (_c << 3), "RST %d" % _c, 1, 12)
for _args in (
    (0x00, "NOP", 1, 4), (0x02, "STAX B", 1, 7), (0x12, "STAX D", 1, 7),
    (0x0A, "LDAX B", 1, 7), (0x1A, "LDAX D", 1, 7),
    (0x22, "SHLD a16", 3, 16), (0x2A, "LHLD a16", 3, 16),
    (0x32, "STA a16", 3, 13), (0x3A, "LDA a16", 3, 13),
    (0x07, "RLC", 1, 4), (0x0F, "RRC", 1, 4), (0x17, "RAL", 1, 4), (0x1F, "RAR", 1, 4),
    (0x27, "DAA", 1, 4), (0x2F, "CMA", 1, 4), (0x37, "STC", 1, 4), (0x3F, "CMC", 1, 4),
    (0x20, "RIM", 1, 4), (0x30, "SIM", 1, 4), (0x76, "HLT", 1, 5),
    (0xC3, "JMP a16", 3, 10), (0xCD, "CALL a16", 3, 18), (0xC9, "RET", 1, 10),
    (0xD3, "OUT d8", 2, 10), (0xDB, "IN d8", 2, 10),
    (0xE3, "XTHL", 1, 16), (0xE9, "PCHL", 1, 6), (0xEB, "XCHG", 1, 4),
    (0xF3, "DI", 1, 4), (0xF9, "SPHL", 1, 6), (0xFB, "EI", 1, 4),
):
    _def(*_args)

PARITY = bytes(0x04 if bin(i).count("1") % 2 == 0 else 0 for i in range(256))


def hex2(v):
    return "%02X" % (v & 0xFF)


def hex4(v):
    return "%04X" % (v & 0xFFFF)


class CPU:
    """The 8085: registers, flags, 64 KB memory and 256 I/O ports.

    Hooks you can set:
      on_out(port, value)        called by OUT
      on_in(port) -> int | None  called by IN (return None to read cpu.ports[port])
      on_sod(level)              called when SIM changes the SOD line
      on_write(addr)             called on every memory write
    """

    def __init__(self):
        self.mem = bytearray(0x10000)
        self.ports = bytearray(0x100)
        self.on_out = self.on_in = self.on_sod = self.on_write = None
        self.r = [0] * 8  # B C D E H L (unused) A
        self.reset(0)
        self._exec = [None] * 256
        self._build()

    def reset(self, pc=0):
        self.r[:] = [0] * 8
        self.F = 0
        self.SP = 0xFFFF
        self.PC = pc & 0xFFFF
        self.IE = False       # interrupt enable (EI / DI)
        self.masks = 0x07     # RST 7.5 / 6.5 / 5.5 masks (set = masked)
        self.SOD = 0          # serial output data line
        self.SID = 0          # serial input data line
        self.halted = False
        self.error = ""
        self.cycles = 0
        self.count = 0

    # ---- register pairs -------------------------------------------------
    @property
    def BC(self):
        return (self.r[0] << 8) | self.r[1]

    @BC.setter
    def BC(self, v):
        self.r[0], self.r[1] = (v >> 8) & 0xFF, v & 0xFF

    @property
    def DE(self):
        return (self.r[2] << 8) | self.r[3]

    @DE.setter
    def DE(self, v):
        self.r[2], self.r[3] = (v >> 8) & 0xFF, v & 0xFF

    @property
    def HL(self):
        return (self.r[4] << 8) | self.r[5]

    @HL.setter
    def HL(self, v):
        self.r[4], self.r[5] = (v >> 8) & 0xFF, v & 0xFF

    def flag(self, name):
        return 1 if self.F & FLAG[name] else 0

    def set_flag(self, name, on):
        self.F = (self.F | FLAG[name]) if on else (self.F & ~FLAG[name] & 0xFF)

    # ---- memory -----------------------------------------------------------
    def rd(self, a):
        return self.mem[a & 0xFFFF]

    def wr(self, a, v):
        a &= 0xFFFF
        self.mem[a] = v & 0xFF
        if self.on_write:
            self.on_write(a)

    def fetch(self):
        v = self.mem[self.PC]
        self.PC = (self.PC + 1) & 0xFFFF
        return v

    def fetch16(self):
        lo = self.fetch()
        return lo | (self.fetch() << 8)

    def get_r(self, i):
        return self.mem[(self.r[4] << 8) | self.r[5]] if i == 6 else self.r[i]

    def set_r(self, i, v):
        if i == 6:
            self.wr((self.r[4] << 8) | self.r[5], v)
        else:
            self.r[i] = v & 0xFF

    def get_rp(self, p):
        return self.SP if p == 3 else (self.r[2 * p] << 8) | self.r[2 * p + 1]

    def set_rp(self, p, v):
        v &= 0xFFFF
        if p == 3:
            self.SP = v
        else:
            self.r[2 * p], self.r[2 * p + 1] = v >> 8, v & 0xFF

    def push(self, v):
        self.SP = (self.SP - 1) & 0xFFFF
        self.wr(self.SP, v >> 8)
        self.SP = (self.SP - 1) & 0xFFFF
        self.wr(self.SP, v)

    def pop(self):
        lo = self.mem[self.SP]
        self.SP = (self.SP + 1) & 0xFFFF
        hi = self.mem[self.SP]
        self.SP = (self.SP + 1) & 0xFFFF
        return (hi << 8) | lo

    # ---- flags & ALU --------------------------------------------------------
    def szp(self, res, cy, ac):
        self.F = (res & 0x80) | (0x40 if res == 0 else 0) | (0x10 if ac else 0) | PARITY[res] | (1 if cy else 0)

    def cond(self, c):
        f = self.F
        if c == 0: return not f & 0x40
        if c == 1: return bool(f & 0x40)
        if c == 2: return not f & 0x01
        if c == 3: return bool(f & 0x01)
        if c == 4: return not f & 0x04
        if c == 5: return bool(f & 0x04)
        if c == 6: return not f & 0x80
        return bool(f & 0x80)

    def alu(self, i, v):
        a = self.r[7]
        cin = (self.F & 1) if i in (1, 3) else 0
        if i <= 1:  # ADD, ADC
            r = a + v + cin
            self.r[7] = r & 0xFF
            self.szp(r & 0xFF, r > 0xFF, (a & 0xF) + (v & 0xF) + cin > 0xF)
        elif i in (2, 3, 7):  # SUB, SBB, CMP  (A + ~v + 1 - borrow)
            r = a - v - cin
            res = r & 0xFF
            ac = (a & 0xF) + (~v & 0xF) + (1 - cin) > 0xF
            if i != 7:
                self.r[7] = res
            self.szp(res, r < 0, ac)
        elif i == 4:  # ANA: the 8085 sets AC
            self.r[7] = a & v
            self.szp(a & v, 0, 1)
        elif i == 5:
            self.r[7] = a ^ v
            self.szp(a ^ v, 0, 0)
        else:
            self.r[7] = a | v
            self.szp(a | v, 0, 0)

    # ---- execution ------------------------------------------------------------
    def step(self):
        """Run one instruction. Returns the T-states used (0 if halted)."""
        if self.halted:
            return 0
        pc = self.PC
        op = self.mem[pc]
        fn = self._exec[op]
        if fn is None:
            self.halted = True
            self.error = "Unknown opcode %sH at %sH" % (hex2(op), hex4(pc))
            return 0
        self.PC = (pc + 1) & 0xFFFF
        info = OPS[op]
        t = info.t2 if fn() is False else info.t  # handlers return False when a condition is not met
        self.cycles += t
        self.count += 1
        return t

    def _build(self):
        X, r, mem, cpu = self._exec, self.r, self.mem, self

        def mov_rr(d, s):
            def f(): r[d] = r[s]
            return f

        def mov_rm(d):
            def f(): r[d] = mem[(r[4] << 8) | r[5]]
            return f

        def mov_mr(s):
            def f(): cpu.wr((r[4] << 8) | r[5], r[s])
            return f

        def mvi(d):
            def f(): cpu.set_r(d, cpu.fetch())
            return f

        def inr(x):
            def f():
                v = cpu.get_r(x)
                res = (v + 1) & 0xFF
                cpu.set_r(x, res)
                cpu.szp(res, cpu.F & 1, (v & 0xF) == 0xF)
            return f

        def dcr(x):
            def f():
                v = cpu.get_r(x)
                res = (v - 1) & 0xFF
                cpu.set_r(x, res)
                cpu.szp(res, cpu.F & 1, (v & 0xF) != 0)
            return f

        def lxi(p):
            def f(): cpu.set_rp(p, cpu.fetch16())
            return f

        def inx(p):
            def f(): cpu.set_rp(p, cpu.get_rp(p) + 1)
            return f

        def dcx(p):
            def f(): cpu.set_rp(p, cpu.get_rp(p) - 1)
            return f

        def dad(p):
            def f():
                v = cpu.HL + cpu.get_rp(p)
                cpu.HL = v & 0xFFFF
                cpu.set_flag("CY", v > 0xFFFF)
            return f

        def push(p):
            def f(): cpu.push((r[7] << 8) | cpu.F if p == 3 else cpu.get_rp(p))
            return f

        def pop(p):
            def f():
                v = cpu.pop()
                if p == 3:
                    r[7], cpu.F = v >> 8, v & 0xFF
                else:
                    cpu.set_rp(p, v)
            return f

        def alu_r(i, x):
            def f(): cpu.alu(i, cpu.get_r(x))
            return f

        def alu_i(i):
            def f(): cpu.alu(i, cpu.fetch())
            return f

        def jcc(c):
            def f():
                a = cpu.fetch16()
                if not cpu.cond(c):
                    return False
                cpu.PC = a
            return f

        def ccc(c):
            def f():
                a = cpu.fetch16()
                if not cpu.cond(c):
                    return False
                cpu.push(cpu.PC)
                cpu.PC = a
            return f

        def rcc(c):
            def f():
                if not cpu.cond(c):
                    return False
                cpu.PC = cpu.pop()
            return f

        def rst(n):
            def f():
                cpu.push(cpu.PC)
                cpu.PC = n * 8
            return f

        for d in range(8):
            for s in range(8):
                op = 0x40 | (d << 3) | s
                if op == 0x76:
                    continue
                X[op] = mov_mr(s) if d == 6 else mov_rm(d) if s == 6 else mov_rr(d, s)
        for x in range(8):
            X[0x06 | (x << 3)] = mvi(x)
            X[0x04 | (x << 3)] = inr(x)
            X[0x05 | (x << 3)] = dcr(x)
        for p in range(4):
            X[0x01 | (p << 4)] = lxi(p)
            X[0x03 | (p << 4)] = inx(p)
            X[0x0B | (p << 4)] = dcx(p)
            X[0x09 | (p << 4)] = dad(p)
            X[0xC5 | (p << 4)] = push(p)
            X[0xC1 | (p << 4)] = pop(p)
        for i in range(8):
            for x in range(8):
                X[0x80 | (i << 3) | x] = alu_r(i, x)
            X[0xC6 | (i << 3)] = alu_i(i)
        for c in range(8):
            X[0xC2 | (c << 3)] = jcc(c)
            X[0xC4 | (c << 3)] = ccc(c)
            X[0xC0 | (c << 3)] = rcc(c)
            X[0xC7 | (c << 3)] = rst(c)

        def nop(): pass

        def hlt(): cpu.halted = True

        def stax_b(): cpu.wr(cpu.BC, r[7])

        def stax_d(): cpu.wr(cpu.DE, r[7])

        def ldax_b(): r[7] = mem[cpu.BC]

        def ldax_d(): r[7] = mem[cpu.DE]

        def shld():
            a = cpu.fetch16()
            cpu.wr(a, r[5])
            cpu.wr(a + 1, r[4])

        def lhld():
            a = cpu.fetch16()
            r[5], r[4] = mem[a], mem[(a + 1) & 0xFFFF]

        def sta(): cpu.wr(cpu.fetch16(), r[7])

        def lda(): r[7] = mem[cpu.fetch16()]

        def rlc():
            c = r[7] >> 7
            r[7] = ((r[7] << 1) | c) & 0xFF
            cpu.set_flag("CY", c)

        def rrc():
            c = r[7] & 1
            r[7] = (r[7] >> 1) | (c << 7)
            cpu.set_flag("CY", c)

        def ral():
            c = r[7] >> 7
            r[7] = ((r[7] << 1) | (cpu.F & 1)) & 0xFF
            cpu.set_flag("CY", c)

        def rar():
            c = r[7] & 1
            r[7] = (r[7] >> 1) | ((cpu.F & 1) << 7)
            cpu.set_flag("CY", c)

        def daa():
            a = r[7]
            corr, cy = 0, cpu.F & 1
            if (a & 0x0F) > 9 or cpu.F & 0x10:
                corr |= 0x06
            if a > 0x99 or cy:
                corr |= 0x60
                cy = 1
            res = (a + corr) & 0xFF
            r[7] = res
            cpu.szp(res, cy, (a & 0x0F) + (corr & 0x0F) > 0x0F)

        def cma(): r[7] = ~r[7] & 0xFF

        def stc(): cpu.F |= 1

        def cmc(): cpu.F ^= 1

        def rim(): r[7] = (cpu.SID << 7) | (0x08 if cpu.IE else 0) | (cpu.masks & 7)

        def sim():
            a = r[7]
            if a & 0x08:
                cpu.masks = a & 0x07
            if a & 0x40:
                level = (a >> 7) & 1
                changed = level != cpu.SOD
                cpu.SOD = level
                if changed and cpu.on_sod:
                    cpu.on_sod(level)

        def jmp(): cpu.PC = cpu.fetch16()

        def call():
            a = cpu.fetch16()
            cpu.push(cpu.PC)
            cpu.PC = a

        def ret(): cpu.PC = cpu.pop()

        def out():
            p = cpu.fetch()
            cpu.ports[p] = r[7]
            if cpu.on_out:
                cpu.on_out(p, r[7])

        def inp():
            p = cpu.fetch()
            v = cpu.on_in(p) if cpu.on_in else None
            if v is not None:
                cpu.ports[p] = v & 0xFF
            r[7] = cpu.ports[p]

        def xthl():
            lo, hi = mem[cpu.SP], mem[(cpu.SP + 1) & 0xFFFF]
            cpu.wr(cpu.SP, r[5])
            cpu.wr(cpu.SP + 1, r[4])
            r[5], r[4] = lo, hi

        def pchl(): cpu.PC = cpu.HL

        def xchg():
            r[2], r[3], r[4], r[5] = r[4], r[5], r[2], r[3]

        def di(): cpu.IE = False

        def sphl(): cpu.SP = cpu.HL

        def ei(): cpu.IE = True

        for op, fn in ((0x00, nop), (0x76, hlt), (0x02, stax_b), (0x12, stax_d), (0x0A, ldax_b), (0x1A, ldax_d),
                       (0x22, shld), (0x2A, lhld), (0x32, sta), (0x3A, lda), (0x07, rlc), (0x0F, rrc),
                       (0x17, ral), (0x1F, rar), (0x27, daa), (0x2F, cma), (0x37, stc), (0x3F, cmc),
                       (0x20, rim), (0x30, sim), (0xC3, jmp), (0xCD, call), (0xC9, ret), (0xD3, out),
                       (0xDB, inp), (0xE3, xthl), (0xE9, pchl), (0xEB, xchg), (0xF3, di), (0xF9, sphl),
                       (0xFB, ei)):
            X[op] = fn


def _reg_property(i):
    return property(lambda self: self.r[i], lambda self, v: self.r.__setitem__(i, v & 0xFF))


for _i, _name in enumerate(REG):
    if _name != "M":
        setattr(CPU, _name, _reg_property(_i))


def disassemble(mem, addr):
    """Return (text, size) for the instruction at addr."""
    op = mem[addr & 0xFFFF]
    info = OPS[op]
    if info is None:
        return "DB %sH" % hex2(op), 1
    b1, b2 = mem[(addr + 1) & 0xFFFF], mem[(addr + 2) & 0xFFFF]
    w = hex4(b1 | (b2 << 8)) + "H"
    return info.text.replace("d16", w).replace("a16", w).replace("d8", hex2(b1) + "H"), info.size


# =====================================================================
#  Assembler
# =====================================================================

class AsmError(Exception):
    pass


ASM, FIXED, IMM, SIZE = {}, {}, {}, {}
for _op, _info in enumerate(OPS):
    if _info is None:
        continue
    _parts = _info.text.split(" ", 1)
    _mn = _parts[0]
    if _mn == "RST":
        SIZE["RST"], FIXED["RST"], IMM["RST"] = 1, 0, 0
        continue
    _rest = _parts[1].split(",") if len(_parts) > 1 else []
    _imm = 8 if "d8" in _rest else 16 if ("d16" in _rest or "a16" in _rest) else 0
    _fixed = [p for p in _rest if p not in ("d8", "d16", "a16")]
    ASM[_mn + "|" + ",".join(_fixed)] = (_op, _imm)
    FIXED[_mn], IMM[_mn], SIZE[_mn] = len(_fixed), _imm, _info.size

REGISTER_NAMES = {"A", "B", "C", "D", "E", "H", "L", "M", "SP", "PSW"}
LABEL_RE = re.compile(r"^([A-Za-z_.?@][\w.?@]*)\s*:", re.ASCII)
EQU_RE = re.compile(r"^([A-Za-z_.?@][\w.?@]*)\s+EQU\s+(.+)$", re.ASCII | re.IGNORECASE)
TOKEN_RE = re.compile(r"(0x[0-9a-f]+|[0-9][0-9a-z]*|[a-z_.?@][\w.?@]*)", re.ASCII | re.IGNORECASE)


def strip_comment(line):
    quote = None
    for i, c in enumerate(line):
        if quote:
            if c == quote:
                quote = None
        elif c in "'\"":
            quote = c
        elif c == ";":
            return line[:i]
    return line


def split_operands(s):
    out, cur, quote, depth = [], "", None, 0
    for c in s:
        if quote:
            cur += c
            if c == quote:
                quote = None
            continue
        if c in "'\"":
            quote = c
            cur += c
            continue
        if c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
        if c == "," and depth == 0:
            out.append(cur.strip())
            cur = ""
            continue
        cur += c
    if cur.strip() or out:
        out.append(cur.strip())
    return out


def parse_number(tok, plain_hex=False):
    m = re.match(r"^0x([0-9a-f]+)$", tok, re.I)
    if m:
        return int(m.group(1), 16)
    m = re.match(r"^([0-9][0-9a-f]*)h$", tok, re.I)
    if m:
        return int(m.group(1), 16)
    if plain_hex:
        if re.match(r"^[0-9][0-9a-f]*$", tok, re.I):
            return int(tok, 16)
    else:
        m = re.match(r"^([01]+)b$", tok, re.I)
        if m:
            return int(m.group(1), 2)
        m = re.match(r"^([0-7]+)[oq]$", tok, re.I)
        if m:
            return int(m.group(1), 8)
        m = re.match(r"^([0-9]+)d?$", tok, re.I)
        if m:
            return int(m.group(1), 10)
    if tok[:1].isdigit():
        raise AsmError('"%s" is not a valid number. Hex numbers need an H at the end (e.g. 2050H).' % tok)
    raise AsmError('"%s" is not a valid number.' % tok)


def evaluate(expr, symbols, pc, plain_hex=False, allow_undefined=False, on_warn=None):
    """Evaluate an expression with + - * / ( ), numbers, 'c', labels and $."""
    src = expr.strip()
    if not src:
        raise AsmError("Missing value.")
    pos = [0]

    def peek():
        while pos[0] < len(src) and src[pos[0]] in " \t":
            pos[0] += 1
        return src[pos[0]] if pos[0] < len(src) else None

    def factor():
        c = peek()
        if c == "-":
            pos[0] += 1
            return -factor()
        if c == "+":
            pos[0] += 1
            return factor()
        if c == "(":
            pos[0] += 1
            v = total()
            if peek() != ")":
                raise AsmError('Missing ")" in "%s".' % src)
            pos[0] += 1
            return v
        if c in ("'", '"'):
            end = src.find(c, pos[0] + 1)
            if end < 0:
                raise AsmError("Missing closing quote in %s." % src)
            s = src[pos[0] + 1:end]
            pos[0] = end + 1
            if len(s) == 1:
                return ord(s)
            if len(s) == 2:
                return (ord(s[0]) << 8) | ord(s[1])
            raise AsmError("'%s' is too long. Use DB for text." % s)
        if c == "$":
            pos[0] += 1
            return pc
        m = TOKEN_RE.match(src, pos[0])
        if not m:
            raise AsmError('Unexpected "%s" in "%s".' % (src[pos[0]:], src))
        pos[0] = m.end()
        tok = m.group(1)
        if tok[0].isdigit():
            v = parse_number(tok, plain_hex)
            if not plain_hex and re.match(r"^[0-9]{4,}$", tok) and on_warn:
                on_warn("%s is read as decimal (= %sH). Write %sH if you meant hex." % (tok, hex4(v), tok))
            return v
        name = tok.upper()
        if name in symbols:
            return symbols[name]
        if allow_undefined:
            return 0
        if re.match(r"^[A-F][0-9A-F]*H$", name):
            raise AsmError('Unknown label "%s". If you meant a hex number, start it with 0 (0%s).' % (tok, tok))
        raise AsmError('Unknown label "%s".' % tok)

    def term():
        v = factor()
        while True:
            c = peek()
            if c == "*":
                pos[0] += 1
                v *= factor()
            elif c == "/":
                pos[0] += 1
                d = factor()
                if not d:
                    raise AsmError("Division by zero.")
                v = int(v / d)
            else:
                return v

    def total():
        v = term()
        while True:
            c = peek()
            if c == "+":
                pos[0] += 1
                v += term()
            elif c == "-":
                pos[0] += 1
                v -= term()
            else:
                return v

    v = total()
    if peek() is not None:
        raise AsmError('Unexpected "%s" in "%s".' % (src[pos[0]:], src))
    return v


class Line:
    __slots__ = ("n", "raw", "label", "mn", "operands", "addr", "size")

    def __init__(self, n, raw):
        self.n, self.raw = n, raw
        self.label, self.mn, self.operands = None, None, []
        self.addr, self.size = 0, 0


def parse_line(line):
    s = strip_comment(line.raw).strip()
    m = LABEL_RE.match(s)
    if m:
        line.label = m.group(1).upper()
        s = s[m.end():].strip()
    if not line.label:
        m = EQU_RE.match(s)
        if m:
            line.label, line.mn, line.operands = m.group(1).upper(), "EQU", [m.group(2).strip()]
            return
    if not s:
        return
    parts = s.split(None, 1)
    line.mn = parts[0].upper()
    line.operands = split_operands(parts[1]) if len(parts) > 1 else []


class Program:
    """Result of assemble(): ok, errors, warnings, listing, image, symbols, start, line_of_addr."""

    def __init__(self):
        self.errors = []        # [(line, message)]
        self.warnings = []      # [(line, message)]
        self.listing = []       # [dict(line, addr, bytes, src)]
        self.image = {}         # addr -> byte
        self.symbols = {}
        self.line_of_addr = {}  # instruction address -> source line
        self.start = 0

    @property
    def ok(self):
        return not self.errors


def _db_bytes(operands, symbols, pc, plain_hex, allow_undefined=False):
    out = []
    for o in operands:
        m = re.match(r"""^(['"])(.*)\1$""", o)
        if m and len(m.group(2)) != 1:
            out.extend(ord(ch) & 0xFF for ch in m.group(2))
            continue
        v = evaluate(o, symbols, pc + len(out), plain_hex, allow_undefined)
        if v < -128 or v > 255:
            raise AsmError("DB value %s does not fit in a byte (0-FFH)." % o)
        out.append(v & 0xFF)
    return out


def _describe(mn):
    keys = [k for k in ASM if k.startswith(mn + "|")]
    key = next((k for k in keys if re.search(r"\|A(,|$)", k)), None) or \
        next((k for k in keys if re.search(r"\|H(,|$)", k)), None) or keys[0]
    sample = OPS[ASM[key][0]].text.replace("d16", "2050H").replace("a16", "2050H").replace("d8", "05H")
    n_fixed, imm = FIXED[mn], IMM[mn]
    parts = []
    if n_fixed == 2:
        parts.append("two registers")
    elif n_fixed == 1:
        parts.append("a register pair" if re.search(r"LXI|INX|DCX|DAD|PUSH|POP|LDAX|STAX", mn) else "a register")
    if imm == 8:
        parts.append("an 8-bit value")
    if imm == 16:
        parts.append("an address" if re.search(r"^(J|C)|CALL|LDA|STA|LHLD|SHLD", mn) and mn != "LXI" else "a 16-bit value")
    return "%s (e.g. %s)" % (" and ".join(parts) if parts else "no operands", sample)


def _encode(line, symbols, plain_hex, warn):
    mn, ops = line.mn, line.operands

    def val(expr, bits):
        v = evaluate(expr, symbols, line.addr, plain_hex, on_warn=warn)
        hi, lo = (0xFF, -128) if bits == 8 else (0xFFFF, -32768)
        if v < lo or v > hi:
            shown = expr if str(v) == expr.strip() else "%s = %d" % (expr, v)
            raise AsmError("%s does not fit in %d bits (max %s)." % (shown, bits, "FFH" if bits == 8 else "FFFFH"))
        return v & hi

    if mn == "RST":
        if len(ops) != 1:
            raise AsmError("RST needs a number 0-7, e.g. RST 1.")
        n = val(ops[0], 8)
        if n > 7:
            raise AsmError("RST number must be 0-7.")
        return [0xC7 | (n << 3)]
    n_fixed, imm = FIXED[mn], IMM[mn]
    if len(ops) != n_fixed + (1 if imm else 0) or any(o == "" for o in ops):
        raise AsmError("%s needs %s." % (mn, _describe(mn)))
    fixed = [o.upper() for o in ops[:n_fixed]]
    entry = ASM.get(mn + "|" + ",".join(fixed))
    if entry is None:
        if mn == "MOV" and fixed == ["M", "M"]:
            raise AsmError("MOV M,M does not exist (that opcode is HLT).")
        raise AsmError('"%s %s" is not valid. %s needs %s.' % (mn, ",".join(ops[:n_fixed]), mn, _describe(mn)))
    out = [entry[0]]
    if imm == 8:
        out.append(val(ops[n_fixed], 8))
    elif imm == 16:
        v = val(ops[n_fixed], 16)
        out += [v & 0xFF, v >> 8]
    return out


def assemble(source, plain_hex=False):
    """Two-pass assembler. Returns a Program."""
    prog = Program()
    symbols = prog.symbols
    lines = [Line(i + 1, raw) for i, raw in enumerate(source.replace("\r\n", "\n").replace("\r", "\n").split("\n"))]
    for ln in lines:
        try:
            parse_line(ln)
        except AsmError as e:
            prog.errors.append((ln.n, str(e)))

    def err(ln, msg):
        prog.errors.append((ln.n, msg))

    # ---- pass 1: addresses and symbols ----
    pc = 0
    for ln in lines:
        ln.addr = pc
        if ln.mn == "EQU":
            if not ln.label:
                err(ln, "EQU needs a name, e.g. COUNT EQU 10.")
                continue
            try:
                symbols[ln.label] = evaluate(ln.operands[0] if ln.operands else "", symbols, pc, plain_hex)
            except AsmError as e:
                err(ln, "EQU: %s (EQU values must use names defined above them)." % e)
            continue
        if ln.label:
            if ln.label in symbols:
                err(ln, 'Label "%s" is defined twice.' % ln.label)
            elif ln.label in REGISTER_NAMES:
                err(ln, '"%s" is a register name and can\'t be a label.' % ln.label)
            symbols[ln.label] = pc
        if not ln.mn:
            continue
        ln.size = 0
        try:
            first = ln.operands[0] if ln.operands else ""
            if ln.mn == "ORG":
                pc = evaluate(first, symbols, pc, plain_hex) & 0xFFFF
                ln.addr = pc
            elif ln.mn == "END":
                pass
            elif ln.mn == "DS":
                ln.size = evaluate(first, symbols, pc, plain_hex)
                if not 0 <= ln.size <= 0xFFFF:
                    raise AsmError("DS size must be 0-FFFFH.")
            elif ln.mn == "DW":
                ln.size = 2 * len(ln.operands)
            elif ln.mn == "DB":
                ln.size = len(_db_bytes(ln.operands, symbols, pc, plain_hex, allow_undefined=True))
            elif ln.mn in SIZE:
                ln.size = SIZE[ln.mn]
            else:
                err(ln, 'Unknown instruction "%s".' % ln.mn)
        except AsmError as e:
            err(ln, str(e))
        if ln.mn != "ORG":
            pc = (pc + (ln.size or 0)) & 0xFFFF
        if ln.mn == "END":
            break

    # ---- pass 2: encode ----
    error_lines = {n for n, _ in prog.errors}
    start = None
    ended = False
    for ln in lines:
        row = {"line": ln.n, "addr": None, "bytes": [], "src": ln.raw}
        prog.listing.append(row)
        if ended:
            continue
        if ln.mn == "END":
            ended = True
            continue
        if ln.mn == "EQU":
            continue
        if ln.mn == "ORG" or (not ln.mn and ln.label):
            row["addr"] = ln.addr
            continue
        if not ln.mn:
            continue
        row["addr"] = ln.addr
        if ln.n in error_lines:
            continue

        def warn(msg, n=ln.n):
            if (n, msg) not in prog.warnings:
                prog.warnings.append((n, msg))

        try:
            data = []
            if ln.mn == "DB":
                data = _db_bytes(ln.operands, symbols, ln.addr, plain_hex)
            elif ln.mn == "DW":
                for o in ln.operands:
                    v = evaluate(o, symbols, ln.addr, plain_hex, on_warn=warn)
                    if v < -32768 or v > 0xFFFF:
                        raise AsmError("DW value %s does not fit in 16 bits." % o)
                    data += [v & 0xFF, (v >> 8) & 0xFF]
            elif ln.mn == "DS":
                pass
            else:
                data = _encode(ln, symbols, plain_hex, warn)
                prog.line_of_addr[ln.addr] = ln.n
                if start is None:
                    start = ln.addr
            for k, b in enumerate(data):
                a = (ln.addr + k) & 0xFFFF
                if a in prog.image:
                    raise AsmError("Overlaps code or data already placed at %sH." % hex4(a))
                prog.image[a] = b
            row["bytes"] = data
        except AsmError as e:
            err(ln, str(e))

    prog.errors.sort(key=lambda e: e[0])
    prog.start = start if start is not None else (min(prog.image) if prog.image else 0)
    return prog


def intel_hex(image):
    """Intel HEX text for an image {addr: byte} (for EPROM programmers and some trainer kits)."""
    lines = []
    addrs = sorted(image)
    i = 0
    while i < len(addrs):
        start = addrs[i]
        chunk = [image[start]]
        i += 1
        while i < len(addrs) and addrs[i] == start + len(chunk) and len(chunk) < 16:
            chunk.append(image[addrs[i]])
            i += 1
        rec = [len(chunk), start >> 8, start & 0xFF, 0] + chunk
        lines.append(":" + "".join("%02X" % b for b in rec) + "%02X" % ((-sum(rec)) & 0xFF))
    lines.append(":00000001FF")
    return "\n".join(lines) + "\n"


# =====================================================================
#  Example programs
# =====================================================================

EXAMPLES = [
    ("add8", "Add two 8-bit numbers", """; Add two 8-bit numbers
; Input : 2050H, 2051H     Output: 2052H = sum, 2053H = carry

        ORG 2000H
        LXI H,2050H   ; HL points to the first number
        MOV A,M       ; A = first number
        INX H
        ADD M         ; A = A + second number
        MVI C,00H     ; C = carry (starts at 0)
        JNC SKIP
        INR C         ; there was a carry
SKIP:   INX H
        MOV M,A       ; sum   -> 2052H
        INX H
        MOV M,C       ; carry -> 2053H
        HLT

        ORG 2050H
        DB 0F0H, 25H  ; F0H + 25H = 115H
"""),
    ("add16", "Add two 16-bit numbers", """; Add two 16-bit numbers with DAD
; Input : 2050H-2051H, 2052H-2053H (low byte first)
; Output: 2054H-2055H = sum, 2056H = carry

        ORG 2000H
        LHLD 2050H    ; HL = first number
        XCHG          ; DE = first number
        LHLD 2052H    ; HL = second number
        MVI A,00H     ; A = carry
        DAD D         ; HL = HL + DE, CY = carry
        JNC NOCARRY
        INR A
NOCARRY: SHLD 2054H   ; store the sum
        STA 2056H     ; store the carry
        HLT

        ORG 2050H
        DW 9A34H, 8A34H   ; 9A34H + 8A34H = 12468H
"""),
    ("multiply", "Multiply two 8-bit numbers", """; Multiply two 8-bit numbers by repeated addition
; Input : 2050H = multiplicand, 2051H = multiplier
; Output: 2052H-2053H = 16-bit product

        ORG 2000H
        LDA 2050H
        MOV E,A
        MVI D,00H     ; DE = multiplicand
        LDA 2051H
        MOV C,A       ; C = multiplier (loop counter)
        LXI H,0000H   ; HL = product
        ORA A         ; multiplier = 0 ?
        JZ DONE
LOOP:   DAD D         ; product = product + multiplicand
        DCR C
        JNZ LOOP
DONE:   SHLD 2052H
        HLT

        ORG 2050H
        DB 0AH, 05H   ; 10 x 5 = 50 = 0032H
"""),
    ("largest", "Largest number in an array", """; Find the largest number in an array
; Input : 2050H = count, 2051H... = numbers
; Output: 2060H = largest number

        ORG 2000H
        LXI H,2050H
        MOV C,M       ; C = count
        INX H
        MOV A,M       ; A = first number
        DCR C
LOOP:   INX H
        CMP M         ; compare A with the next number
        JNC SKIP      ; A >= M: keep A
        MOV A,M       ; new largest
SKIP:   DCR C
        JNZ LOOP
        STA 2060H
        HLT

        ORG 2050H
        DB 05H                       ; 5 numbers
        DB 12H, 7FH, 3CH, 0A5H, 44H
"""),
    ("block", "Block transfer", """; Copy a block of 5 bytes from 2050H to 2070H

        ORG 2000H
        LXI H,2050H   ; source
        LXI D,2070H   ; destination
        MVI C,05H     ; number of bytes
LOOP:   MOV A,M
        STAX D
        INX H
        INX D
        DCR C
        JNZ LOOP
        HLT

        ORG 2050H
        DB 11H, 22H, 33H, 44H, 55H
"""),
    ("bcd", "BCD addition (DAA)", """; Add two BCD numbers
; Input : 2050H, 2051H     Output: 2052H = BCD sum, 2053H = carry

        ORG 2000H
        LDA 2050H
        MOV B,A
        LDA 2051H
        ADD B
        DAA           ; decimal adjust
        STA 2052H
        MVI A,00H     ; MVI does not change the flags
        RAL           ; move the carry into bit 0
        STA 2053H
        HLT

        ORG 2050H
        DB 58H, 67H   ; 58 + 67 = 125
"""),
    ("ones", "Count the 1 bits in a byte", """; Count how many bits are 1 in a byte
; Input : 2050H     Output: 2051H = number of 1s

        ORG 2000H
        LDA 2050H
        MVI B,00H     ; counter
        MVI C,08H     ; 8 bits to check
LOOP:   RLC           ; bit 7 -> carry
        JNC SKIP
        INR B
SKIP:   DCR C
        JNZ LOOP
        MOV A,B
        STA 2051H
        HLT

        ORG 2050H
        DB 0B5H       ; 1011 0101 has five 1s
"""),
    ("sort", "Sort an array (bubble sort)", """; Sort numbers in ascending order (bubble sort)
; Input : 2050H = count, 2051H... = numbers (sorted in place)

        ORG 2000H
        LXI H,2050H
        MOV C,M       ; C = count
        DCR C         ; number of passes = count - 1
OUTER:  LXI H,2050H
        MOV D,M
        DCR D         ; comparisons per pass = count - 1
        INX H
INNER:  MOV A,M
        INX H
        CMP M
        JC NOSWAP     ; A < next: already in order
        JZ NOSWAP
        MOV B,M       ; swap the two numbers
        MOV M,A
        DCX H
        MOV M,B
        INX H
NOSWAP: DCR D
        JNZ INNER
        DCR C
        JNZ OUTER
        HLT

        ORG 2050H
        DB 05H
        DB 45H, 12H, 0F0H, 07H, 33H
"""),
    ("square", "Subroutine and stack (square)", """; Square a number using a subroutine
; Input : 2050H     Output: 2051H = number x number

        ORG 2000H
        LXI SP,27FFH  ; set up the stack
        LDA 2050H
        CALL SQUARE
        STA 2051H
        HLT

; SQUARE: A = A x A   (B and C are saved on the stack)
SQUARE: PUSH B
        MOV B,A
        MOV C,A
        XRA A         ; A = 0
SQLOOP: ADD B
        DCR C
        JNZ SQLOOP
        POP B
        RET

        ORG 2050H
        DB 0CH        ; 12 x 12 = 144 = 90H
"""),
    ("ports", "Count on an output port", """; Send 0 to 9 to output port 01H
; With --gpio the count appears on the LEDs (use the Slow or Real speed)

        ORG 2000H
        MVI A,00H
LOOP:   OUT 01H       ; show A on port 01H
        INR A
        CPI 0AH       ; stop after 9
        JNZ LOOP
        HLT
"""),
    ("chaser", "GPIO: LED chaser (runs until stopped)", """; Light one LED at a time, moving left, forever.
; Wire 8 LEDs to the GPIO pins for port 01H and run with --gpio
; at Real speed. Press Stop (or Ctrl+C in the terminal) to end.

        ORG 2000H
        LXI SP,27FFH
        MVI A,01H     ; start with bit 0
LOOP:   OUT 01H       ; show A on the LEDs
        CALL DELAY
        RLC           ; move the light one place left
        JMP LOOP

; DELAY: about 0.25 s at 3 MHz (31250 x 24 T-states)
DELAY:  PUSH PSW
        LXI D,7A12H
DLOOP:  DCX D
        MOV A,D
        ORA E
        JNZ DLOOP
        POP PSW
        RET
"""),
    ("switches", "GPIO: copy switches to LEDs (runs until stopped)", """; Read 8 switches on input port 00H and show them on the
; LEDs on output port 01H, forever. Run with --gpio, or tick
; the switches in the window. Press Stop (or Ctrl+C) to end.

        ORG 2000H
LOOP:   IN 00H        ; read the switches
        OUT 01H       ; copy them to the LEDs
        JMP LOOP
"""),
]
EXAMPLE_IDS = [e[0] for e in EXAMPLES]


def get_example(eid):
    for e in EXAMPLES:
        if e[0] == eid:
            return e
    raise SystemExit("Unknown example '%s'. Choose one of: %s" % (eid, ", ".join(EXAMPLE_IDS)))


# =====================================================================
#  GPIO bridge (Raspberry Pi pins <-> 8085 I/O ports)
# =====================================================================

DEFAULT_LED_PINS = (17, 27, 22, 5, 6, 13, 19, 26)       # bit 0 ... bit 7 of the output port
DEFAULT_SWITCH_PINS = (23, 24, 25, 12, 16, 20, 21, 4)   # bit 0 ... bit 7 of the input port
DEFAULT_SOD_PIN = 18
PHYSICAL_PIN = {4: 7, 5: 29, 6: 31, 12: 32, 13: 33, 16: 36, 17: 11, 18: 12, 19: 35, 20: 38, 21: 40,
                22: 15, 23: 16, 24: 18, 25: 22, 26: 37, 27: 13}


class GPIOBridge:
    """Connects an output port to LEDs, an input port to switches (to GND) and SOD to an LED."""

    def __init__(self, out_port=0x01, in_port=0x00, led_pins=DEFAULT_LED_PINS,
                 switch_pins=DEFAULT_SWITCH_PINS, sod_pin=DEFAULT_SOD_PIN):
        try:
            from gpiozero import LED, Button
        except ImportError:
            raise RuntimeError("gpiozero is not installed. On Raspberry Pi OS: sudo apt install python3-gpiozero")
        self.out_port, self.in_port = out_port, in_port
        self.devices = []
        try:
            self.leds = [LED(p) for p in led_pins]
            self.devices += self.leds
            self.switches = [Button(p, pull_up=True) for p in switch_pins]
            self.devices += self.switches
            self.sod = LED(sod_pin) if sod_pin is not None else None
            if self.sod:
                self.devices.append(self.sod)
        except Exception as e:
            self.close()
            raise RuntimeError("Could not open the GPIO pins (%s). Are you on a Raspberry Pi, and is another "
                               "program using these pins?" % e)

    def write(self, value):
        for bit, led in enumerate(self.leds):
            led.value = (value >> bit) & 1

    def read(self):
        v = 0
        for bit, sw in enumerate(self.switches):
            if sw.is_pressed:
                v |= 1 << bit
        return v

    def set_sod(self, level):
        if self.sod:
            self.sod.value = level

    def attach(self, cpu):
        prev_out = cpu.on_out

        def on_out(port, value):
            if port == self.out_port:
                self.write(value)
            if prev_out:
                prev_out(port, value)

        def on_in(port):
            return self.read() if port == self.in_port else None

        cpu.on_out, cpu.on_in, cpu.on_sod = on_out, on_in, self.set_sod
        self.write(cpu.ports[self.out_port])
        self.set_sod(cpu.SOD)

    def close(self):
        for d in self.devices:
            try:
                d.close()
            except Exception:
                pass
        self.devices = []

    def describe(self, led_pins, switch_pins, sod_pin):
        def pins(ps):
            return ", ".join("GPIO%d (pin %s)" % (p, PHYSICAL_PIN.get(p, "?")) for p in ps)
        return ("GPIO on: OUT %sH -> LEDs bit0..7 = %s\n        IN %sH <- switches bit0..7 = %s%s"
                % (hex2(self.out_port), pins(led_pins), hex2(self.in_port), pins(switch_pins),
                   ("\n        SOD -> %s" % pins([sod_pin])) if sod_pin is not None else ""))


# =====================================================================
#  Terminal helpers
# =====================================================================

def fmt_flags(cpu):
    return " ".join("%s=%d" % (f, cpu.flag(f)) for f in FLAG_NAMES)


def fmt_regs(cpu):
    return ("A=%s  B=%s C=%s  D=%s E=%s  H=%s L=%s  SP=%s  PC=%s   %s"
            % (hex2(cpu.A), hex2(cpu.B), hex2(cpu.C), hex2(cpu.D), hex2(cpu.E), hex2(cpu.H), hex2(cpu.L),
               hex4(cpu.SP), hex4(cpu.PC), fmt_flags(cpu)))


def fmt_time(cycles):
    us = cycles / CLOCK_HZ * 1e6
    if us < 1000:
        return "%.1f us" % us
    if us < 1e6:
        return "%.2f ms" % (us / 1000)
    return "%.2f s" % (us / 1e6)


def dump(cpu, start, length=16):
    out = []
    a = start & 0xFFF0
    end = start + length
    while a < end:
        row = [cpu.mem[(a + i) & 0xFFFF] for i in range(16)]
        text = "".join(chr(b) if 32 <= b < 127 else "." for b in row)
        out.append("%s  %s  %s" % (hex4(a), " ".join(hex2(b) for b in row), text))
        a += 16
    return "\n".join(out)


def parse_hex(text, maximum=0xFFFF):
    s = text.strip().rstrip("hH")
    if not re.match(r"^[0-9a-fA-F]+$", s):
        raise ValueError("'%s' is not a hex number" % text)
    v = int(s, 16)
    if v > maximum:
        raise ValueError("'%s' is too big (max %X)" % (text, maximum))
    return v


def print_errors(prog, name):
    for n, msg in prog.errors:
        print("%s:%d: error: %s" % (name, n, msg), file=sys.stderr)
    for n, msg in prog.warnings:
        print("%s:%d: warning: %s" % (name, n, msg), file=sys.stderr)


def load_source(args):
    if getattr(args, "example", None):
        eid, title, code = get_example(args.example)
        return code, "example:" + eid
    if not getattr(args, "file", None):
        raise SystemExit("Give a program file, or --example ID (see: python3 sim8085.py examples)")
    with open(args.file, encoding="utf-8", errors="replace") as fh:
        return fh.read(), args.file


def make_cpu(prog):
    cpu = CPU()
    for a, b in prog.image.items():
        cpu.mem[a] = b
    cpu.reset(prog.start)
    return cpu


def setup_gpio(args, cpu):
    if not getattr(args, "gpio", False):
        return None
    led_pins = _pins(args.led_pins, 8, "--led-pins")
    switch_pins = _pins(args.switch_pins, 8, "--switch-pins")
    sod_pin = None if args.sod_pin.lower() == "none" else int(args.sod_pin)
    bridge = GPIOBridge(args.out_port, args.in_port, led_pins, switch_pins, sod_pin)
    bridge.attach(cpu)
    print(bridge.describe(led_pins, switch_pins, sod_pin))
    return bridge


def _pins(text, n, flag):
    try:
        pins = [int(p) for p in text.split(",")]
    except ValueError:
        raise SystemExit("%s needs %d GPIO numbers separated by commas" % (flag, n))
    if len(pins) != n:
        raise SystemExit("%s needs exactly %d GPIO numbers" % (flag, n))
    return pins


class Pacer:
    """Keeps emulation at real 8085 speed (CLOCK_HZ) when enabled."""

    def __init__(self, cpu, real):
        self.cpu, self.real = cpu, real
        self.restart()

    def restart(self):
        self.t0 = time.perf_counter()
        self.c0 = self.cpu.cycles

    def wait(self):
        if self.real:
            ahead = (self.cpu.cycles - self.c0) / CLOCK_HZ - (time.perf_counter() - self.t0)
            if ahead > 0.002:
                time.sleep(ahead)


# =====================================================================
#  Commands: run, asm, examples, debug
# =====================================================================

def cmd_run(args):
    src, name = load_source(args)
    prog = assemble(src, args.hex)
    print_errors(prog, name)
    if not prog.ok:
        return 1
    cpu = make_cpu(prog)
    written = set()
    cpu.on_write = written.add
    if args.verbose_out:
        cpu.on_out = lambda p, v: print("OUT %sH <- %sH  (%s)" % (hex2(p), hex2(v), format(v, "08b")))
    for spec in args.input or []:
        p, v = spec.split("=")
        cpu.ports[parse_hex(p, 0xFF)] = parse_hex(v, 0xFF)
    bridge = setup_gpio(args, cpu)
    pacer = Pacer(cpu, args.speed == "real")
    wall = time.perf_counter()
    stopped = ""
    try:
        while not cpu.halted:
            if args.trace:
                text, _ = disassemble(cpu.mem, cpu.PC)
                print("%sH  %-14s  %s" % (hex4(cpu.PC), text, fmt_regs(cpu)))
            cpu.step()
            if cpu.count >= args.max_steps:
                stopped = "stopped after %d instructions (use --max-steps to allow more)" % args.max_steps
                break
            if (cpu.count & 255) == 0:
                pacer.wait()
    except KeyboardInterrupt:
        stopped = "stopped with Ctrl+C"
    finally:
        if bridge:
            bridge.close()
    wall = time.perf_counter() - wall
    print()
    if cpu.error:
        print("Error: " + cpu.error)
    elif stopped:
        print("Not finished: " + stopped)
    else:
        print("Halted at %sH" % hex4((cpu.PC - 1) & 0xFFFF))
    print(fmt_regs(cpu))
    print("Instructions: %d   T-states: %d (%s at 3 MHz)   took %.3f s"
          % (cpu.count, cpu.cycles, fmt_time(cpu.cycles), wall))
    if written:
        shown = sorted(written)[:48]
        print("Memory written: " + "  ".join("%s=%s" % (hex4(a), hex2(cpu.mem[a])) for a in shown)
              + ("  ..." if len(written) > 48 else ""))
    used_ports = [p for p in range(256) if cpu.ports[p]]
    if used_ports:
        print("Ports: " + "  ".join("%sH=%s" % (hex2(p), hex2(cpu.ports[p])) for p in used_ports))
    for spec in args.dump or []:
        a, _, b = spec.partition(":")
        start = parse_hex(a)
        end = parse_hex(b) if b else start + 15
        print(dump(cpu, start, end - start + 1))
    return 0 if not cpu.error else 1


def cmd_asm(args):
    src, name = load_source(args)
    prog = assemble(src, args.hex)
    print_errors(prog, name)
    if not prog.ok:
        return 1
    for row in prog.listing:
        addr = "" if row["addr"] is None else hex4(row["addr"])
        data = " ".join(hex2(b) for b in row["bytes"])
        if len(row["bytes"]) > 4:
            data = " ".join(hex2(b) for b in row["bytes"][:4]) + " ..."
        print("%-4s  %-12s  %s" % (addr, data, row["src"]))
    print("\n%d bytes, execution starts at %sH" % (len(prog.image), hex4(prog.start)))
    if prog.symbols:
        print("Labels: " + "  ".join("%s=%sH" % (k, hex4(v)) for k, v in sorted(prog.symbols.items(), key=lambda kv: kv[1])))
    if args.ihex:
        with open(args.ihex, "w") as fh:
            fh.write(intel_hex(prog.image))
        print("Wrote Intel HEX file: " + args.ihex)
    return 0


def cmd_examples(args):
    if args.id:
        print(get_example(args.id)[2], end="")
        return 0
    print("Built-in examples (run one with:  python3 sim8085.py run --example ID):\n")
    for eid, title, _ in EXAMPLES:
        print("  %-10s %s" % (eid, title))
    print("\nSave one to a file:  python3 sim8085.py examples add8 > add8.asm")
    return 0


DEBUG_HELP = """Commands (numbers are hex):
  s [n]            step n instructions (default 1)        Enter = repeat last command
  g | r            run until HLT, a breakpoint or Ctrl+C
  b [addr]         toggle a breakpoint at addr / list breakpoints
  m addr [n]       show n bytes of memory (default 64)
  m addr = 35 4A   write bytes into memory starting at addr
  x                show registers and flags
  set R value      set a register: A B C D E H L SP PC, or a flag: S Z AC P CY
  l                show the listing around PC
  in port value    set the value an IN instruction will read
  ports            show I/O ports
  reset            reload the program and reset the registers
  q                quit"""


def cmd_debug(args):
    src, name = load_source(args)
    prog = assemble(src, args.hex)
    print_errors(prog, name)
    if not prog.ok:
        return 1
    cpu = make_cpu(prog)
    bridge = setup_gpio(args, cpu)
    pacer = Pacer(cpu, args.speed == "real")
    breakpoints = set()
    print("8085 monitor - %s loaded, %d bytes, start %sH. Type h for help." % (name, len(prog.image), hex4(prog.start)))

    def show():
        text, _ = disassemble(cpu.mem, cpu.PC)
        print(fmt_regs(cpu))
        print("next  %sH  %s%s" % (hex4(cpu.PC), text, "   (halted)" if cpu.halted else ""))

    def listing_near():
        line = prog.line_of_addr.get(cpu.PC)
        rows = prog.listing
        idx = next((i for i, r in enumerate(rows) if r["line"] == line), 0)
        for r in rows[max(0, idx - 5):idx + 6]:
            mark = "=>" if r["line"] == line else ("* " if r["addr"] in breakpoints and prog.line_of_addr.get(r["addr"]) == r["line"] else "  ")
            addr = "" if r["addr"] is None else hex4(r["addr"])
            print("%s %-4s  %-9s %s" % (mark, addr, " ".join(hex2(b) for b in r["bytes"][:3]), r["src"]))

    show()
    last = "s"
    try:
        while True:
            try:
                line = input("8085> ").strip()
            except EOFError:
                print()
                break
            if not line:
                line = last
            last = line
            parts = line.split()
            c = parts[0].lower()
            try:
                if c in ("q", "quit", "exit"):
                    break
                elif c in ("h", "help", "?"):
                    print(DEBUG_HELP)
                elif c == "s":
                    n = parse_hex(parts[1]) if len(parts) > 1 else 1
                    if cpu.halted:
                        print("Program has halted. Type reset to start again.")
                    for _ in range(n):
                        if cpu.halted:
                            break
                        text, _ = disassemble(cpu.mem, cpu.PC)
                        pc = cpu.PC
                        cpu.step()
                        print("%sH  %-14s -> %s" % (hex4(pc), text, fmt_regs(cpu)))
                    if cpu.error:
                        print("Error: " + cpu.error)
                elif c in ("g", "r", "run", "go"):
                    if cpu.halted:
                        cpu.reset(prog.start)
                    first = True
                    pacer.restart()
                    try:
                        while not cpu.halted:
                            if not first and cpu.PC in breakpoints:
                                print("Breakpoint at %sH" % hex4(cpu.PC))
                                break
                            first = False
                            cpu.step()
                            if (cpu.count & 255) == 0:
                                pacer.wait()
                    except KeyboardInterrupt:
                        print("\nStopped.")
                    if cpu.halted:
                        print(("Error: " + cpu.error) if cpu.error else "Halted. %d instructions, %d T-states (%s)."
                              % (cpu.count, cpu.cycles, fmt_time(cpu.cycles)))
                    show()
                elif c == "b":
                    if len(parts) == 1:
                        print("Breakpoints: " + (" ".join(hex4(b) for b in sorted(breakpoints)) or "none"))
                    else:
                        a = parse_hex(parts[1])
                        if a in breakpoints:
                            breakpoints.discard(a)
                            print("Removed breakpoint at %sH" % hex4(a))
                        else:
                            breakpoints.add(a)
                            print("Breakpoint set at %sH" % hex4(a))
                elif c == "m":
                    a = parse_hex(parts[1])
                    if "=" in parts:
                        vals = parts[parts.index("=") + 1:]
                        for k, v in enumerate(vals):
                            cpu.mem[(a + k) & 0xFFFF] = parse_hex(v, 0xFF)
                        print(dump(cpu, a, len(vals)))
                    else:
                        n = parse_hex(parts[2]) if len(parts) > 2 else 64
                        print(dump(cpu, a, n))
                elif c == "x":
                    show()
                elif c == "set":
                    reg, v = parts[1].upper(), parts[2]
                    if reg in FLAG:
                        cpu.set_flag(reg, int(v) != 0)
                    elif reg in ("SP", "PC"):
                        setattr(cpu, reg, parse_hex(v))
                        cpu.halted, cpu.error = False, ""
                    elif reg in ("A", "B", "C", "D", "E", "H", "L"):
                        setattr(cpu, reg, parse_hex(v, 0xFF))
                    else:
                        raise ValueError("unknown register %s" % reg)
                    show()
                elif c == "l":
                    listing_near()
                elif c == "in":
                    cpu.ports[parse_hex(parts[1], 0xFF)] = parse_hex(parts[2], 0xFF)
                    print("IN %sH will read %sH" % (hex2(parse_hex(parts[1], 0xFF)), hex2(parse_hex(parts[2], 0xFF))))
                elif c == "ports":
                    used = [p for p in range(256) if cpu.ports[p]]
                    print("  ".join("%sH=%s" % (hex2(p), hex2(cpu.ports[p])) for p in used) or "All ports are 00.")
                elif c == "reset":
                    for a, b in prog.image.items():
                        cpu.mem[a] = b
                    cpu.reset(prog.start)
                    show()
                else:
                    print("Unknown command. Type h for help.")
            except (IndexError, ValueError) as e:
                print("Sorry: %s. Type h for help." % (e if str(e) else "missing value"))
    finally:
        if bridge:
            bridge.close()
    return 0


# =====================================================================
#  Desktop window (Tkinter)
# =====================================================================

SPEEDS = ("Full speed", "Real 8085 (3 MHz)", "Fast", "Slow")
AUTOSAVE = os.path.join(os.path.expanduser("~"), ".sim8085_last.asm")


def cmd_gui(args):
    try:
        import tkinter as tk
        from tkinter import ttk, filedialog, messagebox
        import tkinter.font as tkfont
    except ImportError:
        print("The window needs Tkinter. On Raspberry Pi OS: sudo apt install python3-tk\n"
              "Or use the terminal version:  python3 sim8085.py debug program.asm", file=sys.stderr)
        return 1
    if not os.environ.get("DISPLAY") and not os.environ.get("WAYLAND_DISPLAY") and sys.platform.startswith("linux"):
        print("No desktop found (are you connected over SSH?). Use the terminal version instead:\n"
              "  python3 sim8085.py debug program.asm\n  python3 sim8085.py run program.asm", file=sys.stderr)
        return 1
    app = SimulatorWindow(tk, ttk, filedialog, messagebox, tkfont, args)
    app.root.mainloop()
    return 0


class SimulatorWindow:
    def __init__(self, tk, ttk, filedialog, messagebox, tkfont, args):
        self.tk, self.ttk, self.filedialog, self.messagebox = tk, ttk, filedialog, messagebox
        self.args = args
        self.cpu = CPU()
        self.prog = None
        self.dirty = True
        self.running = False
        self.breakpoints = set()
        self.written = set()
        self.prev = {}
        self.filename = None
        self.bridge = None
        self.mem_base = 0x2000
        self.state, self.message = "Ready", ""
        self.cpu.on_write = self.written.add
        self.run_limit = 0

        root = self.root = tk.Tk()
        root.title("8085 Simulator")
        sw, sh = root.winfo_screenwidth(), root.winfo_screenheight()
        font_size = 11 if sh >= 900 else 10 if sh >= 760 else 9
        self.compact = sw < 1000 or sh < 600  # e.g. the 800x480 Raspberry Pi touch display
        root.geometry("%dx%d" % (min(1280, sw), min(820, sh - 40)))
        root.minsize(min(900, sw), min(560, sh - 40))
        if sw <= 1280 or sh <= 800:
            try:
                root.attributes("-zoomed", True)  # small screen (e.g. Raspberry Pi display): maximise
            except tk.TclError:
                pass
        style = ttk.Style(root)
        if "clam" in style.theme_names():
            style.theme_use("clam")
        self.mono = tkfont.nametofont("TkFixedFont").copy()
        self.mono.configure(size=font_size)
        self.mono_bold = self.mono.copy()
        self.mono_bold.configure(weight="bold")
        style.configure("Big.TButton", padding=(10, 4))
        style.configure("Run.TButton", padding=(10, 4), foreground="#2f5f4f")

        self._build_menu()
        self._build_toolbar()
        self._build_body()
        self._bind_keys()

        self.speed.set(SPEEDS[1] if getattr(args, "speed", "") == "real" or getattr(args, "gpio", False) else SPEEDS[0])
        self.plain_hex.set(bool(getattr(args, "hex", False)))
        code = None
        if getattr(args, "example", None):
            code = get_example(args.example)[2]
        elif getattr(args, "file", None):
            code = self._read_file(args.file)
            self.filename = args.file
        elif os.path.exists(AUTOSAVE):
            code = self._read_file(AUTOSAVE)
        self.editor.insert("1.0", code if code and code.strip() else EXAMPLES[0][2])
        self.editor.edit_modified(False)
        self._update_title()
        if getattr(args, "gpio", False):
            self.use_gpio.set(True)
            self.toggle_gpio()
        self.assemble(quiet=True)
        root.protocol("WM_DELETE_WINDOW", self.quit)

    # ---------- layout ----------
    def _build_menu(self):
        tk = self.tk
        m = tk.Menu(self.root)
        f = tk.Menu(m, tearoff=0)
        f.add_command(label="New", command=self.new_file, accelerator="Ctrl+N")
        f.add_command(label="Open...", command=self.open_file, accelerator="Ctrl+O")
        f.add_command(label="Save", command=self.save_file, accelerator="Ctrl+S")
        f.add_command(label="Save as...", command=self.save_as)
        f.add_command(label="Export Intel HEX...", command=self.export_hex)
        f.add_separator()
        f.add_command(label="Quit", command=self.quit, accelerator="Ctrl+Q")
        m.add_cascade(label="File", menu=f)
        e = tk.Menu(m, tearoff=0)
        for eid, title, code in EXAMPLES:
            e.add_command(label=title, command=lambda c=code: self.load_code(c))
        m.add_cascade(label="Examples", menu=e)
        r = tk.Menu(m, tearoff=0)
        r.add_command(label="Assemble", command=self.assemble, accelerator="F7")
        r.add_command(label="Run", command=self.run, accelerator="F5")
        r.add_command(label="Step", command=self.step, accelerator="F10")
        r.add_command(label="Stop", command=self.stop, accelerator="Esc")
        r.add_command(label="Reset", command=self.reset)
        r.add_separator()
        r.add_command(label="Clear memory", command=self.clear_memory)
        r.add_command(label="Remove all breakpoints", command=self.clear_breakpoints)
        m.add_cascade(label="Run", menu=r)
        h = tk.Menu(m, tearoff=0)
        h.add_command(label="How to use", command=self.show_help)
        h.add_command(label="GPIO wiring", command=self.show_wiring)
        h.add_command(label="About", command=lambda: self.messagebox.showinfo(
            "About", "8085 Simulator for Raspberry Pi\nVersion %s\n\nAll 246 instructions, T-states, GPIO I/O." % __version__))
        m.add_cascade(label="Help", menu=h)
        self.root.config(menu=m)

    def _build_toolbar(self):
        tk, ttk = self.tk, self.ttk
        bar = ttk.Frame(self.root, padding=(8, 6))
        bar.pack(side="top", fill="x")
        bar2 = bar
        if self.compact:
            bar2 = ttk.Frame(self.root, padding=(8, 0, 8, 4))
            bar2.pack(side="top", fill="x")
        ttk.Button(bar, text="Assemble", style="Big.TButton", command=self.assemble).pack(side="left", padx=2)
        self.btn_run = ttk.Button(bar, text="Run" if self.compact else "Run  (F5)", style="Run.TButton", command=self.run)
        self.btn_run.pack(side="left", padx=2)
        self.btn_step = ttk.Button(bar, text="Step" if self.compact else "Step  (F10)", style="Big.TButton", command=self.step)
        self.btn_step.pack(side="left", padx=2)
        self.btn_stop = ttk.Button(bar, text="Stop", style="Big.TButton", command=self.stop, state="disabled")
        self.btn_stop.pack(side="left", padx=2)
        ttk.Button(bar, text="Reset", style="Big.TButton", command=self.reset).pack(side="left", padx=2)
        ttk.Label(bar2, text="Speed" if self.compact else "   Speed").pack(side="left")
        self.speed = tk.StringVar()
        ttk.Combobox(bar2, textvariable=self.speed, values=SPEEDS, state="readonly", width=17).pack(side="left", padx=4)
        self.plain_hex = tk.BooleanVar()
        ttk.Checkbutton(bar2, text="Numbers without H are hex", variable=self.plain_hex,
                        command=self._mark_dirty).pack(side="left", padx=8)
        self.use_gpio = tk.BooleanVar()
        ttk.Checkbutton(bar2, text="Use GPIO pins", variable=self.use_gpio, command=self.toggle_gpio).pack(side="left", padx=4)
        self.status = ttk.Label(self.root, padding=(10, 2), anchor="w")
        self.status.pack(side="top", fill="x")

    def _build_body(self):
        tk, ttk = self.tk, self.ttk
        pw = ttk.PanedWindow(self.root, orient="horizontal")
        pw.pack(side="top", fill="both", expand=True, padx=8, pady=(0, 8))
        left = ttk.PanedWindow(pw, orient="vertical")   # program above listing, resizable
        right = ttk.Frame(pw)
        pw.add(left, weight=1 if self.compact else 3)
        pw.add(right, weight=1 if self.compact else 2)
        cpu_parent = mem_parent = right
        if self.compact:  # put the divider at 42% so all 16 memory columns fit
            self.root.after(200, lambda: pw.sashpos(0, int(self.root.winfo_width() * 0.42)))
        if self.compact:  # small screen: CPU & I/O and Memory as tabs
            nb = ttk.Notebook(right)
            nb.pack(fill="both", expand=True)
            cpu_parent, mem_parent = ttk.Frame(nb, padding=2), ttk.Frame(nb, padding=2)
            nb.add(cpu_parent, text="CPU & I/O")
            nb.add(mem_parent, text="Memory")

        # --- editor ---
        ed = ttk.LabelFrame(left, text="Program", padding=4)
        left.add(ed, weight=3)
        frame = ttk.Frame(ed)
        frame.pack(fill="both", expand=True)
        self.gutter = tk.Text(frame, width=4, height=12, padx=4, takefocus=0, border=0, background="#ecedf1",
                              foreground="#7a7f8c", state="disabled", font=self.mono, cursor="arrow")
        self.gutter.pack(side="left", fill="y")
        self.editor = tk.Text(frame, wrap="none", undo=True, height=12, width=34 if self.compact else 64,
                              font=self.mono, padx=6, border=0,
                              insertbackground="#222", tabs=(self.mono.measure(" " * 8),))
        ys = ttk.Scrollbar(frame, orient="vertical", command=self._scroll_both)
        self.editor.configure(yscrollcommand=lambda a, b: (ys.set(a, b), self.gutter.yview_moveto(a)))
        ys.pack(side="right", fill="y")
        self.editor.pack(side="left", fill="both", expand=True)
        self.editor.tag_configure("err", background="#f3d9d0")
        self.editor.tag_configure("warn", background="#efe6cf")
        self.editor.tag_configure("pc", background="#d5e6dc")
        self.gutter.tag_configure("right", justify="right")
        self.editor.bind("<<Modified>>", self._on_modified)
        self.editor.bind("<Tab>", lambda e: (self.editor.insert("insert", "\t"), "break")[1])
        self.msgs = tk.Text(ed, height=3, wrap="word", font=("TkDefaultFont", 10), border=0, background="#f6f6f8",
                            state="disabled", cursor="arrow")
        self.msgs.pack(side="top", fill="x", pady=(4, 0))
        self.msgs.tag_configure("err", foreground="#8a3b22")
        self.msgs.tag_configure("warn", foreground="#7a6020")
        self.msgs.tag_configure("ok", foreground="#2f5f4f")
        self.msgs.bind("<Button-1>", self._on_msg_click)

        # --- listing ---
        lf = ttk.LabelFrame(left, text="Listing  (click a line to set a breakpoint)", padding=4)
        left.add(lf, weight=2)
        self.listing = tk.Text(lf, height=6, width=34 if self.compact else 64, wrap="none", font=self.mono,
                               border=0, cursor="hand2",
                               state="disabled", background="#fbfbfc")
        ls = ttk.Scrollbar(lf, orient="vertical", command=self.listing.yview)
        self.listing.configure(yscrollcommand=ls.set)
        ls.pack(side="right", fill="y")
        self.listing.pack(fill="both", expand=True)
        self.listing.tag_configure("cur", background="#d5e6dc")
        self.listing.tag_configure("bp", foreground="#b03a2e")
        self.listing.tag_configure("bytes", foreground="#4c557e")
        self.listing.bind("<Button-1>", self._on_listing_click)

        # --- registers ---
        rf = ttk.LabelFrame(cpu_parent, text="Registers & flags  (hex, press Enter to change)", padding=6)
        rf.pack(side="top", fill="x")
        self.reg_entries = {}
        names = ["A", "F", "B", "C", "D", "E", "H", "L"]
        for i, n in enumerate(names):
            ttk.Label(rf, text=n, font=self.mono_bold).grid(row=i // 4, column=(i % 4) * 2, sticky="e", padx=(6, 3), pady=1)
            e = tk.Entry(rf, width=5, font=self.mono, justify="center", relief="solid", border=1)
            e.grid(row=i // 4, column=(i % 4) * 2 + 1, sticky="we", pady=1)
            self.reg_entries[n] = e
        for j, n in enumerate(["SP", "PC"]):
            ttk.Label(rf, text=n, font=self.mono_bold).grid(row=2, column=j * 4, sticky="e", padx=(6, 3), pady=1)
            e = tk.Entry(rf, width=7, font=self.mono, justify="center", relief="solid", border=1)
            e.grid(row=2, column=j * 4 + 1, columnspan=3, sticky="we", pady=1)
            self.reg_entries[n] = e
        for n, e in self.reg_entries.items():
            e.bind("<Return>", lambda ev, n=n: self._set_reg(n))
            e.bind("<FocusOut>", lambda ev, n=n: self._set_reg(n, quiet=True))
        for c in range(8):
            rf.columnconfigure(c, weight=1 if c % 2 else 0)
        ff = ttk.Frame(rf)
        ff.grid(row=3, column=0, columnspan=8, sticky="w", pady=(4, 0))
        self.flag_vars = {}
        for f in FLAG_NAMES:
            v = tk.IntVar()
            ttk.Checkbutton(ff, text=f, variable=v, command=lambda f=f: self._toggle_flag(f)).pack(side="left", padx=4)
            self.flag_vars[f] = v
        self.next_label = ttk.Label(rf, font=self.mono_bold, anchor="w")
        self.next_label.grid(row=4, column=0, columnspan=8, sticky="we", pady=(4, 0))
        self.info_label = ttk.Label(rf, anchor="w", justify="left")
        self.info_label.grid(row=5, column=0, columnspan=8, sticky="we")

        # --- I/O ports (kept near the top so the LEDs are always visible) ---
        io = ttk.LabelFrame(cpu_parent, text="I/O ports", padding=(6, 4))
        io.pack(side="top", fill="x", pady=(6, 0))
        row1 = ttk.Frame(io)
        row1.pack(fill="x")
        ttk.Label(row1, text="OUT %sH" % hex2(self.args.out_port), width=8, font=self.mono_bold).pack(side="left")
        self.led_canvas = tk.Canvas(row1, width=8 * 24 + 4, height=24, highlightthickness=0)
        self.led_canvas.pack(side="left")
        self.leds = [self.led_canvas.create_oval(4 + i * 24, 3, 22 + i * 24, 21, fill="#e3e3ea", outline="#c9c9d3")
                     for i in range(8)]
        self.sod_label = ttk.Label(row1, anchor="w")
        self.sod_label.pack(side="left", padx=(10, 0))
        row2 = ttk.Frame(io)
        row2.pack(fill="x", pady=(2, 0))
        ttk.Label(row2, text="IN %sH" % hex2(self.args.in_port), width=8, font=self.mono_bold).pack(side="left")
        self.switch_vars = []
        for bit in range(7, -1, -1):
            v = tk.IntVar()
            ttk.Checkbutton(row2, text=str(bit), variable=v, command=self._switches_changed).pack(side="left")
            self.switch_vars.insert(0, v)
        self.ports_label = ttk.Label(io, anchor="w")
        self.ports_label.pack(fill="x")

        # --- memory + stack ---
        mf = ttk.LabelFrame(mem_parent, text="Memory", padding=6)
        mf.pack(side="top", fill="both", expand=True, pady=(0 if self.compact else 6, 0))
        top = ttk.Frame(mf)
        top.pack(fill="x")
        self.mem_addr = tk.Entry(top, width=6, font=self.mono, relief="solid", border=1)
        self.mem_addr.pack(side="left")
        self.mem_addr.bind("<Return>", lambda e: self._mem_go())
        for text, cmd in (("Go", self._mem_go), ("<", lambda: self.show_mem(self.mem_base - 0x80)),
                          (">", lambda: self.show_mem(self.mem_base + 0x80)), ("PC", lambda: self.show_mem(self.cpu.PC)),
                          ("HL", lambda: self.show_mem(self.cpu.HL)), ("SP", lambda: self.show_mem(self.cpu.SP))):
            ttk.Button(top, text=text, width=3 if self.compact else 4, command=cmd).pack(side="left", padx=1)
        edit = ttk.Frame(mf)
        edit.pack(side="bottom", fill="x")
        ttk.Label(edit, text="Write at").pack(side="left")
        self.poke_addr = tk.Entry(edit, width=6, font=self.mono, relief="solid", border=1)
        self.poke_addr.pack(side="left", padx=3)
        ttk.Label(edit, text="bytes").pack(side="left")
        self.poke_vals = tk.Entry(edit, width=18, font=self.mono, relief="solid", border=1)
        self.poke_vals.pack(side="left", padx=3, fill="x", expand=True)
        self.poke_vals.bind("<Return>", lambda e: self._poke())
        ttk.Button(edit, text="Write", command=self._poke).pack(side="left")
        views = ttk.Frame(mf)
        views.pack(fill="both", expand=True, pady=4)
        self.memview = tk.Text(views, height=9, width=55, wrap="none", font=self.mono, border=0, state="disabled",
                               background="#fbfbfc")
        self.memview.pack(side="left", fill="both", expand=True)
        self.memview.tag_configure("addr", foreground="#7a7f8c")
        self.memview.tag_configure("pc", background="#577c6d", foreground="white")
        self.memview.tag_configure("hl", underline=True, foreground="#4c557e")
        self.memview.tag_configure("sp", background="#efe6cf")
        self.memview.tag_configure("w", background="#e8d9b0")
        self.stackview = tk.Text(views, height=9, width=13, wrap="none", font=self.mono, border=0, state="disabled",
                                 background="#f6f6f8", padx=4)
        self.stackview.pack(side="left", fill="y", padx=(6, 0))
        self.stackview.tag_configure("top", background="#efe6cf")
        self.stackview.tag_configure("head", foreground="#7a7f8c")

    def _bind_keys(self):
        r = self.root
        r.bind("<F5>", lambda e: self.run())
        r.bind("<Control-Return>", lambda e: (self.run(), "break")[1])
        r.bind("<F10>", lambda e: (self.step(), "break")[1])
        r.bind("<F7>", lambda e: self.assemble())
        r.bind("<Escape>", lambda e: self.stop())
        r.bind("<Control-s>", lambda e: (self.save_file(), "break")[1])
        r.bind("<Control-o>", lambda e: (self.open_file(), "break")[1])
        r.bind("<Control-n>", lambda e: (self.new_file(), "break")[1])
        r.bind("<Control-q>", lambda e: self.quit())

    # ---------- editor helpers ----------
    def _scroll_both(self, *args):
        self.editor.yview(*args)
        self.gutter.yview(*args)

    def _on_modified(self, _event=None):
        if self.editor.edit_modified():
            self.dirty = True
            self.editor.edit_modified(False)
            self._update_gutter()

    def _mark_dirty(self):
        self.dirty = True

    def _update_gutter(self):
        n = int(self.editor.index("end-1c").split(".")[0])
        self.gutter.configure(state="normal")
        self.gutter.delete("1.0", "end")
        self.gutter.insert("1.0", "\n".join(str(i) for i in range(1, n + 1)), "right")
        self.gutter.configure(state="disabled")
        self.gutter.yview_moveto(self.editor.yview()[0])

    def _highlight_lines(self):
        for tag in ("err", "warn", "pc"):
            self.editor.tag_remove(tag, "1.0", "end")
        for n, _ in getattr(self, "_warnings", []):
            self.editor.tag_add("warn", "%d.0" % n, "%d.0+1l" % n)
        for n, _ in getattr(self, "_errors", []):
            self.editor.tag_add("err", "%d.0" % n, "%d.0+1l" % n)
        if self.prog and not self.dirty and not self.cpu.halted:
            line = self.prog.line_of_addr.get(self.cpu.PC)
            if line:
                self.editor.tag_add("pc", "%d.0" % line, "%d.0+1l" % line)

    def _set_msgs(self, items):
        self.msgs.configure(state="normal")
        self.msgs.delete("1.0", "end")
        self._msg_lines = {}
        for i, (tag, line, text) in enumerate(items):
            start = self.msgs.index("end-1c")
            self.msgs.insert("end", (("Line %d: " % line) if line else "") + text + "\n", tag)
            if line:
                self._msg_lines[int(start.split(".")[0])] = line
        self.msgs.configure(state="disabled")

    def _on_msg_click(self, event):
        row = int(self.msgs.index("@%d,%d" % (event.x, event.y)).split(".")[0])
        line = getattr(self, "_msg_lines", {}).get(row)
        if line:
            self.editor.mark_set("insert", "%d.0" % line)
            self.editor.see("%d.0" % line)
            self.editor.focus_set()

    # ---------- assemble / run ----------
    def code(self):
        return self.editor.get("1.0", "end-1c")

    def assemble(self, quiet=False):
        self.stop()
        prog = assemble(self.code(), self.plain_hex.get())
        self._errors, self._warnings = prog.errors, prog.warnings
        items = [("err", n, m) for n, m in prog.errors] + [("warn", n, m) for n, m in prog.warnings]
        if prog.ok:
            self.prog = prog
            self.dirty = False
            self.reset_cpu(reload=True)
            span = ("%sH-%sH" % (hex4(min(prog.image)), hex4(max(prog.image)))) if prog.image else "nothing"
            items.insert(0, ("ok", 0, "Assembled %d bytes (%s). Execution starts at %sH." % (len(prog.image), span, hex4(prog.start))))
            self.breakpoints = {b for b in self.breakpoints if b in prog.line_of_addr}
            self.show_mem(prog.start, refresh=False)
            self._autosave()
        else:
            self.state, self.message = "Error", "%d error%s in the program" % (len(prog.errors), "" if len(prog.errors) == 1 else "s")
            if not quiet:
                line = prog.errors[0][0]
                self.editor.see("%d.0" % line)
        self._set_msgs(items)
        self._render_listing()
        self.refresh()
        return prog.ok

    def ensure_assembled(self):
        return self.assemble() if (self.dirty or self.prog is None) else True

    def reset_cpu(self, reload=True):
        self.cpu.reset(self.prog.start if self.prog else 0)
        if reload and self.prog:
            for a, b in self.prog.image.items():
                self.cpu.mem[a] = b
        self.written.clear()
        self.prev = {}
        self.state, self.message = "Ready", ""
        self._switches_changed()

    def _snapshot(self):
        c = self.cpu
        self.prev = {"A": c.A, "F": c.F, "B": c.B, "C": c.C, "D": c.D, "E": c.E, "H": c.H, "L": c.L, "SP": c.SP}

    def _after_halt(self):
        if self.cpu.error:
            self.state, self.message = "Error", self.cpu.error
        else:
            self.state, self.message = "Halted", "HLT at %sH" % hex4((self.cpu.PC - 1) & 0xFFFF)

    def run(self):
        if self.running or not self.ensure_assembled():
            return
        if self.cpu.halted:
            self.reset_cpu(reload=False)  # start again, keep memory (like a trainer kit)
        self.written.clear()
        self._snapshot()
        self.running = True
        self.run_start = self.cpu.count
        self.skip_break = True
        self.state, self.message = "Running", ""
        self.pacer = Pacer(self.cpu, True)
        self._tick()

    def _tick(self):
        if not self.running:
            return
        cpu, mode = self.cpu, self.speed.get()
        deadline = time.perf_counter() + 0.03
        if mode == SPEEDS[0]:
            budget = 10 ** 9
        elif mode == SPEEDS[1]:
            budget = 10 ** 9
        elif mode == SPEEDS[2]:
            budget = 60
        else:
            budget = 1
        real = mode == SPEEDS[1]
        target = None
        if real:
            target = self.pacer.c0 + (time.perf_counter() - self.pacer.t0 + 0.03) * CLOCK_HZ
        n = 0
        while n < budget:
            if not self.skip_break and cpu.PC in self.breakpoints:
                self.running = False
                self.state, self.message = "Paused", "Breakpoint at %sH" % hex4(cpu.PC)
                break
            self.skip_break = False
            cpu.step()
            n += 1
            if cpu.halted:
                self.running = False
                self._after_halt()
                break
            if cpu.count - self.run_start >= 50_000_000:
                self.running = False
                self.state, self.message = "Paused", "Paused after 50 million instructions. Press Run to continue."
                break
            if (n & 511) == 0:
                if real and cpu.cycles >= target:
                    break
                if time.perf_counter() > deadline:
                    break
        if not real:
            self.pacer.restart()
        self.refresh()
        if self.running:
            self.root.after(300 if mode == SPEEDS[3] else 15, self._tick)

    def step(self):
        if self.running or not self.ensure_assembled():
            return
        if self.cpu.halted:
            self.reset_cpu(reload=False)
        self.written.clear()
        self._snapshot()
        self.cpu.step()
        if self.cpu.halted:
            self._after_halt()
        else:
            self.state, self.message = "Paused", ""
        self.refresh()

    def stop(self):
        if self.running:
            self.running = False
            self.state, self.message = "Paused", "Stopped at %sH" % hex4(self.cpu.PC)
            self.refresh()

    def reset(self):
        self.stop()
        if self.dirty:
            self.assemble()
            return
        self.reset_cpu(reload=True)
        self.refresh()

    def clear_memory(self):
        self.stop()
        self.cpu.mem[:] = bytes(0x10000)
        if self.prog and not self.dirty:
            for a, b in self.prog.image.items():
                self.cpu.mem[a] = b
        self.refresh()

    def clear_breakpoints(self):
        self.breakpoints.clear()
        self._render_listing()

    # ---------- GPIO ----------
    def toggle_gpio(self):
        if self.use_gpio.get():
            try:
                a = self.args
                led_pins = _pins(a.led_pins, 8, "--led-pins")
                sw_pins = _pins(a.switch_pins, 8, "--switch-pins")
                sod = None if a.sod_pin.lower() == "none" else int(a.sod_pin)
                self.bridge = GPIOBridge(a.out_port, a.in_port, led_pins, sw_pins, sod)
                self.bridge.attach(self.cpu)
                self.message = "GPIO on: OUT %sH drives the LEDs, IN %sH reads the switches" % (hex2(a.out_port), hex2(a.in_port))
            except (RuntimeError, SystemExit) as e:
                self.use_gpio.set(False)
                self.bridge = None
                self.messagebox.showerror("GPIO", str(e))
        else:
            if self.bridge:
                self.bridge.close()
            self.bridge = None
            self.cpu.on_out = self.cpu.on_in = self.cpu.on_sod = None
            self._switches_changed()
        self.refresh()

    def _switches_changed(self):
        if not self.bridge:
            v = sum(var.get() << bit for bit, var in enumerate(self.switch_vars))
            self.cpu.ports[self.args.in_port] = v

    # ---------- registers / memory editing ----------
    def _set_reg(self, name, quiet=False):
        if self.running:
            return
        text = self.reg_entries[name].get()
        try:
            v = parse_hex(text, 0xFFFF if name in ("SP", "PC") else 0xFF)
        except ValueError:
            if not quiet:
                self.root.bell()
            self.refresh()
            return
        if getattr(self.cpu, name) != v:
            setattr(self.cpu, name, v)
            if name == "PC":
                self.cpu.halted, self.cpu.error = False, ""
        self.refresh()

    def _toggle_flag(self, f):
        self.cpu.set_flag(f, self.flag_vars[f].get())
        self.refresh()

    def _mem_go(self):
        try:
            self.show_mem(parse_hex(self.mem_addr.get()))
        except ValueError:
            self.root.bell()

    def show_mem(self, addr, refresh=True):
        self.mem_base = (addr & 0xFFFF) & 0xFFF0
        self.mem_addr.delete(0, "end")
        self.mem_addr.insert(0, hex4(self.mem_base))
        self.poke_addr.delete(0, "end")
        self.poke_addr.insert(0, hex4(addr & 0xFFFF))
        if refresh:
            self.refresh()

    def _poke(self):
        try:
            a = parse_hex(self.poke_addr.get())
            vals = [parse_hex(v, 0xFF) for v in self.poke_vals.get().replace(",", " ").split()]
        except ValueError as e:
            self.messagebox.showerror("Memory", str(e))
            return
        for k, v in enumerate(vals):
            self.cpu.mem[(a + k) & 0xFFFF] = v
        self.poke_vals.delete(0, "end")
        self.show_mem(a)

    # ---------- listing ----------
    def _render_listing(self):
        t = self.listing
        t.configure(state="normal")
        t.delete("1.0", "end")
        self._list_rows = {}
        if self._errors:
            t.insert("end", "Fix the errors, then assemble again.")
        elif self.prog:
            for i, row in enumerate(self.prog.listing, start=1):
                is_code = self.prog.line_of_addr.get(row["addr"]) == row["line"]
                mark = "● " if is_code and row["addr"] in self.breakpoints else "  "
                addr = "    " if row["addr"] is None else hex4(row["addr"])
                b = row["bytes"]
                data = " ".join(hex2(x) for x in b[:4]) + (" ..." if len(b) > 4 else "")
                t.insert("end", mark, "bp")
                t.insert("end", "%s  " % addr)
                t.insert("end", "%-12s" % data, "bytes")
                t.insert("end", "  %s\n" % row["src"].expandtabs(8))
                if is_code:
                    self._list_rows[i] = row["addr"]
        t.configure(state="disabled")
        self._mark_listing()

    def _mark_listing(self):
        t = self.listing
        t.tag_remove("cur", "1.0", "end")
        if not self.prog or self.dirty or self.cpu.halted:
            return
        for line, addr in getattr(self, "_list_rows", {}).items():
            if addr == self.cpu.PC:
                t.tag_add("cur", "%d.0" % line, "%d.0+1l" % line)
                if self.running and self.speed.get() == SPEEDS[3] or not self.running:
                    t.see("%d.0" % line)
                break

    def _on_listing_click(self, event):
        line = int(self.listing.index("@%d,%d" % (event.x, event.y)).split(".")[0])
        addr = getattr(self, "_list_rows", {}).get(line)
        if addr is None:
            return "break"
        if addr in self.breakpoints:
            self.breakpoints.discard(addr)
        else:
            self.breakpoints.add(addr)
        y = self.listing.yview()[0]
        self._render_listing()
        self.listing.yview_moveto(y)
        return "break"

    # ---------- refresh ----------
    def refresh(self):
        cpu = self.cpu
        info = "PC %sH   Instructions %d   T-states %d (about %s at 3 MHz)" % (hex4(cpu.PC), cpu.count, cpu.cycles, fmt_time(cpu.cycles))
        self.status.configure(text="%s%s     %s" % (self.state, ("  -  " + self.message) if self.message else "", info))
        self.btn_run.configure(state="disabled" if self.running else "normal")
        self.btn_step.configure(state="disabled" if self.running else "normal")
        self.btn_stop.configure(state="normal" if self.running else "disabled")
        focus = self.root.focus_get()
        for n, e in self.reg_entries.items():
            v = getattr(cpu, n)
            text = hex4(v) if n in ("SP", "PC") else hex2(v)
            if e is not focus:
                e.delete(0, "end")
                e.insert(0, text)
            changed = n in self.prev and self.prev[n] != v
            e.configure(background="#efe6cf" if changed else "white")
        for f, var in self.flag_vars.items():
            var.set(cpu.flag(f))
        text, _ = disassemble(cpu.mem, cpu.PC)
        self.next_label.configure(text=("Halted at %sH" % hex4(cpu.PC)) if cpu.halted else "Next: %sH   %s" % (hex4(cpu.PC), text))
        self.info_label.configure(text="M = (HL) = %sH -> %sH     A = %d decimal = %s binary\nInterrupts %s, masks %s, SOD %d"
                                  % (hex4(cpu.HL), hex2(cpu.rd(cpu.HL)), cpu.A, format(cpu.A, "08b"),
                                     "enabled" if cpu.IE else "disabled", format(cpu.masks, "03b"), cpu.SOD))
        self._render_mem()
        self._render_stack()
        self._render_io()
        self._highlight_lines()
        self._mark_listing()

    def _render_mem(self):
        cpu, t = self.cpu, self.memview
        t.configure(state="normal")
        t.delete("1.0", "end")
        hl, sp, pc = cpu.HL, cpu.SP, cpu.PC
        t.insert("end", "      " + " ".join("%2X" % i for i in range(16)) + "\n", "addr")
        for row in range(8):
            a0 = (self.mem_base + row * 16) & 0xFFFF
            t.insert("end", hex4(a0) + "  ", "addr")
            for i in range(16):
                a = (a0 + i) & 0xFFFF
                tags = []
                if a == pc:
                    tags.append("pc")
                if a == hl:
                    tags.append("hl")
                if a == sp:
                    tags.append("sp")
                if a in self.written:
                    tags.append("w")
                t.insert("end", hex2(cpu.mem[a]), tuple(tags))
                t.insert("end", " ")
            t.insert("end", "\n")
        t.configure(state="disabled")

    def _render_stack(self):
        cpu, t = self.cpu, self.stackview
        t.configure(state="normal")
        t.delete("1.0", "end")
        t.insert("end", "Stack\n", "head")
        for i in range(8):
            a = (cpu.SP + 2 * i) & 0xFFFF
            w = cpu.rd(a) | (cpu.rd(a + 1) << 8)
            t.insert("end", "%s %s\n" % (hex4(a), hex4(w)), "top" if i == 0 else ())
        t.configure(state="disabled")

    def _render_io(self):
        cpu = self.cpu
        v = cpu.ports[self.args.out_port]
        for i, oval in enumerate(self.leds):
            on = (v >> (7 - i)) & 1
            self.led_canvas.itemconfigure(oval, fill="#e5534b" if on else "#e3e3ea", outline="#c0392b" if on else "#c9c9d3")
        if self.bridge:  # show the real switch levels
            inv = cpu.ports[self.args.in_port]
            for bit, var in enumerate(self.switch_vars):
                var.set((inv >> bit) & 1)
        self.sod_label.configure(text="= %sH     SOD %d%s" % (hex2(v), cpu.SOD, " (GPIO %s)" % self.args.sod_pin if self.bridge else ""))
        used = [p for p in range(256) if cpu.ports[p] and p not in (self.args.out_port, self.args.in_port)]
        extra = ("   Other ports: " + "  ".join("%sH=%s" % (hex2(p), hex2(cpu.ports[p])) for p in used[:8])) if used else ""
        self.ports_label.configure(text=("GPIO pins in use" if self.bridge else "Tick the switches to set IN %sH" % hex2(self.args.in_port)) + extra)

    # ---------- files ----------
    def _read_file(self, path):
        try:
            with open(path, encoding="utf-8", errors="replace") as fh:
                return fh.read()
        except OSError as e:
            self.messagebox.showerror("Open", str(e))
            return None

    def _update_title(self):
        self.root.title("8085 Simulator - %s" % (os.path.basename(self.filename) if self.filename else "untitled"))

    def _autosave(self):
        try:
            with open(AUTOSAVE, "w", encoding="utf-8") as fh:
                fh.write(self.code())
        except OSError:
            pass

    def load_code(self, code, filename=None):
        self.stop()
        self.editor.delete("1.0", "end")
        self.editor.insert("1.0", code)
        self.filename = filename
        self._update_title()
        self.breakpoints.clear()
        self.cpu.ports[:] = bytes(256)
        self.dirty = True
        self.assemble(quiet=True)

    def new_file(self):
        self.load_code("        ORG 2000H\n\n        HLT\n")

    def open_file(self):
        path = self.filedialog.askopenfilename(filetypes=[("8085 assembly", "*.asm *.s *.txt"), ("All files", "*")])
        if path:
            code = self._read_file(path)
            if code is not None:
                self.load_code(code, path)

    def save_file(self):
        if not self.filename:
            return self.save_as()
        with open(self.filename, "w", encoding="utf-8") as fh:
            fh.write(self.code())
        self.message = "Saved " + os.path.basename(self.filename)
        self.refresh()

    def save_as(self):
        path = self.filedialog.asksaveasfilename(defaultextension=".asm", filetypes=[("8085 assembly", "*.asm")])
        if path:
            self.filename = path
            self._update_title()
            self.save_file()

    def export_hex(self):
        if not self.ensure_assembled():
            return
        path = self.filedialog.asksaveasfilename(defaultextension=".hex", filetypes=[("Intel HEX", "*.hex")])
        if path:
            with open(path, "w") as fh:
                fh.write(intel_hex(self.prog.image))
            self.message = "Wrote " + os.path.basename(path)
            self.refresh()

    def show_help(self):
        self.messagebox.showinfo("How to use", (
            "1. Type a program, or choose one from the Examples menu.\n"
            "2. Assemble (F7) turns it into machine code. Mistakes are listed under the editor.\n"
            "3. Step (F10) runs one instruction. Run (F5) runs until HLT or a breakpoint.\n"
            "4. Click a line in the Listing to set a breakpoint.\n"
            "5. Type a new value into a register and press Enter. Use 'Write at' to change memory.\n"
            "6. Reset reloads the program and its DB data.\n\n"
            "Speeds: Full speed (as fast as possible), Real 8085 (3 MHz, for delay loops and LEDs), "
            "Fast, and Slow (about 3 instructions a second).\n\n"
            "Numbers: 2050H hex, 1010B binary, 42 decimal, 'A' character."))

    def show_wiring(self):
        a = self.args
        try:
            leds = _pins(a.led_pins, 8, "--led-pins")
            sws = _pins(a.switch_pins, 8, "--switch-pins")
        except SystemExit as e:
            self.messagebox.showerror("GPIO wiring", str(e))
            return
        lines = ["OUT %sH -> LEDs (each through a 330 ohm resistor to GND):" % hex2(a.out_port)]
        lines += ["  bit %d  GPIO%-2d  physical pin %s" % (b, p, PHYSICAL_PIN.get(p, "?")) for b, p in enumerate(leds)]
        lines += ["", "IN %sH <- switches (other side of each switch to GND):" % hex2(a.in_port)]
        lines += ["  bit %d  GPIO%-2d  physical pin %s" % (b, p, PHYSICAL_PIN.get(p, "?")) for b, p in enumerate(sws)]
        if a.sod_pin.lower() != "none":
            lines += ["", "SOD (SIM) -> LED on GPIO%s, physical pin %s" % (a.sod_pin, PHYSICAL_PIN.get(int(a.sod_pin), "?"))]
        self.messagebox.showinfo("GPIO wiring", "\n".join(lines))

    def quit(self):
        self.running = False
        self._autosave()
        if self.bridge:
            self.bridge.close()
        self.root.destroy()


# =====================================================================
#  Main
# =====================================================================

def build_parser():
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("file", nargs="?", help="assembly source file (.asm)")
    common.add_argument("-e", "--example", metavar="ID", help="use a built-in example instead of a file")
    common.add_argument("--hex", action="store_true", help="read numbers without a suffix as hex (like trainer kits)")
    hw = argparse.ArgumentParser(add_help=False)
    hw.add_argument("--gpio", action="store_true", help="connect the I/O ports to Raspberry Pi GPIO pins")
    hw.add_argument("--speed", choices=("max", "real"), default="max", help="max = as fast as possible, real = 3 MHz")
    hw.add_argument("--out-port", type=lambda s: parse_hex(s, 0xFF), default=0x01, metavar="HH", help="output port for the LEDs (default 01)")
    hw.add_argument("--in-port", type=lambda s: parse_hex(s, 0xFF), default=0x00, metavar="HH", help="input port for the switches (default 00)")
    hw.add_argument("--led-pins", default=",".join(map(str, DEFAULT_LED_PINS)), metavar="N,...", help="8 GPIO numbers for LED bits 0..7")
    hw.add_argument("--switch-pins", default=",".join(map(str, DEFAULT_SWITCH_PINS)), metavar="N,...", help="8 GPIO numbers for switch bits 0..7")
    hw.add_argument("--sod-pin", default=str(DEFAULT_SOD_PIN), metavar="N", help="GPIO for the SOD line, or 'none'")

    p = argparse.ArgumentParser(
        prog="sim8085.py",
        description="Intel 8085 microprocessor simulator for Raspberry Pi.",
        epilog="Examples:\n  python3 sim8085.py                         open the window\n"
               "  python3 sim8085.py run --example add8 --dump 2050:2053\n"
               "  python3 sim8085.py debug myprog.asm\n"
               "  python3 sim8085.py gui --example chaser --gpio\n",
        formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--version", action="version", version="sim8085 " + __version__)
    sub = p.add_subparsers(dest="command")
    g = sub.add_parser("gui", parents=[common, hw], help="open the desktop window (default)")
    g.set_defaults(func=cmd_gui)
    r = sub.add_parser("run", parents=[common, hw], help="assemble and run in the terminal")
    r.add_argument("--max-steps", type=int, default=50_000_000, help="stop after this many instructions")
    r.add_argument("--dump", action="append", metavar="ADDR[:END]", help="show memory after the run (hex), e.g. 2050:2053")
    r.add_argument("--input", action="append", metavar="PORT=VAL", help="value an IN instruction reads, e.g. 05=3C")
    r.add_argument("--trace", action="store_true", help="print every instruction and the registers")
    r.add_argument("--verbose-out", action="store_true", help="print every OUT instruction")
    r.set_defaults(func=cmd_run)
    d = sub.add_parser("debug", parents=[common, hw], help="step-by-step monitor in the terminal")
    d.set_defaults(func=cmd_debug)
    a = sub.add_parser("asm", parents=[common], help="assemble and show the listing")
    a.add_argument("--ihex", metavar="FILE", help="also write an Intel HEX file")
    a.set_defaults(func=cmd_asm)
    e = sub.add_parser("examples", help="list examples, or print one")
    e.add_argument("id", nargs="?", choices=EXAMPLE_IDS)
    e.set_defaults(func=cmd_examples)
    return p


def main(argv=None):
    parser = build_parser()
    argv = sys.argv[1:] if argv is None else argv
    if not argv or (argv[0] not in ("gui", "run", "debug", "asm", "examples", "-h", "--help", "--version")):
        argv = ["gui"] + argv  # no command: open the window (a file name may follow)
    args = parser.parse_args(argv)
    try:
        return args.func(args) or 0
    except RuntimeError as e:   # e.g. GPIO could not be opened
        print("Error: %s" % e, file=sys.stderr)
        return 1
    except OSError as e:        # e.g. the program file does not exist
        print("Error: %s" % e, file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
