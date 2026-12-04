/* Tests for the 8085 simulator.  Run with:  node simulator/8085/test.js */
"use strict";
const S = require("./cpu.js");
const A = require("./assembler.js");
const { EXAMPLES } = require("./examples.js");

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) passed++;
  else { failed++; console.log(`FAIL  ${name}${detail ? "  — " + detail : ""}`); }
}

/** Assemble `code`, optionally set registers, run to HLT. Returns the CPU. */
function run(code, setup, maxSteps = 100000) {
  const r = A.assemble(code);
  if (!r.ok) throw new Error(`Assembly failed: ${JSON.stringify(r.errors)}`);
  const cpu = new S.CPU();
  for (const [a, b] of r.image) cpu.mem[a] = b;
  cpu.reset(r.start);
  if (setup) setup(cpu);
  let n = 0;
  while (!cpu.halted && n++ < maxSteps) cpu.step();
  if (!cpu.halted) throw new Error("did not halt");
  return cpu;
}
const flags = (c) => ({ S: c.flag("S"), Z: c.flag("Z"), AC: c.flag("AC"), P: c.flag("P"), CY: c.flag("CY") });
const sameFlags = (name, c, want) => {
  const got = flags(c);
  const bad = Object.keys(want).filter((k) => got[k] !== want[k]);
  check(name, bad.length === 0, `flags ${JSON.stringify(got)} expected ${JSON.stringify(want)}`);
};

/* ---------- opcode table ---------- */
check("246 documented opcodes", S.OPS.filter(Boolean).length === 246);
for (const op of [0x08, 0x10, 0x18, 0x28, 0x38, 0xcb, 0xd9, 0xdd, 0xed, 0xfd]) check(`opcode ${S.hex2(op)} undefined`, !S.OPS[op]);

/* ---------- arithmetic flags ---------- */
let c = run("MVI A,3AH\nADI 0C6H\nHLT");
check("ADD wraps to 00", c.A === 0x00); sameFlags("ADD 3A+C6", c, { S: 0, Z: 1, AC: 1, P: 1, CY: 1 });

c = run("MVI A,05H\nSUI 07H\nHLT");
check("SUB 05-07 = FE", c.A === 0xfe); sameFlags("SUB 05-07", c, { S: 1, Z: 0, AC: 0, P: 0, CY: 1 });

c = run("MVI A,42H\nCPI 42H\nHLT");
check("CMP keeps A", c.A === 0x42); sameFlags("CMP equal", c, { Z: 1, CY: 0 });
c = run("MVI A,10H\nCPI 20H\nHLT"); sameFlags("CMP A<data", c, { Z: 0, CY: 1 });

c = run("STC\nMVI A,10H\nACI 05H\nHLT"); check("ACI adds carry", c.A === 0x16);
c = run("STC\nMVI A,10H\nSBI 05H\nHLT"); check("SBI subtracts borrow", c.A === 0x0a);

c = run("MVI A,0F0H\nANI 3CH\nHLT"); check("ANI", c.A === 0x30); sameFlags("ANA sets AC, clears CY", c, { AC: 1, CY: 0, P: 1 });
c = run("STC\nMVI A,0F0H\nORI 0FH\nHLT"); check("ORI", c.A === 0xff); sameFlags("ORA clears AC/CY", c, { S: 1, AC: 0, CY: 0, P: 1 });
c = run("MVI A,55H\nXRA A\nHLT"); check("XRA A clears A", c.A === 0); sameFlags("XRA A", c, { Z: 1, P: 1, CY: 0, AC: 0 });

/* ---------- INR / DCR ---------- */
c = run("STC\nMVI B,0FFH\nINR B\nHLT"); check("INR FF -> 00", c.B === 0); sameFlags("INR FF", c, { Z: 1, AC: 1, CY: 1 });
c = run("MVI B,00H\nDCR B\nHLT"); check("DCR 00 -> FF", c.B === 0xff); sameFlags("DCR 00", c, { S: 1, AC: 0, CY: 0 });
c = run("MVI B,01H\nDCR B\nHLT"); sameFlags("DCR 01", c, { Z: 1, AC: 1 });
c = run("LXI H,2050H\nMVI M,7FH\nINR M\nHLT"); check("INR M", c.mem[0x2050] === 0x80); sameFlags("INR 7F", c, { S: 1, AC: 1 });

