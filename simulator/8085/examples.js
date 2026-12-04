/* Example programs for the 8085 simulator.
 * Each one puts its own test data in memory with DB, so it runs straight away.
 * `check` lists the memory results the automated tests expect.
 */
(function (root) {
  "use strict";

  const EXAMPLES = [
    {
      id: "add8",
      name: "Add two 8-bit numbers",
      check: { 0x2052: 0x15, 0x2053: 0x01 },
      code: `; Add two 8-bit numbers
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
`,
    },
    {
      id: "add16",
      name: "Add two 16-bit numbers",
      check: { 0x2054: 0x68, 0x2055: 0x24, 0x2056: 0x01 },
      code: `; Add two 16-bit numbers with DAD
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
`,
    },
    {
      id: "multiply",
      name: "Multiply two 8-bit numbers",
      check: { 0x2052: 0x32, 0x2053: 0x00 },
      code: `; Multiply two 8-bit numbers by repeated addition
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
`,
    },
    {
      id: "largest",
      name: "Largest number in an array",
      check: { 0x2060: 0xa5 },
      code: `; Find the largest number in an array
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
`,
    },
    {
      id: "block",
      name: "Block transfer",
      check: { 0x2070: 0x11, 0x2071: 0x22, 0x2072: 0x33, 0x2073: 0x44, 0x2074: 0x55 },
      code: `; Copy a block of 5 bytes from 2050H to 2070H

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
`,
    },
    {
      id: "bcd",
      name: "BCD addition (DAA)",
      check: { 0x2052: 0x25, 0x2053: 0x01 },
      code: `; Add two BCD numbers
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
`,
    },
    {
      id: "ones",
      name: "Count the 1 bits in a byte",
      check: { 0x2051: 0x05 },
      code: `; Count how many bits are 1 in a byte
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
`,
    },
    {
      id: "sort",
      name: "Sort an array (bubble sort)",
      check: { 0x2051: 0x07, 0x2052: 0x12, 0x2053: 0x33, 0x2054: 0x45, 0x2055: 0xf0 },
      code: `; Sort numbers in ascending order (bubble sort)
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
`,
    },
    {
      id: "square",
      name: "Subroutine and stack (square)",
      check: { 0x2051: 0x90 },
      code: `; Square a number using a subroutine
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
`,
    },
    {
      id: "ports",
      name: "Count on an output port",
      check: {},
      ports: { 0x01: 0x09 },
      code: `; Send 0 to 9 to output port 01H
; Watch the LEDs in the I/O panel (use the Slow speed)

        ORG 2000H
        MVI A,00H
LOOP:   OUT 01H       ; show A on port 01H
        INR A
        CPI 0AH       ; stop after 9
        JNZ LOOP
        HLT
`,
    },
  ];

  if (typeof module !== "undefined" && module.exports) module.exports = { EXAMPLES };
  root.Sim8085 = Object.assign(root.Sim8085 || {}, { EXAMPLES });
})(typeof window !== "undefined" ? window : globalThis);
