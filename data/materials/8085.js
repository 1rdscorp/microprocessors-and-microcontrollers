/* =====================================================================
 *  8085 MICROPROCESSOR  —  category id: "8085"
 * ---------------------------------------------------------------------
 *  Every material needs a `subcategory`, one of:
 *    "software", "documentation", "games", "files",
 *    "tutorials", "videos", "projects", "other"
 *  `topic` is optional free text that groups items inside a subcategory.
 *
 *  Template (remove the // and paste it inside the [ … ] list, under
 *  the matching ── SECTION ── comment):
 *
 *  {
 *    id: "8085-my-item",                 // unique across the whole site
 *    title: "My item",
 *    subcategory: "tutorials",
 *    topic: "Arithmetic Programs",                      // optional
 *    description: "One sentence about it.",
 *    url: "https://example.com",        // a website / download page
 *    file: "files/8085/…",               // OR a file you put in files/
 *    boards: ["8085 Trainer Kit", "Simulator"],
 *    tags: ["example"],
 *    added: "2026-12-03",               // YYYY-MM-DD
 *  },
 *
 *  All fields except `title` and `subcategory` are optional.
 *  Full list of fields: ADDING_CONTENT.md
 * ===================================================================== */

addMaterials("8085", [
  // ───────────── SOFTWARE ─────────────
  {
    id: "8085-online-simulator",
    title: "8085 Online Simulator",
    subcategory: "software",
    topic: "Simulators",
    description:
      "Write, assemble and run 8085 programs in your browser. Watch registers, flags, memory and I/O ports change as you step through the code.",
    icon: "🖥️",
    url: "simulator/8085/index.html",
    urlLabel: "Open the simulator",
    boards: ["Simulator"],
    tags: ["simulator", "assembly", "assembler", "beginner"],
    difficulty: "Beginner",
    added: "2026-12-04",
    featured: true,
    content: `
      ## What it does
      - **Assembler** with labels, \`ORG\`, \`DB\`, \`DW\`, \`DS\`, \`EQU\` and clear error messages
      - **All 246 instructions**, with correct flags and T-state counts
      - **Step** through a program one instruction at a time, or **Run** it at full, fast or slow speed
      - **Breakpoints**: click a line in the listing
      - Edit registers, flags and memory directly
      - **I/O ports** with LEDs for \`OUT\`, and values you set for \`IN\`
      - 10 ready-made example programs: addition, multiplication, sorting, BCD, block transfer, subroutines and more

      ## Tips
      - Hex numbers need an **H** at the end and must start with a digit: \`0FFH\`, \`2050H\`.
        Tick **Numbers without H are hex** to type them the way trainer kits do.
      - Set the stack pointer (\`LXI SP,27FFH\`) before using \`CALL\` or \`PUSH\`.
      - Your program is saved in your browser automatically.
    `,
  },

  // ───────────── DOCUMENTATION ─────────────
  {
    id: "8085-instruction-set",
    title: "8085 instruction set cheat sheet",
    subcategory: "documentation",
    topic: "Instruction Set",
    description: "Registers, flags and the most used 8085 instructions with their opcodes and sizes on one page.",
    icon: "📋",
    boards: ["Any"],
    tags: ["assembly", "opcodes", "cheat-sheet", "reference"],
    difficulty: "Beginner",
    added: "2026-12-03",
    featured: true,
    content: `
      ## Registers
      | Register | Size | Use |
      |---|---|---|
      | A (Accumulator) | 8-bit | Result of arithmetic and logic operations |
      | B, C, D, E, H, L | 8-bit | General purpose; pairs BC, DE, HL hold 16-bit values |
      | M | — | The memory byte at the address in HL |
      | SP | 16-bit | Stack pointer |
      | PC | 16-bit | Program counter |

      ## Flags
      | Bit | 7 | 6 | 5 | 4 | 3 | 2 | 1 | 0 |
      |---|---|---|---|---|---|---|---|---|
      | Flag | S (sign) | Z (zero) | — | AC (aux. carry) | — | P (parity) | — | CY (carry) |

      ## Data transfer
      | Instruction | Opcode | Bytes | Example |
      |---|---|---|---|
      | MOV r1, r2 | 40–7F | 1 | \`MOV A,B\` = 78 |
      | MVI r, data | 06/0E/16/1E/26/2E/36/3E | 2 | \`MVI A,05H\` = 3E 05 |
      | LXI rp, data16 | 01/11/21/31 | 3 | \`LXI H,2050H\` = 21 50 20 |
      | LDA addr | 3A | 3 | \`LDA 2050H\` = 3A 50 20 |
      | STA addr | 32 | 3 | \`STA 2052H\` = 32 52 20 |
      | LHLD / SHLD addr | 2A / 22 | 3 | Load / store HL |
      | LDAX B / D | 0A / 1A | 1 | A ← memory at BC / DE |
      | STAX B / D | 02 / 12 | 1 | Memory at BC / DE ← A |
      | XCHG | EB | 1 | Swap HL and DE |

      ## Arithmetic
      | Instruction | Opcode | Bytes | What it does |
      |---|---|---|---|
      | ADD r / ADD M | 80–87 / 86 | 1 | A ← A + r |
      | ADI data | C6 | 2 | A ← A + data |
      | ADC r / ACI data | 88–8F / CE | 1 / 2 | Add with carry |
      | SUB r / SUI data | 90–97 / D6 | 1 / 2 | A ← A − r |
      | SBB r / SBI data | 98–9F / DE | 1 / 2 | Subtract with borrow |
      | INR r / DCR r | e.g. 3C / 3D (A) | 1 | Increment / decrement |
      | INX rp / DCX rp | 03/13/23/33 · 0B/1B/2B/3B | 1 | 16-bit increment / decrement |
      | DAD rp | 09/19/29/39 | 1 | HL ← HL + rp |
      | DAA | 27 | 1 | Decimal adjust A (BCD) |

      ## Logic
      | Instruction | Opcode | Bytes | What it does |
      |---|---|---|---|
      | ANA r / ANI data | A0–A7 / E6 | 1 / 2 | AND with A |
      | ORA r / ORI data | B0–B7 / F6 | 1 / 2 | OR with A |
      | XRA r / XRI data | A8–AF / EE | 1 / 2 | XOR with A (\`XRA A\` clears A) |
      | CMP r / CPI data | B8–BF / FE | 1 / 2 | Compare with A (sets flags only) |
      | CMA / CMC / STC | 2F / 3F / 37 | 1 | Complement A / complement carry / set carry |
      | RLC / RRC / RAL / RAR | 07 / 0F / 17 / 1F | 1 | Rotate A |

      ## Branching
      | Instruction | Opcode | Bytes |
      |---|---|---|
      | JMP addr | C3 | 3 |
      | JZ / JNZ | CA / C2 | 3 |
      | JC / JNC | DA / D2 | 3 |
      | JP / JM | F2 / FA | 3 |
      | JPE / JPO | EA / E2 | 3 |
      | CALL addr | CD | 3 |
      | CZ / CNZ / CC / CNC | CC / C4 / DC / D4 | 3 |
      | RET | C9 | 1 |
      | RZ / RNZ / RC / RNC | C8 / C0 / D8 / D0 | 1 |
      | PCHL | E9 | 1 |
      | RST 0 … RST 7 | C7, CF, D7, DF, E7, EF, F7, FF | 1 |

      ## Stack, I/O and control
      | Instruction | Opcode | Bytes |
      |---|---|---|
      | PUSH B / D / H / PSW | C5 / D5 / E5 / F5 | 1 |
      | POP B / D / H / PSW | C1 / D1 / E1 / F1 | 1 |
      | XTHL / SPHL | E3 / F9 | 1 |
      | IN port / OUT port | DB / D3 | 2 |
      | EI / DI | FB / F3 | 1 |
      | RIM / SIM | 20 / 30 | 1 |
      | NOP | 00 | 1 |
      | HLT | 76 | 1 |

      > 16-bit addresses are stored **low byte first**: \`LDA 2050H\` is written 3A **50 20**.
    `,
  },

  // ───────────── GAMES ─────────────
  // (none yet)

  // ───────────── FILES ─────────────
  {
    id: "8085-add-two-numbers",
    title: "add8.asm — add two 8-bit numbers",
    subcategory: "files",
    topic: "Arithmetic Programs",
    description:
      "Adds the bytes at 2050H and 2051H, stores the sum at 2052H and the carry at 2053H. Includes the hex listing for trainer kits.",
    icon: "➕",
    file: "files/8085/add8.asm",
    links: [{ label: "Run it in the simulator", url: "simulator/8085/index.html?example=add8" }],
    size: "1 KB",
    boards: ["8085 Trainer Kit", "Simulator"],
    tags: ["assembly", "arithmetic", "beginner"],
    difficulty: "Beginner",
    added: "2026-12-03",
    content: `
      ## Program
      \`\`\`asm
              ORG 2000H
              LXI H,2050H   ; HL points to the first number
              MOV A,M       ; A = first number
              INX H
              ADD M         ; A = A + second number
              MVI C,00H     ; C = carry (starts at 0)
              JNC SKIP
              INR C         ; carry happened -> C = 1
      SKIP:   INX H
              MOV M,A       ; store sum at 2052H
              INX H
              MOV M,C       ; store carry at 2053H
              HLT
      \`\`\`

      ## Hex listing (to type into a trainer kit)
      | Address | Bytes | Instruction |
      |---|---|---|
      | 2000 | 21 50 20 | LXI H,2050H |
      | 2003 | 7E | MOV A,M |
      | 2004 | 23 | INX H |
      | 2005 | 86 | ADD M |
      | 2006 | 0E 00 | MVI C,00H |
      | 2008 | D2 0C 20 | JNC SKIP (200CH) |
      | 200B | 0C | INR C |
      | 200C | 23 | SKIP: INX H |
      | 200D | 77 | MOV M,A |
      | 200E | 23 | INX H |
      | 200F | 71 | MOV M,C |
      | 2010 | 76 | HLT |

      ## Try it
      | Input | Output |
      |---|---|
      | 2050 = 35H, 2051 = 4AH | 2052 = 7FH, 2053 = 00H |
      | 2050 = F0H, 2051 = 25H | 2052 = 15H, 2053 = 01H |
    `,
  },

  // ───────────── TUTORIALS ─────────────
  // (none yet)

  // ───────────── VIDEOS ─────────────
  // (none yet)

  // ───────────── PROJECTS ─────────────
  // (none yet)

  // ───────────── OTHER MATERIALS ─────────────
  // (none yet)
]);
