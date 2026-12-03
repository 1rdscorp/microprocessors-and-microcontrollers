; add8.asm - Add two 8-bit numbers (Intel 8085)
; Input : 2050H = first number, 2051H = second number
; Output: 2052H = sum, 2053H = carry (00H or 01H)
;
; Address  Hex        Instruction

        ORG 2000H
        LXI H,2050H   ; 2000  21 50 20
        MOV A,M       ; 2003  7E
        INX H         ; 2004  23
        ADD M         ; 2005  86
        MVI C,00H     ; 2006  0E 00
        JNC SKIP      ; 2008  D2 0C 20
        INR C         ; 200B  0C
SKIP:   INX H         ; 200C  23
        MOV M,A       ; 200D  77
        INX H         ; 200E  23
        MOV M,C       ; 200F  71
        HLT           ; 2010  76
