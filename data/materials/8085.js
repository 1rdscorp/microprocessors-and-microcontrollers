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
    links: [
      { label: "Step-by-step guide", url: "#/i/8085-simulator-guide" },
      { label: "Raspberry Pi version", url: "#/i/rpi-8085-simulator" },
    ],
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

  {
    id: "8085-simulator-raspberry-pi",
    title: "8085 Simulator for Raspberry Pi (Python)",
    subcategory: "software",
    topic: "Simulators",
    description:
      "A desktop and terminal version of the simulator for the Raspberry Pi. Your 8085 programs can drive real LEDs and read real switches through the GPIO pins.",
    icon: "🍓",
    image: "files/raspberry-pi/sim8085/screenshot.png",
    file: "files/raspberry-pi/sim8085/sim8085.py",
    fileLabel: "Download sim8085.py",
    links: [{ label: "Instructions and GPIO wiring", url: "#/i/rpi-8085-simulator" }],
    boards: ["Simulator"],
    tags: ["simulator", "raspberry-pi", "gpio", "python"],
    difficulty: "Beginner",
    added: "2026-12-04",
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
  {
    id: "8085-simulator-guide",
    title: "How to use the 8085 Online Simulator",
    subcategory: "tutorials",
    topic: "Getting Started",
    description:
      "A step-by-step guide: load an example, step through it, check the answer in memory, set breakpoints, then write and fix your own program.",
    icon: "🧭",
    links: [{ label: "Open the simulator", url: "simulator/8085/index.html" }],
    boards: ["Simulator"],
    tags: ["simulator", "assembly", "beginner"],
    difficulty: "Beginner",
    duration: "20 minutes",
    added: "2026-12-04",
    featured: true,
    content: `
      This guide walks you through the simulator one step at a time. You'll run a ready-made program,
      watch the registers change, check the answer in memory, then write and fix your own program.
      Keep the simulator open in another tab and follow along.

      > **Open it:** [8085 Simulator](simulator/8085/index.html), or **Tools → 8085 Simulator** in the menu.

      ## Step 1 — Get to know the screen

      | Part | What it's for |
      |---|---|
      | **Toolbar** | Assemble, Run, Step, Stop, Reset, speed, and the "Numbers without H are hex" option |
      | **Status line** | Ready / Running / Paused / Halted, the program counter (PC), instructions run and T-states |
      | **Program** | The editor where you type assembly. Line numbers turn red when a line has a mistake |
      | **Listing** | Your program as machine code: address, bytes and source line. Click a line to set a breakpoint |
      | **Registers & flags** | A, F, B, C, D, E, H, L, SP, PC and the flags S, Z, AC, P, CY. Click any of them to change it |
      | **Memory** | 256 bytes at a time. The PC, HL and SP locations are marked, and bytes just written are highlighted |
      | **Stack** and **I/O ports** | The top of the stack, LEDs for values sent with OUT, and values for IN to read |

      ## Step 2 — Load an example

      1. Open the **Load an example…** menu at the top right.
      2. Choose **Add two 8-bit numbers**.

      The program appears in the editor and is assembled straight away. Under the editor you'll see:

      > Assembled 19 bytes (2000H–2051H). Execution starts at 2000H.

      The program adds the two numbers stored at **2050H** and **2051H** (F0H and 25H). It puts the sum at **2052H** and the carry at **2053H**.

      ## Step 3 — Read the listing

      Look at the **Listing** panel. Each line shows where an instruction lives in memory and the bytes it became:

      | Address | Bytes | Instruction |
      |---|---|---|
      | 2000 | 21 50 20 | LXI H,2050H |
      | 2003 | 7E | MOV A,M |
      | 2004 | 23 | INX H |
      | 2005 | 86 | ADD M |

      Notice that the address 2050H is stored **low byte first**: \`21 50 20\`. These are the bytes you would type into a trainer kit.

      ## Step 4 — Step through the program

      Press **Step** (or **F10**) once for each instruction and watch the **Registers** panel. Registers that just changed are highlighted, and the next line to run is highlighted in the listing.

      | Press | Instruction | What changes |
      |---|---|---|
      | 1st | \`LXI H,2050H\` | H = **20**, L = **50**: HL now points at the first number |
      | 2nd | \`MOV A,M\` | A = **F0**: the byte at 2050H was copied into A |
      | 3rd | \`INX H\` | L = **51**: HL points at the second number |
      | 4th | \`ADD M\` | A = **15** and **CY = 1**: F0H + 25H = 115H, which doesn't fit in 8 bits |

      The **Next:** box under the flags always shows the instruction that will run next.

      ## Step 5 — Run to the end

      Press **Run** (or **Ctrl + Enter**). The program finishes at the \`HLT\` instruction and the status line shows:

      > **Halted** · HLT at 2010H · Instructions 12 · T-states 79

      T-states are clock cycles. At a typical 3 MHz clock, 79 T-states take about 26 µs.

      ## Step 6 — Check the answer in memory

      1. In the **Memory** panel, type **2050** in the address box and press **Go**.
      2. Read the first four bytes of the top row:

      | Address | Value | Meaning |
      |---|---|---|
      | 2050 | F0 | first number |
      | 2051 | 25 | second number |
      | 2052 | **15** | sum |
      | 2053 | **01** | carry |

      The highlighted cells are the ones the program just wrote.

      ## Step 7 — Try your own numbers

      **Option A: edit memory directly** (like on a trainer kit)

      1. Click the cell for **2050** and type **35**, then click **2051** and type **4A**.
      2. Press **Run**. Running again starts from the beginning and **keeps your memory changes**.
      3. 2052 now shows **7F** and 2053 shows **00**: 35H + 4AH = 7FH, with no carry.

      **Option B: change the data in the program**

      1. In the editor, change the last line to \`DB 35H, 4AH\`.
      2. Press **Run**. The simulator notices the change and assembles the program again first.

      > **Reset** puts the program's own \`DB\` data back into memory and clears the registers.

      ## Step 8 — Use a breakpoint

      1. In the **Listing**, click the line \`SKIP:   INX H\`. A red dot appears.
      2. Press **Run**. The program stops just before that line, and the status says **Breakpoint at 200CH**.
      3. Look at the registers, then press **Run** again to carry on, or **Step** to go one instruction at a time.
      4. Click the line again to remove the breakpoint.

      ## Step 9 — Write your own program

      Delete everything in the editor and type this program. It subtracts the number at 2051H from the number at 2050H:

      \`\`\`asm
              ORG 2000H
              LDA 2050H     ; A = first number
              MOV B,A
              LDA 2051H     ; A = second number
              MOV C,A
              MOV A,B
              SUB C         ; A = first - second
              STA 2052H     ; store the answer
              HLT

              ORG 2050H
              DB 9AH, 3CH   ; 9AH - 3CH = 5EH
      \`\`\`

      Press **Assemble** (or **Ctrl + S**), then **Run**. Memory location **2052** should show **5E**.

      A few rules to remember:

      - Put a label at the start of a line, followed by a colon: \`LOOP:\`
      - Write a comment after a semicolon: \`; like this\`
      - \`ORG\` sets the address where the next code or data goes. \`DB\` puts bytes in memory.
      - Your program is saved in your browser, so it's still there next time you open the simulator.

      ## Step 10 — Fix mistakes

      If something is wrong, the line number turns red and a message under the editor explains the problem. Click a message to jump to that line. Try changing \`SUB C\` to \`SUB X\` and pressing **Assemble**.

      | Mistake | Message | Fix |
      |---|---|---|
      | \`MVI A,FFH\` | Unknown label "FFH". If you meant a hex number, start it with 0 | \`MVI A,0FFH\` |
      | \`MOV A\` | MOV needs two registers (e.g. MOV A,B) | \`MOV A,B\` |
      | \`JMP LOPP\` | Unknown label "LOPP" | check the spelling of the label |
      | \`MVI A,300\` | 300 does not fit in 8 bits | use a value from 0 to FFH |
      | \`LDA 2050\` | warning: read as decimal (= 0802H) | \`LDA 2050H\`, or tick **Numbers without H are hex** |

      ## Step 11 — Use the I/O ports

      **Output (OUT):**

      1. Load the example **Count on an output port**.
      2. Set **Speed** to **Slow (watch it run)** and press **Run**.
      3. Watch the LEDs in the **I/O ports** panel count from 0 to 9 in binary on port 01H.

      **Input (IN):**

      1. In the I/O ports panel, type **05** as the IN port and **3C** as the value, then press **Set**.
      2. A program line \`IN 05H\` will now load 3CH into A.

      ## Step 12 — Handy tips

      - **Stack:** the stack pointer starts at FFFFH. Set it with \`LXI SP,27FFH\` before you use \`CALL\` or \`PUSH\`. The example *Subroutine and stack* shows how.
      - **Stuck in a loop?** Press **Stop** (or **Esc**). The simulator also pauses by itself after 5 million instructions.
      - **Change anything:** click a register, a flag or a memory cell to set a value, then keep stepping.
      - **Speed:** *Full speed* shows the result straight away, *Fast* lets you see things move, and *Slow* runs about three instructions a second.
      - **Keyboard:** **Ctrl + Enter** run · **F10** step · **Ctrl + S** assemble · **Esc** stop.

      Next, open the [8085 instruction set cheat sheet](#/i/8085-instruction-set) and try changing the examples.
    `,
  },

  // ───────────── VIDEOS ─────────────
  // (none yet)

  // ───────────── PROJECTS ─────────────
  // (none yet)

  // ───────────── OTHER MATERIALS ─────────────
  // (none yet)
]);
