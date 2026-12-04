/* =====================================================================
 *  8085 two-pass assembler
 *  Syntax:
 *    LABEL:  MNEMONIC operand1, operand2   ; comment
 *    NAME    EQU  value
 *  Directives: ORG, DB, DW, DS, EQU, END
 *  Numbers: 2050H / 0x2050 (hex), 1010B (binary), 17Q / 17O (octal),
 *           42 / 42D (decimal), 'A' (character), $ (current address)
 *  Expressions: + - * / and parentheses, e.g.  TABLE+2,  (COUNT*2)-1
 *  Option plainHex: numbers with no suffix are read as hex (like trainer kits).
 * ===================================================================== */
(function (root) {
  "use strict";

  const S = root.Sim8085 || (typeof require === "function" ? require("./cpu.js") : null);
  const { OPS, hex2, hex4 } = S;

  // Build the reverse table: "MNEMONIC|FIXED,OPERANDS" -> { op, imm }
  const ASM = {};        // key -> { op, imm: 0 | 8 | 16 }
  const FIXED = {};      // mnemonic -> number of register operands
  const IMM = {};        // mnemonic -> immediate size (0, 8, 16)
  const SIZE = {};       // mnemonic -> instruction size
  OPS.forEach((info, op) => {
    if (!info) return;
    const [mn, rest = ""] = info.text.split(" ");
    const parts = rest ? rest.split(",") : [];
    const imm = parts.includes("d8") ? 8 : parts.includes("d16") || parts.includes("a16") ? 16 : 0;
    const fixed = parts.filter((p) => !/^(d8|d16|a16)$/.test(p));
    if (mn === "RST") { SIZE.RST = 1; FIXED.RST = 0; IMM.RST = 0; return; }
    ASM[`${mn}|${fixed.join(",")}`] = { op, imm };
    FIXED[mn] = fixed.length;
    IMM[mn] = imm;
    SIZE[mn] = info.size;
  });
  const DIRECTIVES = ["ORG", "DB", "DW", "DS", "EQU", "END"];

  /* ---------------- helpers ---------------- */
  function stripComment(line) {
    let q = null;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === q) q = null; }
      else if (c === "'" || c === '"') q = c;
      else if (c === ";") return line.slice(0, i);
    }
    return line;
  }

  function splitOperands(s) {
    const out = [];
    let cur = "", q = null, depth = 0;
    for (const c of s) {
      if (q) { cur += c; if (c === q) q = null; continue; }
      if (c === "'" || c === '"') { q = c; cur += c; continue; }
      if (c === "(") depth++;
      if (c === ")") depth--;
      if (c === "," && depth === 0) { out.push(cur.trim()); cur = ""; continue; }
      cur += c;
    }
    if (cur.trim() || out.length) out.push(cur.trim());
    return out;
  }

  function parseNumber(tok, plainHex) {
    let m;
    if ((m = /^0x([0-9a-f]+)$/i.exec(tok))) return parseInt(m[1], 16);
    if ((m = /^([0-9][0-9a-f]*)h$/i.exec(tok))) return parseInt(m[1], 16);
    if (plainHex) {
      if (/^[0-9][0-9a-f]*$/i.test(tok)) return parseInt(tok, 16);
    } else {
      if ((m = /^([01]+)b$/i.exec(tok))) return parseInt(m[1], 2);
      if ((m = /^([0-7]+)[oq]$/i.exec(tok))) return parseInt(m[1], 8);
      if ((m = /^([0-9]+)d?$/i.exec(tok))) return parseInt(m[1], 10);
    }
    throw new Error(
      /^[0-9]/.test(tok)
        ? `"${tok}" is not a valid number. Hex numbers need an H at the end (e.g. 2050H).`
        : `"${tok}" is not a valid number.`
    );
  }

  /** Evaluate an expression. Throws Error with a readable message. */
  function evaluate(expr, symbols, pc, opts) {
    const src = expr.trim();
    if (!src) throw new Error("Missing value.");
    let i = 0;
    const peek = () => { while (src[i] === " " || src[i] === "\t") i++; return src[i]; };

    function factor() {
      const c = peek();
      if (c === "-") { i++; return -factor(); }
      if (c === "+") { i++; return factor(); }
      if (c === "(") {
        i++;
        const v = sum();
        if (peek() !== ")") throw new Error(`Missing ")" in "${src}".`);
        i++;
        return v;
      }
      if (c === "'" || c === '"') {
        const end = src.indexOf(c, i + 1);
        if (end < 0) throw new Error(`Missing closing quote in ${src}.`);
        const s = src.slice(i + 1, end);
        i = end + 1;
        if (s.length === 1) return s.charCodeAt(0);
        if (s.length === 2) return (s.charCodeAt(0) << 8) | s.charCodeAt(1);
        throw new Error(`'${s}' is too long. Use DB for text.`);
      }
      if (c === "$") { i++; return pc; }
      const m = /^(0x[0-9a-f]+|[0-9][0-9a-z]*|[a-z_.?@][\w.?@]*)/i.exec(src.slice(i));
      if (!m) throw new Error(`Unexpected "${src.slice(i)}" in "${src}".`);
      i += m[0].length;
      const tok = m[0];
      if (/^[0-9]/.test(tok)) {
        const v = parseNumber(tok, opts.plainHex);
        if (!opts.plainHex && /^[0-9]{4,}$/.test(tok) && opts.onWarn) {
          opts.onWarn(`${tok} is read as decimal (= ${hex4(v & 0xffff)}H). Write ${tok}H if you meant hex.`);
        }
        return v;
      }
      const name = tok.toUpperCase();
      if (name in symbols) return symbols[name];
      if (opts.allowUndefined) { opts.undefinedUsed = true; return 0; }
      if (/^[A-F][0-9A-F]*H$/.test(name)) {
        throw new Error(`Unknown label "${tok}". If you meant a hex number, start it with 0 (0${tok}).`);
      }
      throw new Error(`Unknown label "${tok}".`);
    }
    function term() {
      let v = factor();
      for (;;) {
        const c = peek();
        if (c === "*") { i++; v *= factor(); }
        else if (c === "/") { i++; const d = factor(); if (!d) throw new Error("Division by zero."); v = Math.trunc(v / d); }
        else return v;
      }
    }
    function sum() {
      let v = term();
      for (;;) {
        const c = peek();
        if (c === "+") { i++; v += term(); }
        else if (c === "-") { i++; v -= term(); }
        else return v;
      }
    }
    const v = sum();
    if (peek() !== undefined) throw new Error(`Unexpected "${src.slice(i)}" in "${src}".`);
    return v;
  }

  const LABEL_RE = /^([A-Za-z_.?@][\w.?@]*)\s*:/;
  const EQU_RE = /^([A-Za-z_.?@][\w.?@]*)\s+EQU\s+(.+)$/i;

  /** Split a source line into { label, mn, operands } */
  function parseLine(raw) {
    let s = stripComment(raw).trim();
    let label = null;
    let m = LABEL_RE.exec(s);
    if (m) { label = m[1].toUpperCase(); s = s.slice(m[0].length).trim(); }
    if (!label && (m = EQU_RE.exec(s))) return { label: m[1].toUpperCase(), mn: "EQU", operands: [m[2].trim()] };
    if (!s) return { label, mn: null, operands: [] };
    m = /^(\S+)\s*(.*)$/.exec(s);
    const mn = m[1].toUpperCase();
    return { label, mn, operands: m[2] ? splitOperands(m[2]) : [] };
  }

  function dbBytes(operands, symbols, pc, opts) {
    const out = [];
    for (const o of operands) {
      const str = /^(['"])(.*)\1$/.exec(o);
      if (str && str[2].length !== 1) { for (const ch of str[2]) out.push(ch.charCodeAt(0) & 0xff); continue; }
      const v = evaluate(o, symbols, pc + out.length, opts);
      if (v < -128 || v > 255) throw new Error(`DB value ${o} does not fit in a byte (0–FFH).`);
      out.push(v & 0xff);
    }
    return out;
  }

  /**
   * Assemble source code.
   * Returns { ok, errors:[{line,msg}], listing:[{line,addr,bytes,src}], image: Map(addr->byte),
   *           symbols, start, lineOfAddr: Map(addr->line) }
   */
  function assemble(source, options) {
    const opts = Object.assign({ plainHex: false }, options || {});
    const lines = String(source).replace(/\r\n?/g, "\n").split("\n");
    const symbols = {};
    const errors = [];
    const parsed = lines.map((raw, n) => {
      try { return Object.assign(parseLine(raw), { raw, n: n + 1 }); }
      catch (e) { errors.push({ line: n + 1, msg: e.message }); return { raw, n: n + 1, mn: null, operands: [] }; }
    });

    const err = (p, msg) => errors.push({ line: p.n, msg });
    const warnings = [];

    /* ---- Pass 1: addresses and symbols ---- */
    let pc = 0;
    for (const p of parsed) {
      p.addr = pc;
      if (p.mn === "EQU") {
        if (!p.label) { err(p, "EQU needs a name, e.g. COUNT EQU 10."); continue; }
        try { symbols[p.label] = evaluate(p.operands[0] || "", symbols, pc, opts); }
        catch (e) { err(p, `EQU: ${e.message} (EQU values must use names defined above them).`); }
        continue;
      }
      if (p.label) {
        if (p.label in symbols) err(p, `Label "${p.label}" is defined twice.`);
        else if (/^(A|B|C|D|E|H|L|M|SP|PSW)$/.test(p.label)) err(p, `"${p.label}" is a register name and can't be a label.`);
        symbols[p.label] = pc;
      }
      if (!p.mn) continue;
      p.size = 0;
      try {
        switch (p.mn) {
          case "ORG": pc = evaluate(p.operands[0] || "", symbols, pc, opts) & 0xffff; p.addr = pc; break;
          case "END": break;
          case "DS":
            p.size = evaluate(p.operands[0] || "", symbols, pc, opts);
            if (p.size < 0 || p.size > 0xffff) throw new Error("DS size must be 0–FFFFH.");
            break;
          case "DW": p.size = 2 * p.operands.length; break;
          case "DB": {
            const o = Object.assign({}, opts, { allowUndefined: true });
            p.size = dbBytes(p.operands, symbols, pc, o).length;
            break;
          }
          default:
            if (p.mn in SIZE) p.size = SIZE[p.mn];
            else err(p, `Unknown instruction "${p.mn}".`);
        }
      } catch (e) { err(p, e.message); }
      if (p.mn !== "ORG") pc = (pc + (p.size || 0)) & 0xffff;
      if (p.mn === "END") break;
    }

    /* ---- Pass 2: encode ---- */
    const image = new Map();
    const listing = [];
    const lineOfAddr = new Map();
    let start = null;
    let ended = false;
    for (const p of parsed) {
      const row = { line: p.n, addr: null, bytes: [], src: p.raw };
      listing.push(row);
      if (ended) continue;
      if (p.mn === "END") { ended = true; continue; }
      if (p.mn === "EQU") continue;
      if (p.mn === "ORG" || (!p.mn && p.label)) { row.addr = p.addr; continue; }
      if (!p.mn) continue;
      row.addr = p.addr;
      if (errors.some((e) => e.line === p.n)) continue;
      opts.onWarn = (msg) => { if (!warnings.some((w) => w.line === p.n && w.msg === msg)) warnings.push({ line: p.n, msg }); };
      try {
        let bytes = [];
        if (p.mn === "DB") bytes = dbBytes(p.operands, symbols, p.addr, opts);
        else if (p.mn === "DW") {
          for (const o of p.operands) {
            const v = evaluate(o, symbols, p.addr, opts);
            if (v < -32768 || v > 0xffff) throw new Error(`DW value ${o} does not fit in 16 bits.`);
            bytes.push(v & 0xff, (v >> 8) & 0xff);
          }
        } else if (p.mn === "DS") {
          row.reserved = p.size;
        } else {
          bytes = encode(p, symbols, opts);
          lineOfAddr.set(p.addr, p.n);
          if (start === null) start = p.addr;
        }
        bytes.forEach((b, k) => {
          const a = (p.addr + k) & 0xffff;
          if (image.has(a)) throw new Error(`Overlaps code or data already placed at ${hex4(a)}H.`);
          image.set(a, b);
        });
        row.bytes = bytes;
      } catch (e) { err(p, e.message); }
    }

    errors.sort((a, b) => a.line - b.line);
    delete opts.onWarn;
    return {
      ok: errors.length === 0,
      errors, warnings, listing, image, symbols, lineOfAddr,
      start: start === null ? (image.size ? Math.min(...image.keys()) : 0) : start,
    };
  }

  function encode(p, symbols, opts) {
    const mn = p.mn, ops = p.operands;
    const val = (expr, bits) => {
      const v = evaluate(expr, symbols, p.addr, opts);
      const max = bits === 8 ? 0xff : 0xffff, min = bits === 8 ? -128 : -32768;
      if (v < min || v > max) throw new Error(`${String(v) === expr.trim() ? expr : `${expr} = ${v}`} does not fit in ${bits} bits (max ${bits === 8 ? "FFH" : "FFFFH"}).`);
      return v & max;
    };

    if (mn === "RST") {
      if (ops.length !== 1) throw new Error("RST needs a number 0–7, e.g. RST 1.");
      const n = val(ops[0], 8);
      if (n > 7) throw new Error("RST number must be 0–7.");
      return [0xc7 | (n << 3)];
    }

    const nFixed = FIXED[mn], imm = IMM[mn];
    const expected = nFixed + (imm ? 1 : 0);
    if (ops.length !== expected || ops.some((o) => o === "")) {
      throw new Error(`${mn} needs ${describe(mn)}.`);
    }
    const fixed = ops.slice(0, nFixed).map((o) => o.toUpperCase());
    const entry = ASM[`${mn}|${fixed.join(",")}`];
    if (!entry) {
      if (mn === "MOV" && fixed[0] === "M" && fixed[1] === "M") throw new Error("MOV M,M does not exist (that opcode is HLT).");
      throw new Error(`"${mn} ${ops.slice(0, nFixed).join(",")}" is not valid. ${mn} needs ${describe(mn)}.`);
    }
    const out = [entry.op];
    if (imm === 8) out.push(val(ops[nFixed], 8));
    if (imm === 16) { const v = val(ops[nFixed], 16); out.push(v & 0xff, v >> 8); }
    return out;
  }

  // Human description of the operands an instruction expects, e.g. "a register and a byte (MVI A,05H)".
  function describe(mn) {
    const examples = Object.keys(ASM).filter((k) => k.startsWith(mn + "|"));
    const key = examples.find((k) => /\|A(,|$)/.test(k)) || examples.find((k) => /\|H(,|$)/.test(k)) || examples[0];
    const sample = OPS[ASM[key].op].text.replace("d16", "2050H").replace("a16", "2050H").replace("d8", "05H");
    const nFixed = FIXED[mn], imm = IMM[mn];
    const parts = [];
    if (nFixed === 2) parts.push("two registers");
    else if (nFixed === 1) parts.push(/LXI|INX|DCX|DAD|PUSH|POP|LDAX|STAX/.test(mn) ? "a register pair" : "a register");
    if (imm === 8) parts.push("an 8-bit value");
    if (imm === 16) parts.push(/^(J|C)|CALL|LDA|STA|LHLD|SHLD/.test(mn) && mn !== "LXI" ? "an address" : "a 16-bit value");
    const what = parts.length ? parts.join(" and ") : "no operands";
    return `${what} (e.g. ${sample})`;
  }

  const api = { assemble, evaluate, DIRECTIVES, SIZE };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.Sim8085 = Object.assign(root.Sim8085 || {}, api);
})(typeof window !== "undefined" ? window : globalThis);
