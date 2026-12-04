/* =====================================================================
 *  8085 CPU emulator
 *  - All 246 documented Intel 8085 instructions
 *  - Flags S, Z, AC, P, CY (8085 rules, e.g. ANA sets AC)
 *  - T-state counting (taken / not-taken for conditional jumps, calls, returns)
 *  - 64 KB memory, 256 I/O ports, RIM/SIM interrupt masks and SOD
 *  Works in the browser (window.Sim8085) and in Node (module.exports).
 * ===================================================================== */
(function (root) {
  "use strict";

  const REG = ["B", "C", "D", "E", "H", "L", "M", "A"];
  const RP = ["B", "D", "H", "SP"];
  const RP_STACK = ["B", "D", "H", "PSW"];
  const CC = ["NZ", "Z", "NC", "C", "PO", "PE", "P", "M"];
  const ALU = ["ADD", "ADC", "SUB", "SBB", "ANA", "XRA", "ORA", "CMP"];
  const ALUI = ["ADI", "ACI", "SUI", "SBI", "ANI", "XRI", "ORI", "CPI"];

  const FLAG = { S: 0x80, Z: 0x40, AC: 0x10, P: 0x04, CY: 0x01 };

  /* ---------------- Opcode table ----------------
   * OPS[opcode] = { text, size, t, t2 }
   *   text: mnemonic with placeholders d8 / d16 / a16
   *   t:    T-states (or when a condition is true), t2: when false
   */
  const OPS = new Array(256).fill(null);
  const def = (op, text, size, t, t2) => { OPS[op] = { text, size, t, t2: t2 == null ? t : t2 }; };

  for (let d = 0; d < 8; d++) {
    for (let s = 0; s < 8; s++) {
      const op = 0x40 | (d << 3) | s;
      if (op !== 0x76) def(op, `MOV ${REG[d]},${REG[s]}`, 1, d === 6 || s === 6 ? 7 : 4);
    }
  }
  for (let r = 0; r < 8; r++) {
    def(0x06 | (r << 3), `MVI ${REG[r]},d8`, 2, r === 6 ? 10 : 7);
    def(0x04 | (r << 3), `INR ${REG[r]}`, 1, r === 6 ? 10 : 4);
    def(0x05 | (r << 3), `DCR ${REG[r]}`, 1, r === 6 ? 10 : 4);
  }
  for (let p = 0; p < 4; p++) {
    def(0x01 | (p << 4), `LXI ${RP[p]},d16`, 3, 10);
    def(0x03 | (p << 4), `INX ${RP[p]}`, 1, 6);
    def(0x0b | (p << 4), `DCX ${RP[p]}`, 1, 6);
    def(0x09 | (p << 4), `DAD ${RP[p]}`, 1, 10);
    def(0xc5 | (p << 4), `PUSH ${RP_STACK[p]}`, 1, 12);
    def(0xc1 | (p << 4), `POP ${RP_STACK[p]}`, 1, 10);
  }
  for (let i = 0; i < 8; i++) {
    for (let r = 0; r < 8; r++) def(0x80 | (i << 3) | r, `${ALU[i]} ${REG[r]}`, 1, r === 6 ? 7 : 4);
    def(0xc6 | (i << 3), `${ALUI[i]} d8`, 2, 7);
  }
  for (let c = 0; c < 8; c++) {
    def(0xc2 | (c << 3), `J${CC[c]} a16`, 3, 10, 7);
    def(0xc4 | (c << 3), `C${CC[c]} a16`, 3, 18, 9);
    def(0xc0 | (c << 3), `R${CC[c]}`, 1, 12, 6);
    def(0xc7 | (c << 3), `RST ${c}`, 1, 12);
  }
  [
    [0x00, "NOP", 1, 4], [0x02, "STAX B", 1, 7], [0x12, "STAX D", 1, 7],
    [0x0a, "LDAX B", 1, 7], [0x1a, "LDAX D", 1, 7],
    [0x22, "SHLD a16", 3, 16], [0x2a, "LHLD a16", 3, 16],
    [0x32, "STA a16", 3, 13], [0x3a, "LDA a16", 3, 13],
    [0x07, "RLC", 1, 4], [0x0f, "RRC", 1, 4], [0x17, "RAL", 1, 4], [0x1f, "RAR", 1, 4],
    [0x27, "DAA", 1, 4], [0x2f, "CMA", 1, 4], [0x37, "STC", 1, 4], [0x3f, "CMC", 1, 4],
    [0x20, "RIM", 1, 4], [0x30, "SIM", 1, 4], [0x76, "HLT", 1, 5],
    [0xc3, "JMP a16", 3, 10], [0xcd, "CALL a16", 3, 18], [0xc9, "RET", 1, 10],
    [0xd3, "OUT d8", 2, 10], [0xdb, "IN d8", 2, 10],
    [0xe3, "XTHL", 1, 16], [0xe9, "PCHL", 1, 6], [0xeb, "XCHG", 1, 4],
    [0xf3, "DI", 1, 4], [0xf9, "SPHL", 1, 6], [0xfb, "EI", 1, 4],
  ].forEach((a) => def(...a));

  const PARITY = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    let b = i, n = 0;
    while (b) { n += b & 1; b >>= 1; }
    PARITY[i] = n % 2 === 0 ? 1 : 0;
  }

  const hex2 = (v) => v.toString(16).toUpperCase().padStart(2, "0");
  const hex4 = (v) => v.toString(16).toUpperCase().padStart(4, "0");

  /* ---------------- CPU ---------------- */
  class CPU {
    constructor() {
      this.mem = new Uint8Array(0x10000);
      this.ports = new Uint8Array(0x100);
      this.onOut = null;   // (port, value) => void
      this.onWrite = null; // (addr) => void
      this.reset(0);
    }

    reset(pc) {
      this.A = 0; this.F = 0;
      this.B = 0; this.C = 0; this.D = 0; this.E = 0; this.H = 0; this.L = 0;
      this.SP = 0xffff;
      this.PC = (pc || 0) & 0xffff;
      this.IE = false;   // interrupt enable (EI / DI)
      this.masks = 0x07; // RST 7.5 / 6.5 / 5.5 masks (set = masked)
      this.SOD = 0;      // serial output data line
      this.SID = 0;      // serial input data line
      this.halted = false;
      this.error = "";
      this.cycles = 0;
      this.count = 0;
    }

    /* register pairs */
    get BC() { return (this.B << 8) | this.C; }
    get DE() { return (this.D << 8) | this.E; }
    get HL() { return (this.H << 8) | this.L; }
    set BC(v) { this.B = (v >> 8) & 0xff; this.C = v & 0xff; }
    set DE(v) { this.D = (v >> 8) & 0xff; this.E = v & 0xff; }
    set HL(v) { this.H = (v >> 8) & 0xff; this.L = v & 0xff; }

    flag(name) { return (this.F & FLAG[name]) ? 1 : 0; }
    setFlag(name, on) { this.F = on ? this.F | FLAG[name] : this.F & ~FLAG[name]; }

    rd(a) { return this.mem[a & 0xffff]; }
    wr(a, v) {
      a &= 0xffff;
      this.mem[a] = v & 0xff;
      if (this.onWrite) this.onWrite(a);
    }
    rd16(a) { return this.rd(a) | (this.rd(a + 1) << 8); }
    fetch() { const v = this.rd(this.PC); this.PC = (this.PC + 1) & 0xffff; return v; }
    fetch16() { const lo = this.fetch(); return lo | (this.fetch() << 8); }

    getR(r) {
      switch (r) {
        case 0: return this.B; case 1: return this.C; case 2: return this.D; case 3: return this.E;
        case 4: return this.H; case 5: return this.L; case 6: return this.rd(this.HL); default: return this.A;
      }
    }
    setR(r, v) {
      v &= 0xff;
      switch (r) {
        case 0: this.B = v; break; case 1: this.C = v; break; case 2: this.D = v; break; case 3: this.E = v; break;
        case 4: this.H = v; break; case 5: this.L = v; break; case 6: this.wr(this.HL, v); break; default: this.A = v;
      }
    }
    getRP(p) { return p === 0 ? this.BC : p === 1 ? this.DE : p === 2 ? this.HL : this.SP; }
    setRP(p, v) {
      v &= 0xffff;
      if (p === 0) this.BC = v; else if (p === 1) this.DE = v; else if (p === 2) this.HL = v; else this.SP = v;
    }

    push(v) {
      this.SP = (this.SP - 1) & 0xffff; this.wr(this.SP, v >> 8);
      this.SP = (this.SP - 1) & 0xffff; this.wr(this.SP, v);
    }
    pop() {
      const lo = this.rd(this.SP); this.SP = (this.SP + 1) & 0xffff;
      const hi = this.rd(this.SP); this.SP = (this.SP + 1) & 0xffff;
      return (hi << 8) | lo;
    }

    // Set S, Z, P from a result; AC and CY as given.
    szp(res, cy, ac) {
      this.F = (res & 0x80) | (res === 0 ? 0x40 : 0) | (ac ? 0x10 : 0) | (PARITY[res] ? 0x04 : 0) | (cy ? 0x01 : 0);
    }

    cond(c) {
      switch (c) {
        case 0: return !this.flag("Z"); case 1: return !!this.flag("Z");
        case 2: return !this.flag("CY"); case 3: return !!this.flag("CY");
        case 4: return !this.flag("P"); case 5: return !!this.flag("P");
        case 6: return !this.flag("S"); default: return !!this.flag("S");
      }
    }

    alu(i, v) {
      const a = this.A;
      const cin = (i === 1 || i === 3) ? this.flag("CY") : 0;
      let r;
      switch (i) {
        case 0: case 1: // ADD, ADC
          r = a + v + cin;
          this.A = r & 0xff;
          this.szp(this.A, r > 0xff, (a & 0xf) + (v & 0xf) + cin > 0xf);
          break;
        case 2: case 3: case 7: { // SUB, SBB, CMP  (A + ~v + 1 - borrow)
          r = a - v - cin;
          const res = r & 0xff;
          const ac = (a & 0xf) + (~v & 0xf) + (1 - cin) > 0xf;
          if (i !== 7) this.A = res;
          this.szp(res, r < 0, ac);
          break;
        }
        case 4: this.A = a & v; this.szp(this.A, 0, 1); break; // ANA: 8085 sets AC
        case 5: this.A = a ^ v; this.szp(this.A, 0, 0); break; // XRA
        case 6: this.A = a | v; this.szp(this.A, 0, 0); break; // ORA
      }
    }

    /** Execute one instruction. Returns the T-states used (0 if halted). */
    step() {
      if (this.halted) return 0;
      const at = this.PC;
      const op = this.fetch();
      const info = OPS[op];
      if (!info) {
        this.PC = at;
        this.halted = true;
        this.error = `Unknown opcode ${hex2(op)}H at ${hex4(at)}H`;
        return 0;
      }
      let t = info.t;

      if (op === 0x76) { // HLT
        this.halted = true;
      } else if ((op & 0xc0) === 0x40) { // MOV d,s
        this.setR((op >> 3) & 7, this.getR(op & 7));
      } else if ((op & 0xc0) === 0x80) { // ALU r
        this.alu((op >> 3) & 7, this.getR(op & 7));
      } else if ((op & 0xc7) === 0x06) { // MVI
        this.setR((op >> 3) & 7, this.fetch());
      } else if ((op & 0xc7) === 0x04) { // INR
        const r = (op >> 3) & 7, v = this.getR(r), res = (v + 1) & 0xff;
        this.setR(r, res);
        this.szp(res, this.flag("CY"), (v & 0xf) === 0xf);
      } else if ((op & 0xc7) === 0x05) { // DCR
        const r = (op >> 3) & 7, v = this.getR(r), res = (v - 1) & 0xff;
        this.setR(r, res);
        this.szp(res, this.flag("CY"), (v & 0xf) !== 0);
      } else if ((op & 0xcf) === 0x01) { // LXI
        this.setRP((op >> 4) & 3, this.fetch16());
      } else if ((op & 0xcf) === 0x03) { // INX
        const p = (op >> 4) & 3; this.setRP(p, this.getRP(p) + 1);
      } else if ((op & 0xcf) === 0x0b) { // DCX
        const p = (op >> 4) & 3; this.setRP(p, this.getRP(p) - 1);
      } else if ((op & 0xcf) === 0x09) { // DAD
        const r = this.HL + this.getRP((op >> 4) & 3);
        this.HL = r & 0xffff;
        this.setFlag("CY", r > 0xffff);
      } else if ((op & 0xcf) === 0xc5) { // PUSH
        const p = (op >> 4) & 3;
        this.push(p === 3 ? (this.A << 8) | this.F : this.getRP(p));
      } else if ((op & 0xcf) === 0xc1) { // POP
        const p = (op >> 4) & 3, v = this.pop();
        if (p === 3) { this.A = v >> 8; this.F = v & 0xff; } else this.setRP(p, v);
      } else if ((op & 0xc7) === 0xc6) { // ALU immediate
        this.alu((op >> 3) & 7, this.fetch());
      } else if ((op & 0xc7) === 0xc2) { // Jcc
        const a = this.fetch16();
        if (this.cond((op >> 3) & 7)) this.PC = a; else t = info.t2;
      } else if ((op & 0xc7) === 0xc4) { // Ccc
        const a = this.fetch16();
        if (this.cond((op >> 3) & 7)) { this.push(this.PC); this.PC = a; } else t = info.t2;
      } else if ((op & 0xc7) === 0xc0) { // Rcc
        if (this.cond((op >> 3) & 7)) this.PC = this.pop(); else t = info.t2;
      } else if ((op & 0xc7) === 0xc7) { // RST n
        this.push(this.PC);
        this.PC = op & 0x38;
      } else {
        switch (op) {
          case 0x00: break; // NOP
          case 0x02: this.wr(this.BC, this.A); break; // STAX B
          case 0x12: this.wr(this.DE, this.A); break; // STAX D
          case 0x0a: this.A = this.rd(this.BC); break; // LDAX B
          case 0x1a: this.A = this.rd(this.DE); break; // LDAX D
          case 0x22: { const a = this.fetch16(); this.wr(a, this.L); this.wr(a + 1, this.H); break; } // SHLD
          case 0x2a: { const a = this.fetch16(); this.L = this.rd(a); this.H = this.rd(a + 1); break; } // LHLD
          case 0x32: this.wr(this.fetch16(), this.A); break; // STA
          case 0x3a: this.A = this.rd(this.fetch16()); break; // LDA
          case 0x07: { const c = this.A >> 7; this.A = ((this.A << 1) | c) & 0xff; this.setFlag("CY", c); break; } // RLC
          case 0x0f: { const c = this.A & 1; this.A = (this.A >> 1) | (c << 7); this.setFlag("CY", c); break; } // RRC
          case 0x17: { const c = this.A >> 7; this.A = ((this.A << 1) | this.flag("CY")) & 0xff; this.setFlag("CY", c); break; } // RAL
          case 0x1f: { const c = this.A & 1; this.A = (this.A >> 1) | (this.flag("CY") << 7); this.setFlag("CY", c); break; } // RAR
          case 0x27: { // DAA
            const a = this.A;
            let corr = 0, cy = this.flag("CY");
            if ((a & 0x0f) > 9 || this.flag("AC")) corr |= 0x06;
            if (a > 0x99 || cy) { corr |= 0x60; cy = 1; }
            const res = (a + corr) & 0xff;
            this.A = res;
            this.szp(res, cy, (a & 0x0f) + (corr & 0x0f) > 0x0f);
            break;
          }
          case 0x2f: this.A = ~this.A & 0xff; break; // CMA
          case 0x37: this.setFlag("CY", 1); break; // STC
          case 0x3f: this.setFlag("CY", !this.flag("CY")); break; // CMC
          case 0x20: // RIM: SID | pending interrupts (none) | IE | masks
            this.A = (this.SID << 7) | (this.IE ? 0x08 : 0) | (this.masks & 0x07);
            break;
          case 0x30: // SIM
            if (this.A & 0x08) this.masks = this.A & 0x07;
            if (this.A & 0x40) this.SOD = (this.A >> 7) & 1;
            break;
          case 0xc3: this.PC = this.fetch16(); break; // JMP
          case 0xcd: { const a = this.fetch16(); this.push(this.PC); this.PC = a; break; } // CALL
          case 0xc9: this.PC = this.pop(); break; // RET
          case 0xd3: { // OUT
            const p = this.fetch();
            this.ports[p] = this.A;
            if (this.onOut) this.onOut(p, this.A);
            break;
          }
          case 0xdb: this.A = this.ports[this.fetch()]; break; // IN
          case 0xe3: { // XTHL
            const l = this.rd(this.SP), h = this.rd(this.SP + 1);
            this.wr(this.SP, this.L); this.wr(this.SP + 1, this.H);
            this.L = l; this.H = h;
            break;
          }
          case 0xe9: this.PC = this.HL; break; // PCHL
          case 0xeb: { const d = this.DE; this.DE = this.HL; this.HL = d; break; } // XCHG
          case 0xf3: this.IE = false; break; // DI
          case 0xf9: this.SP = this.HL; break; // SPHL
          case 0xfb: this.IE = true; break; // EI
        }
      }
      this.cycles += t;
      this.count++;
      return t;
    }
  }

  /** Disassemble the instruction at addr: { text, size } */
  function disassemble(mem, addr) {
    const op = mem[addr & 0xffff];
    const info = OPS[op];
    if (!info) return { text: `DB ${hex2(op)}H`, size: 1 };
    const b1 = mem[(addr + 1) & 0xffff], b2 = mem[(addr + 2) & 0xffff];
    const text = info.text
      .replace("d16", hex4(b1 | (b2 << 8)) + "H")
      .replace("a16", hex4(b1 | (b2 << 8)) + "H")
      .replace("d8", hex2(b1) + "H");
    return { text, size: info.size };
  }

  const api = { CPU, OPS, REG, RP, RP_STACK, CC, ALU, ALUI, FLAG, disassemble, hex2, hex4 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Sim8085 = Object.assign(root.Sim8085 || {}, api);
})(typeof window !== "undefined" ? window : globalThis);