/* ---------- DAA ---------- */
c = run("MVI A,58H\nADI 67H\nDAA\nHLT"); check("DAA 58+67", c.A === 0x25 && c.flag("CY") === 1);
c = run("MVI A,15H\nADI 27H\nDAA\nHLT"); check("DAA 15+27", c.A === 0x42 && c.flag("CY") === 0);
c = run("MVI A,99H\nADI 01H\nDAA\nHLT"); check("DAA 99+01", c.A === 0x00 && c.flag("CY") === 1 && c.flag("Z") === 1);

/* ---------- rotates ---------- */
c = run("MVI A,81H\nRLC\nHLT"); check("RLC", c.A === 0x03 && c.flag("CY") === 1);
c = run("MVI A,81H\nRRC\nHLT"); check("RRC", c.A === 0xc0 && c.flag("CY") === 1);
c = run("STC\nCMC\nMVI A,80H\nRAL\nHLT"); check("RAL", c.A === 0x00 && c.flag("CY") === 1);
c = run("STC\nMVI A,01H\nRAR\nHLT"); check("RAR", c.A === 0x80 && c.flag("CY") === 1);
c = run("MVI A,0F0H\nCMA\nHLT"); check("CMA", c.A === 0x0f);

/* ---------- 16-bit ---------- */
c = run("LXI H,0FFFFH\nLXI B,0002H\nDAD B\nHLT"); check("DAD carry", c.HL === 0x0001 && c.flag("CY") === 1);
c = run("LXI D,00FFH\nINX D\nHLT"); check("INX", c.DE === 0x0100);
c = run("LXI B,0000H\nDCX B\nHLT"); check("DCX wraps", c.BC === 0xffff);
c = run("LXI H,1234H\nSHLD 2050H\nLXI H,0\nLHLD 2050H\nHLT"); check("SHLD/LHLD", c.HL === 0x1234 && c.mem[0x2050] === 0x34 && c.mem[0x2051] === 0x12);
c = run("LXI H,1111H\nLXI D,2222H\nXCHG\nHLT"); check("XCHG", c.HL === 0x2222 && c.DE === 0x1111);
c = run("MVI A,77H\nLXI B,2060H\nSTAX B\nMVI A,0\nLDAX B\nHLT"); check("STAX/LDAX", c.A === 0x77);

/* ---------- stack ---------- */
c = run("LXI SP,3000H\nMVI A,0AAH\nSTC\nPUSH PSW\nMVI A,0\nCMC\nPOP PSW\nHLT"); check("PUSH/POP PSW", c.A === 0xaa && c.flag("CY") === 1 && c.SP === 0x3000);
c = run("LXI SP,3000H\nLXI H,1234H\nLXI D,5678H\nPUSH D\nXTHL\nPOP D\nHLT"); check("XTHL", c.HL === 0x5678 && c.DE === 0x1234);
c = run("LXI H,2345H\nSPHL\nHLT"); check("SPHL", c.SP === 0x2345);
c = run("  ORG 2000H\n  LXI SP,3000H\n  CALL SUB\n  HLT\nSUB: MVI A,5\n  RET"); check("CALL/RET", c.A === 5 && c.SP === 0x3000);
c = run("  ORG 0\n  JMP START\n  ORG 8\n  MVI A,8\n  RET\nSTART: LXI SP,3000H\n  RST 1\n  HLT"); check("RST 1 -> 0008H", c.A === 8 && c.SP === 0x3000);
c = run("  LXI H,DEST\n  PCHL\n  MVI A,1\nDEST: MVI A,2\n  HLT"); check("PCHL", c.A === 2);

/* ---------- conditional timing ---------- */
c = run("MVI A,1\nORA A\nJZ X\nX: HLT"); check("JZ not taken = 7T", c.cycles === 7 + 4 + 7 + 5, `got ${c.cycles}`);
c = run("XRA A\nJZ X\nX: HLT"); check("JZ taken = 10T", c.cycles === 4 + 10 + 5, `got ${c.cycles}`);
c = run("LXI SP,3000H\nXRA A\nCNZ X\nCALL Y\nHLT\nY: RZ\nX: HLT"); check("CNZ not taken 9T, RZ taken 12T", c.cycles === 10 + 4 + 9 + 18 + 12 + 5, `got ${c.cycles}`);
c = run("LXI SP,3000H\nXRA A\nCALL Y\nHLT\nY: RNZ\nRET"); check("RNZ not taken 6T", c.cycles === 10 + 4 + 18 + 6 + 10 + 5, `got ${c.cycles}`);
c = run("LXI SP,3000H\nCALL X\nHLT\nX: RET"); check("CALL 18T + RET 10T", c.cycles === 10 + 18 + 10 + 5, `got ${c.cycles}`);

