#!/usr/bin/env python3
"""Tests for sim8085.py.   Run:  python3 test_sim8085.py

The GPIO test uses gpiozero's mock pins, so it also runs on a normal PC
(it is skipped if gpiozero is not installed).
"""
import io
import os
import sys
import unittest
from contextlib import redirect_stdout

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sim8085 as S  # noqa: E402


def run(code, setup=None, max_steps=100000):
    prog = S.assemble(code)
    assert prog.ok, prog.errors
    cpu = S.make_cpu(prog)
    if setup:
        setup(cpu)
    n = 0
    while not cpu.halted and n < max_steps:
        cpu.step()
        n += 1
    return cpu


def flags(cpu):
    return {f: cpu.flag(f) for f in S.FLAG_NAMES}


EXPECTED = {
    "add8": {0x2052: 0x15, 0x2053: 0x01},
    "add16": {0x2054: 0x68, 0x2055: 0x24, 0x2056: 0x01},
    "multiply": {0x2052: 0x32, 0x2053: 0x00},
    "largest": {0x2060: 0xA5},
    "block": {0x2070: 0x11, 0x2071: 0x22, 0x2072: 0x33, 0x2073: 0x44, 0x2074: 0x55},
    "bcd": {0x2052: 0x25, 0x2053: 0x01},
    "ones": {0x2051: 0x05},
    "sort": {0x2051: 0x07, 0x2052: 0x12, 0x2053: 0x33, 0x2054: 0x45, 0x2055: 0xF0},
    "square": {0x2051: 0x90},
}


class TestCPU(unittest.TestCase):
    def test_opcode_count(self):
        self.assertEqual(sum(1 for o in S.OPS if o), 246)

    def test_add_flags(self):
        c = run("MVI A,3AH\nADI 0C6H\nHLT")
        self.assertEqual(c.A, 0)
        self.assertEqual(flags(c), {"S": 0, "Z": 1, "AC": 1, "P": 1, "CY": 1})

    def test_sub_flags(self):
        c = run("MVI A,05H\nSUI 07H\nHLT")
        self.assertEqual(c.A, 0xFE)
        self.assertEqual(flags(c), {"S": 1, "Z": 0, "AC": 0, "P": 0, "CY": 1})

    def test_logic_flags(self):
        c = run("MVI A,0F0H\nANI 3CH\nHLT")
        self.assertEqual((c.A, c.flag("AC"), c.flag("CY")), (0x30, 1, 0))
        c = run("STC\nMVI A,0F0H\nORI 0FH\nHLT")
        self.assertEqual((c.A, c.flag("AC"), c.flag("CY")), (0xFF, 0, 0))

    def test_inr_dcr_keep_carry(self):
        c = run("STC\nMVI B,0FFH\nINR B\nHLT")
        self.assertEqual((c.B, c.flag("Z"), c.flag("AC"), c.flag("CY")), (0, 1, 1, 1))
        c = run("MVI B,00H\nDCR B\nHLT")
        self.assertEqual((c.B, c.flag("S"), c.flag("AC")), (0xFF, 1, 0))

    def test_daa(self):
        c = run("MVI A,58H\nADI 67H\nDAA\nHLT")
        self.assertEqual((c.A, c.flag("CY")), (0x25, 1))

    def test_stack_and_calls(self):
        c = run("LXI SP,3000H\nMVI A,0AAH\nSTC\nPUSH PSW\nMVI A,0\nCMC\nPOP PSW\nHLT")
        self.assertEqual((c.A, c.flag("CY"), c.SP), (0xAA, 1, 0x3000))
        c = run("  ORG 0\n  JMP START\n  ORG 8\n  MVI A,8\n  RET\nSTART: LXI SP,3000H\n  RST 1\n  HLT")
        self.assertEqual((c.A, c.SP), (8, 0x3000))

    def test_t_states(self):
        self.assertEqual(run("XRA A\nJZ X\nX: HLT").cycles, 4 + 10 + 5)
        self.assertEqual(run("MVI A,1\nORA A\nJZ X\nX: HLT").cycles, 7 + 4 + 7 + 5)
        self.assertEqual(run("LXI SP,3000H\nCALL X\nHLT\nX: RET").cycles, 10 + 18 + 10 + 5)

    def test_io_hooks(self):
        seen = []

        def setup(cpu):
            cpu.on_out = lambda p, v: seen.append((p, v))
            cpu.on_in = lambda p: 0x99 if p == 0x20 else None
        c = run("MVI A,5AH\nOUT 10H\nIN 20H\nHLT", setup)
        self.assertEqual(seen, [(0x10, 0x5A)])
        self.assertEqual(c.A, 0x99)

    def test_sim_sod_hook(self):
        levels = []
        run("MVI A,0C0H\nSIM\nMVI A,40H\nSIM\nHLT", lambda c: setattr(c, "on_sod", levels.append))
        self.assertEqual(levels, [1, 0])

    def test_unknown_opcode(self):
        c = S.CPU()
        c.mem[0] = 0x08
        c.step()
        self.assertTrue(c.halted)
        self.assertIn("Unknown opcode 08H", c.error)

    def test_examples(self):
        for eid, expected in EXPECTED.items():
            with self.subTest(example=eid):
                c = run(S.get_example(eid)[2])
                self.assertTrue(c.halted and not c.error)
                for a, v in expected.items():
                    self.assertEqual(c.mem[a], v, "%s at %04X" % (eid, a))

    def test_ports_example(self):
        outs = []
        run(S.get_example("ports")[2], lambda c: setattr(c, "on_out", lambda p, v: outs.append(v)))
        self.assertEqual(outs, list(range(10)))

    def test_chaser_example(self):
        outs = []
        prog = S.assemble(S.get_example("chaser")[2])
        cpu = S.make_cpu(prog)
        cpu.on_out = lambda p, v: outs.append(v)
        while len(outs) < 9:
            cpu.step()
        self.assertEqual(outs, [1, 2, 4, 8, 16, 32, 64, 128, 1])
        # each step of the chaser takes about 0.25 s at 3 MHz
        self.assertAlmostEqual(cpu.cycles / 8 / S.CLOCK_HZ, 0.25, places=2)


class TestAssembler(unittest.TestCase):
    def test_round_trip_all_opcodes(self):
        mem = bytearray(3)
        for op, info in enumerate(S.OPS):
            if not info:
                continue
            mem[0], mem[1], mem[2] = op, 0x34, 0x12
            text, size = S.disassemble(mem, 0)
            prog = S.assemble(text)
            self.assertTrue(prog.ok, text)
            self.assertEqual(prog.listing[0]["bytes"][0], op, text)
            self.assertEqual(len(prog.listing[0]["bytes"]), size, text)

    def test_directives(self):
        p = S.assemble("X EQU 10H\n ORG 100H\nMSG: DB 'HI', 1, X+1\n DW MSG, $\n DS 3\nN: NOP")
        self.assertTrue(p.ok, p.errors)
        self.assertEqual([p.image[a] for a in range(0x100, 0x108)], [0x48, 0x49, 1, 0x11, 0x00, 0x01, 0x04, 0x01])
        self.assertEqual(p.symbols["N"], 0x10B)

    def test_errors_are_helpful(self):
        cases = {
            "MVI A,FFH": "start it with 0",
            "MOV A": "MOV needs two registers",
            "JMP NOWHERE": 'Unknown label "NOWHERE"',
            "MVI A,300": "does not fit in 8 bits",
            "MOV M,M": "that opcode is HLT",
            "FOO": 'Unknown instruction "FOO"',
        }
        for src, text in cases.items():
            with self.subTest(src=src):
                p = S.assemble(src)
                self.assertFalse(p.ok)
                self.assertIn(text, p.errors[0][1])

    def test_decimal_warning_and_plain_hex(self):
        self.assertEqual(len(S.assemble("LDA 2050").warnings), 1)
        p = S.assemble("LDA 2050", plain_hex=True)
        self.assertEqual(p.listing[0]["bytes"], [0x3A, 0x50, 0x20])

    def test_intel_hex(self):
        text = S.intel_hex(S.assemble(" ORG 2000H\n MVI A,05H\n HLT").image)
        self.assertEqual(text, ":032000003E057624\n:00000001FF\n")


class TestCommandLine(unittest.TestCase):
    def call(self, *argv):
        buf = io.StringIO()
        with redirect_stdout(buf):
            code = S.main(list(argv))
        return code, buf.getvalue()

    def test_run_example(self):
        code, out = self.call("run", "--example", "add8", "--dump", "2050:2053")
        self.assertEqual(code, 0)
        self.assertIn("Halted at 2010H", out)
        self.assertIn("2052=15", out)
        self.assertIn("T-states: 79", out)

    def test_run_with_input(self):
        import tempfile
        with tempfile.NamedTemporaryFile("w", suffix=".asm", delete=False) as fh:
            fh.write(" IN 05H\n STA 3000H\n HLT\n")
        try:
            code, out = self.call("run", fh.name, "--input", "05=3C")
            self.assertIn("3000=3C", out)
        finally:
            os.unlink(fh.name)

    def test_asm_listing(self):
        code, out = self.call("asm", "--example", "add8")
        self.assertIn("2000  21 50 20", out)

    def test_examples_list(self):
        code, out = self.call("examples")
        for eid in S.EXAMPLE_IDS:
            self.assertIn(eid, out)


class TestGPIO(unittest.TestCase):
    def setUp(self):
        try:
            import gpiozero  # noqa: F401
            from gpiozero.pins.mock import MockFactory
        except ImportError:
            self.skipTest("gpiozero not installed")
        from gpiozero import Device
        Device.pin_factory = MockFactory()
        self.Device = Device

    def tearDown(self):
        self.Device.pin_factory.reset()

    def test_leds_switches_and_sod(self):
        bridge = S.GPIOBridge()
        try:
            cpu = S.make_cpu(S.assemble("MVI A,0A5H\nOUT 01H\nIN 00H\nSTA 3000H\nMVI A,0C0H\nSIM\nHLT"))
            bridge.attach(cpu)
            factory = self.Device.pin_factory
            # press the switches for bits 0 and 7 (pulled up, pressed = low)
            factory.pin(S.DEFAULT_SWITCH_PINS[0]).drive_low()
            factory.pin(S.DEFAULT_SWITCH_PINS[7]).drive_low()
            while not cpu.halted:
                cpu.step()
            leds = [factory.pin(p).state for p in S.DEFAULT_LED_PINS]
            self.assertEqual(leds, [1, 0, 1, 0, 0, 1, 0, 1])  # A5H = 1010 0101, bit 0 first
            self.assertEqual(cpu.mem[0x3000], 0x81)
            self.assertEqual(factory.pin(S.DEFAULT_SOD_PIN).state, 1)
        finally:
            bridge.close()


if __name__ == "__main__":
    unittest.main(verbosity=1)