/* ---------- I/O, RIM / SIM ---------- */
const outs = [];
c = run("MVI A,5AH\nOUT 10H\nIN 20H\nHLT", (cpu) => { cpu.ports[0x20] = 0x99; cpu.onOut = (p, v) => outs.push([p, v]); });
check("OUT", c.ports[0x10] === 0x5a && outs.length === 1 && outs[0][0] === 0x10);
check("IN", c.A === 0x99);
c = run("MVI A,0DH\nSIM\nEI\nRIM\nHLT"); check("SIM masks / RIM", c.masks === 0x05 && c.A === 0x0d, `A=${S.hex2(c.A)}`);
c = run("MVI A,0C0H\nSIM\nHLT"); check("SIM SOD", c.SOD === 1);

/* ---------- unknown opcode ---------- */
c = new S.CPU(); c.mem[0] = 0x08; c.step(); check("unknown opcode halts with error", c.halted && /Unknown opcode 08H/.test(c.error));

/* ---------- assembler ---------- */
let r = A.assemble("X EQU 10H\nY: EQU X*2\n ORG 100H\nMSG: DB 'HI', 1, X+1\n DW MSG, $\n DS 3\nN: NOP");
check("assembler ok", r.ok, JSON.stringify(r.errors));
check("EQU", r.symbols.X === 0x10 && r.symbols.Y === 0x20);
check("DB string + expr", r.image.get(0x100) === 0x48 && r.image.get(0x101) === 0x49 && r.image.get(0x103) === 0x11);
check("DW and $", r.image.get(0x104) === 0x00 && r.image.get(0x105) === 0x01 && r.image.get(0x106) === 0x04 && r.image.get(0x107) === 0x01);
check("DS reserves", r.symbols.N === 0x10b);
check("numbers", A.evaluate("1010B+17Q+0x10+'A'+10", {}, 0, {}) === 10 + 15 + 16 + 65 + 10);
check("plain hex option", A.evaluate("2050", {}, 0, { plainHex: true }) === 0x2050);
r = A.assemble("JMP LATER\nLATER: HLT"); check("forward label", r.ok && r.image.get(1) === 3);
r = A.assemble("A: NOP"); check("register name as label rejected", !r.ok);
r = A.assemble(" ORG 0\n DB 1\n ORG 0\n DB 2"); check("overlap detected", !r.ok);
r = A.assemble("mov a,b\nmvi m,0ffh"); check("lower case", r.ok && r.image.get(0) === 0x78 && r.image.get(1) === 0x36);
r = A.assemble("ldA 2050"); check("decimal warning", r.warnings.length === 1);

// every opcode assembles back from its own disassembly
let roundTrip = 0;
S.OPS.forEach((info, op) => {
  if (!info) return;
  const mem = new Uint8Array(3); mem[0] = op; mem[1] = 0x34; mem[2] = 0x12;
  const text = S.disassemble(mem, 0).text;
  const rr = A.assemble(text);
  const bytes = rr.listing[0].bytes;
  if (rr.ok && bytes[0] === op && bytes.length === info.size) roundTrip++;
  else console.log("round trip failed:", S.hex2(op), text, JSON.stringify(rr.errors));
});
check("all 246 opcodes round-trip through the assembler", roundTrip === 246, `${roundTrip}`);

/* ---------- example programs ---------- */
for (const ex of EXAMPLES) {
  try {
    const cpu = run(ex.code);
    const bad = Object.entries(ex.check).filter(([a, v]) => cpu.mem[+a] !== v)
      .map(([a, v]) => `${S.hex4(+a)}=${S.hex2(cpu.mem[+a])} want ${S.hex2(v)}`);
    const badPorts = Object.entries(ex.ports || {}).filter(([p, v]) => cpu.ports[+p] !== v).map(([p]) => `port ${p}`);
    check(`example: ${ex.name}`, !bad.length && !badPorts.length, bad.concat(badPorts).join(", "));
  } catch (e) { check(`example: ${ex.name}`, false, e.message); }
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
