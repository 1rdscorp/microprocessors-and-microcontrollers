/* =====================================================================
 *  8085 simulator — user interface
 *  Connects the editor, assembler (assembler.js), CPU (cpu.js) and the
 *  register / memory / listing / stack / I/O panels.
 * ===================================================================== */
(() => {
  "use strict";

  const { CPU, assemble, disassemble, hex2, hex4, EXAMPLES } = window.Sim8085;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
  };

  const CODE_KEY = "sim8085-code";
  const MINE_KEY = "sim8085-mine";
  const RUN_LIMIT = 5000000; // pause after this many instructions in one run
  const CLOCK_HZ = 3e6;      // typical 8085 clock for the time estimate

  const cpu = new CPU();
  const st = {
    program: null,          // last successful assembly
    dirty: true,            // editor changed since last assemble
    running: false,
    runStart: 0,
    skipBreak: false,
    breakpoints: new Set(),
    written: new Set(),     // memory written since the last run/step started
    outLog: [],             // [{port, value}] most recent first
    lastPort: null,
    memBase: 0x2000,
    state: "ready",         // ready | running | paused | halted | error
    message: "",
    prev: {},               // register values before the last step (to highlight changes)
    exampleId: "",
  };

  cpu.onWrite = (a) => st.written.add(a);
  cpu.onOut = (port, value) => {
    st.lastPort = port;
    st.outLog.unshift({ port, value });
    if (st.outLog.length > 200) st.outLog.length = 200;
  };

  const els = {
    code: $("code"), gutter: $("gutter"), msgs: $("msgs"), listing: $("listing"),
    regs: $("regs"), flags: $("flags"), info: $("cpu-info"), mem: $("mem"),
    stack: $("stack"), io: $("io"), inputs: $("inputs"), status: $("status"),
    run: $("btn-run"), step: $("btn-step"), stop: $("btn-stop"), reset: $("btn-reset"),
    assemble: $("btn-assemble"), speed: $("speed"), plainhex: $("plainhex"), examples: $("examples"),
  };

  /* ------------------------------------------------------------------ */
  /*  Editor                                                              */
  /* ------------------------------------------------------------------ */
  function renderGutter() {
    const n = els.code.value.split("\n").length;
    const errLines = new Set((st.lastErrors || []).map((e) => e.line));
    const warnLines = new Set((st.lastWarnings || []).map((e) => e.line));
    const pcLine = st.program && !st.dirty ? st.program.lineOfAddr.get(cpu.PC) : null;
    let html = "";
    for (let i = 1; i <= n; i++) {
      const cls = errLines.has(i) ? "err" : i === pcLine ? "pc" : warnLines.has(i) ? "warn" : "";
      html += `<div${cls ? ` class="${cls}"` : ""}>${i}</div>`;
    }
    els.gutter.innerHTML = html;
    els.gutter.scrollTop = els.code.scrollTop;
  }

  function jumpToLine(line) {
    const lines = els.code.value.split("\n");
    let pos = 0;
    for (let i = 0; i < line - 1 && i < lines.length; i++) pos += lines[i].length + 1;
    els.code.focus();
    els.code.setSelectionRange(pos, pos + (lines[line - 1] || "").length);
    const lh = parseFloat(getComputedStyle(els.code).lineHeight) || 20;
    els.code.scrollTop = Math.max(0, (line - 4) * lh);
    els.gutter.scrollTop = els.code.scrollTop;
  }

  els.code.addEventListener("input", () => {
    st.dirty = true;
    store.set(CODE_KEY, els.code.value);
    renderGutter();
  });
  els.code.addEventListener("scroll", () => { els.gutter.scrollTop = els.code.scrollTop; });
  els.code.addEventListener("keydown", (e) => {
    if (e.key === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      const { selectionStart: a, selectionEnd: b, value } = els.code;
      els.code.value = value.slice(0, a) + "\t" + value.slice(b);
      els.code.setSelectionRange(a + 1, a + 1);
      els.code.dispatchEvent(new Event("input"));
    }
  });
  els.msgs.addEventListener("click", (e) => {
    const m = e.target.closest("[data-line]");
    if (m) jumpToLine(+m.dataset.line);
  });

  /* ------------------------------------------------------------------ */
  /*  Assemble / load                                                      */
  /* ------------------------------------------------------------------ */
  function loadImage() {
    for (const [a, b] of st.program.image) cpu.mem[a] = b;
  }

  // Reset the registers. `reload` also reloads the program and its DB data into memory.
  function resetCpu(reload = true) {
    cpu.reset(st.program ? st.program.start : 0);
    if (reload && st.program) loadImage();
    st.written.clear();
    st.prev = {};
    st.state = "ready";
    st.message = "";
  }

  function doAssemble(quiet) {
    stop();
    const r = assemble(els.code.value, { plainHex: els.plainhex.checked });
    st.lastErrors = r.errors;
    st.lastWarnings = r.warnings;
    const msgs = [];
    r.errors.forEach((e) => msgs.push(`<div class="msg err" data-line="${e.line}"><b>Line ${e.line}:</b> ${esc(e.msg)}</div>`));
    r.warnings.forEach((w) => msgs.push(`<div class="msg warn" data-line="${w.line}"><b>Line ${w.line}:</b> ${esc(w.msg)}</div>`));
    if (r.ok) {
      st.program = r;
      st.dirty = false;
      resetCpu();
      const addrs = [...r.image.keys()];
      const range = addrs.length ? `${hex4(Math.min(...addrs))}H–${hex4(Math.max(...addrs))}H` : "nothing";
      msgs.unshift(`<div class="msg ok">Assembled ${r.image.size} byte${r.image.size === 1 ? "" : "s"} (${range}). Execution starts at <b>${hex4(r.start)}H</b>.</div>`);
      // keep breakpoints that still point at an instruction
      for (const bp of [...st.breakpoints]) if (!r.lineOfAddr.has(bp)) st.breakpoints.delete(bp);
      showMem(r.start);
    } else {
      st.state = "error";
      st.message = `${r.errors.length} error${r.errors.length === 1 ? "" : "s"} in the program`;
      if (!quiet) jumpToLine(r.errors[0].line);
    }
    els.msgs.innerHTML = msgs.join("");
    renderListing();
    render();
    return r.ok;
  }

  // Assemble first if the program changed. Returns false if there are errors.
  function ensureAssembled() {
    if (st.dirty || !st.program) return doAssemble();
    return true;
  }

  /* ------------------------------------------------------------------ */
  /*  Run control                                                          */
  /* ------------------------------------------------------------------ */
  function snapshot() {
    st.prev = { A: cpu.A, F: cpu.F, B: cpu.B, C: cpu.C, D: cpu.D, E: cpu.E, H: cpu.H, L: cpu.L, SP: cpu.SP, PC: cpu.PC };
  }

  function afterHalt() {
    if (cpu.error) { st.state = "error"; st.message = cpu.error; }
    else { st.state = "halted"; st.message = `HLT at ${hex4((cpu.PC - 1) & 0xffff)}H`; }
  }

  function run() {
    if (st.running) return;
    if (!ensureAssembled()) return;
    if (cpu.halted) resetCpu(false); // start again; memory (and your edits) are kept
    st.written.clear();
    snapshot();
    st.running = true;
    st.runStart = cpu.count;
    st.skipBreak = true;
    st.state = "running";
    st.message = "";
    loop();
  }

  function loop() {
    if (!st.running) return;
    const speed = els.speed.value;
    const deadline = performance.now() + 14;
    let budget = speed === "max" ? Infinity : speed === "fast" ? 25 : 1;
    while (budget-- > 0) {
      if (!st.skipBreak && st.breakpoints.has(cpu.PC)) {
        st.running = false; st.state = "paused"; st.message = `Breakpoint at ${hex4(cpu.PC)}H`;
        break;
      }
      st.skipBreak = false;
      cpu.step();
      if (cpu.halted) { st.running = false; afterHalt(); break; }
      if (cpu.count - st.runStart >= RUN_LIMIT) {
        st.running = false; st.state = "paused";
        st.message = `Paused after ${(RUN_LIMIT / 1e6).toFixed(0)} million instructions. Is the program stuck in a loop? Press Run to continue.`;
        break;
      }
      if (speed === "max" && (cpu.count & 1023) === 0 && performance.now() > deadline) break;
    }
    render();
    if (st.running) {
      if (speed === "slow") setTimeout(loop, 300);
      else requestAnimationFrame(loop);
    }
  }

  function step() {
    if (st.running) return;
    if (!ensureAssembled()) return;
    if (cpu.halted) resetCpu(false);
    st.written.clear();
    snapshot();
    cpu.step();
    if (cpu.halted) afterHalt();
    else { st.state = "paused"; st.message = ""; }
    render();
    scrollListingToPc();
  }

  function stop() {
    if (!st.running) return;
    st.running = false;
    st.state = "paused";
    st.message = `Stopped at ${hex4(cpu.PC)}H`;
    render();
  }

  function reset() {
    stop();
    if (st.dirty) { doAssemble(); return; }
    resetCpu();
    st.outLog = [];
    st.lastPort = null;
    render();
  }

  els.assemble.addEventListener("click", () => doAssemble());
  els.run.addEventListener("click", run);
  els.step.addEventListener("click", step);
  els.stop.addEventListener("click", stop);
  els.reset.addEventListener("click", reset);
  els.plainhex.addEventListener("change", () => { st.dirty = true; store.set("sim8085-plainhex", els.plainhex.checked ? "1" : "0"); });

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); }
    else if ((e.ctrlKey || e.metaKey) && (e.key === "s" || e.key === "S")) { e.preventDefault(); doAssemble(); }
    else if (e.key === "F10") { e.preventDefault(); step(); }
    else if (e.key === "Escape" && st.running) stop();
  });

  /* ------------------------------------------------------------------ */
  /*  Rendering                                                            */
  /* ------------------------------------------------------------------ */
  const REGS8 = ["A", "F", "B", "C", "D", "E", "H", "L"];

  function buildRegs() {
    let html = "";
    for (const r of REGS8) {
      html += `<label for="r-${r}">${r}</label><input id="r-${r}" data-reg="${r}" maxlength="2" inputmode="text" aria-label="Register ${r} (hex)">`;
    }
    html += `<label for="r-SP">SP</label><input id="r-SP" class="wide" data-reg="SP" maxlength="4" aria-label="Stack pointer (hex)">`;
    html += `<label for="r-PC">PC</label><input id="r-PC" class="wide" data-reg="PC" maxlength="4" aria-label="Program counter (hex)">`;
    els.regs.innerHTML = html;
    els.flags.innerHTML = ["S", "Z", "AC", "P", "CY"].map((f) =>
      `<button type="button" class="flag" data-flag="${f}" title="${{ S: "Sign", Z: "Zero", AC: "Auxiliary carry", P: "Parity (even)", CY: "Carry" }[f]} flag — click to toggle"><b>${f}</b><span>0</span></button>`).join("");
  }

  function parseHex(v, max) {
    const s = String(v).trim().replace(/h$/i, "");
    if (!/^[0-9a-f]+$/i.test(s)) return null;
    const n = parseInt(s, 16);
    return n <= max ? n : null;
  }

  els.regs.addEventListener("change", (e) => {
    const r = e.target.dataset.reg;
    if (!r) return;
    const wide = r === "SP" || r === "PC";
    const v = parseHex(e.target.value, wide ? 0xffff : 0xff);
    if (v !== null) {
      cpu[r] = v;
      if (r === "PC") { cpu.halted = false; cpu.error = ""; }
    }
    render();
  });
  els.regs.addEventListener("focusin", (e) => { if (e.target.select) e.target.select(); });
  els.flags.addEventListener("click", (e) => {
    const b = e.target.closest("[data-flag]");
    if (!b || st.running) return;
    cpu.setFlag(b.dataset.flag, !cpu.flag(b.dataset.flag));
    render();
  });

  function renderRegs() {
    const focused = document.activeElement;
    for (const r of REGS8.concat(["SP", "PC"])) {
      const inp = $(`r-${r}`);
      const wide = r === "SP" || r === "PC";
      const val = cpu[r];
      if (inp !== focused) inp.value = wide ? hex4(val) : hex2(val);
      inp.classList.toggle("changed", st.prev[r] !== undefined && st.prev[r] !== val && r !== "PC");
      inp.disabled = st.running;
    }
    for (const b of els.flags.children) {
      const on = cpu.flag(b.dataset.flag);
      b.classList.toggle("on", !!on);
      b.lastChild.textContent = on;
    }
    const next = disassemble(cpu.mem, cpu.PC);
    els.info.innerHTML = `
      <div class="next">${cpu.halted ? "Halted" : "Next"}: ${hex4(cpu.PC)}H &nbsp; ${esc(cpu.halted ? "" : next.text)}</div>
      <div>M = (HL) = <code>${hex4(cpu.HL)}H → ${hex2(cpu.rd(cpu.HL))}H</code> &nbsp;·&nbsp; A = <code>${cpu.A}</code> decimal = <code>${cpu.A.toString(2).padStart(8, "0")}</code></div>
      <div class="muted">Interrupts ${cpu.IE ? "enabled" : "disabled"} · masks 7.5/6.5/5.5 = ${(cpu.masks >> 2) & 1}${(cpu.masks >> 1) & 1}${cpu.masks & 1} · SOD = ${cpu.SOD}</div>`;
  }

  function buildMem() {
    let html = `<thead><tr><th class="ra"></th>${Array.from({ length: 16 }, (_, i) => `<th>${i.toString(16).toUpperCase()}</th>`).join("")}</tr></thead><tbody>`;
    for (let r = 0; r < 16; r++) {
      html += `<tr><th class="ra" data-row="${r}"></th>`;
      for (let c = 0; c < 16; c++) html += `<td><input data-off="${r * 16 + c}" maxlength="2" spellcheck="false"></td>`;
      html += "</tr>";
    }
    els.mem.innerHTML = html + "</tbody>";
    els.memCells = [...els.mem.querySelectorAll("input")];
    els.memRows = [...els.mem.querySelectorAll("th[data-row]")];
  }

  function renderMem() {
    const base = st.memBase;
    const focused = document.activeElement;
    els.memRows.forEach((th, r) => { th.textContent = hex4((base + r * 16) & 0xffff); });
    const hl = cpu.HL, sp = cpu.SP, pc = cpu.PC;
    els.memCells.forEach((inp, i) => {
      const a = (base + i) & 0xffff;
      const v = cpu.mem[a];
      if (inp !== focused) inp.value = hex2(v);
      inp.title = `${hex4(a)}H = ${hex2(v)}H (${v})`;
      inp.className = (a === pc ? "pc " : "") + (a === hl ? "hl " : "") + (a === sp ? "sp " : "") +
        (st.written.has(a) ? "w " : "") + (v === 0 ? "z" : "");
    });
  }

  function showMem(addr) {
    st.memBase = addr & 0xfff0;
    $("mem-addr").value = hex4(st.memBase);
    renderMem();
  }

  els.mem.addEventListener("change", (e) => {
    const off = e.target.dataset.off;
    if (off == null) return;
    const v = parseHex(e.target.value, 0xff);
    if (v !== null) cpu.mem[(st.memBase + +off) & 0xffff] = v;
    renderMem(); renderRegs(); renderStack();
  });
  els.mem.addEventListener("focusin", (e) => { if (e.target.select) e.target.select(); });
  els.mem.addEventListener("keydown", (e) => {
    const off = e.target.dataset.off;
    if (off == null) return;
    const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 16, ArrowUp: -16, Enter: 1 }[e.key];
    if (move === undefined) return;
    const next = els.memCells[+off + move];
    if (next) { e.preventDefault(); e.target.dispatchEvent(new Event("change", { bubbles: true })); next.focus(); }
  });
  $("mem-go").addEventListener("click", () => {
    const v = parseHex($("mem-addr").value, 0xffff);
    if (v !== null) showMem(v);
  });
  $("mem-addr").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); $("mem-go").click(); } });
  $("mem-prev").addEventListener("click", () => showMem((st.memBase - 0x100) & 0xffff));
  $("mem-next").addEventListener("click", () => showMem((st.memBase + 0x100) & 0xffff));
  $("mem-pc").addEventListener("click", () => showMem(cpu.PC));
  $("mem-hl").addEventListener("click", () => showMem(cpu.HL));
  $("mem-sp").addEventListener("click", () => showMem(cpu.SP));
  $("mem-clear").addEventListener("click", () => {
    stop();
    cpu.mem.fill(0);
    if (st.program && !st.dirty) loadImage();
    render();
  });

  function renderStack() {
    const rows = [];
    for (let i = 0; i < 8; i++) {
      const a = (cpu.SP + i * 2) & 0xffff;
      const w = cpu.rd(a) | (cpu.rd(a + 1) << 8);
      rows.push(`<div class="${i === 0 ? "top" : ""}"><span>${hex4(a)}${i === 0 ? " ← SP" : ""}</span>${hex4(w)}H</div>`);
    }
    els.stack.innerHTML = rows.join("") + (cpu.SP === 0xffff ? '<p class="io-note">SP = FFFFH (not set yet).</p>' : "");
  }

  function renderIO() {
    const written = [];
    const seen = new Set();
    for (const o of st.outLog) { if (!seen.has(o.port)) { seen.add(o.port); written.push(o.port); } }
    written.sort((a, b) => a - b);
    if (!written.length) {
      els.io.innerHTML = '<p class="io-note">Values sent with <code>OUT</code> appear here as LEDs.</p>';
    } else {
      els.io.innerHTML = written.map((p) => {
        const v = cpu.ports[p];
        const leds = Array.from({ length: 8 }, (_, i) => `<i class="led${(v >> (7 - i)) & 1 ? " on" : ""}"></i>`).join("");
        return `<div class="io-row${p === st.lastPort ? " last" : ""}"><span>${hex2(p)}H</span><span>${hex2(v)}</span><span class="leds" title="bits 7…0">${leds}</span></div>`;
      }).join("");
    }
    const ins = [];
    for (let p = 0; p < 256; p++) if (st.inputPorts && st.inputPorts.has(p)) ins.push(`${hex2(p)}H = ${hex2(cpu.ports[p])}H`);
    els.inputs.textContent = ins.length ? "IN values: " + ins.join(", ") : "";
  }

  $("in-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const p = parseHex($("in-port").value, 0xff), v = parseHex($("in-val").value || "0", 0xff);
    if (p === null || v === null) return;
    cpu.ports[p] = v;
    st.inputPorts = st.inputPorts || new Set();
    st.inputPorts.add(p);
    renderIO();
  });

  function renderListing() {
    const p = st.program;
    if (st.lastErrors && st.lastErrors.length) {
      els.listing.innerHTML = '<tr><td class="empty">Fix the errors above, then assemble again.</td></tr>';
      return;
    }
    if (!p) {
      els.listing.innerHTML = '<tr><td class="empty">Assemble the program to see its machine code here.</td></tr>';
      return;
    }
    els.listing.innerHTML = p.listing.map((row) => {
      const isCode = p.lineOfAddr.get(row.addr) === row.line;
      const bytes = row.bytes.length > 4 ? row.bytes.slice(0, 4).map(hex2).join(" ") + " …" : row.bytes.map(hex2).join(" ");
      return `<tr data-line="${row.line}"${isCode ? ` class="code" data-addr="${row.addr}" title="Click to toggle a breakpoint"` : ""}>` +
        `<td class="bpc"></td><td class="ad">${row.addr == null ? "" : hex4(row.addr)}</td><td class="by">${bytes}</td><td>${esc(row.src)}</td></tr>`;
    }).join("");
    els.listRows = new Map([...els.listing.querySelectorAll("tr.code")].map((tr) => [+tr.dataset.addr, tr]));
    markListing();
  }

  function markListing() {
    if (!els.listRows) return;
    els.listRows.forEach((tr, addr) => {
      tr.classList.toggle("bp", st.breakpoints.has(addr));
      tr.classList.toggle("cur", addr === cpu.PC && !st.dirty && !cpu.halted);
    });
  }

  function scrollListingToPc() {
    const tr = els.listRows && els.listRows.get(cpu.PC);
    if (!tr) return;
    const wrap = $("listing-wrap");
    const top = tr.offsetTop, h = wrap.clientHeight;
    if (top < wrap.scrollTop + 20 || top > wrap.scrollTop + h - 40) wrap.scrollTop = Math.max(0, top - h / 3);
  }

  els.listing.addEventListener("click", (e) => {
    const tr = e.target.closest("tr.code");
    if (!tr) return;
    const a = +tr.dataset.addr;
    if (st.breakpoints.has(a)) st.breakpoints.delete(a); else st.breakpoints.add(a);
    markListing();
  });

  function renderStatus() {
    const label = { ready: "Ready", running: "Running", paused: "Paused", halted: "Halted", error: "Error" }[st.state];
    const us = cpu.cycles / CLOCK_HZ * 1e6;
    const time = us < 1000 ? `${us.toFixed(1)} µs` : us < 1e6 ? `${(us / 1000).toFixed(2)} ms` : `${(us / 1e6).toFixed(2)} s`;
    els.status.innerHTML = `
      <span class="pill ${st.state}">${label}</span>
      ${st.message ? `<span>${esc(st.message)}</span>` : ""}
      <span>PC <b>${hex4(cpu.PC)}H</b></span>
      <span>Instructions <b>${cpu.count.toLocaleString()}</b></span>
      <span>T-states <b>${cpu.cycles.toLocaleString()}</b> <span title="at a 3 MHz clock">(≈ ${time} at 3 MHz)</span></span>`;
    els.run.disabled = st.running;
    els.step.disabled = st.running;
    els.stop.disabled = !st.running;
  }

  function render() {
    renderStatus();
    renderRegs();
    renderMem();
    renderStack();
    renderIO();
    markListing();
    renderGutter();
    if (st.running && els.speed.value === "slow") scrollListingToPc();
  }

  /* ------------------------------------------------------------------ */
  /*  Examples                                                             */
  /* ------------------------------------------------------------------ */
  function fillExamples() {
    const mine = store.get(MINE_KEY);
    els.examples.innerHTML = '<option value="">Load an example…</option>' +
      (mine ? '<option value="__mine">↩ My program (saved)</option>' : "") +
      EXAMPLES.map((ex) => `<option value="${esc(ex.id)}">${esc(ex.name)}</option>`).join("");
  }

  function isUnchangedExample(code) {
    return EXAMPLES.some((ex) => ex.code === code);
  }

  function loadCode(code) {
    stop();
    els.code.value = code;
    els.code.scrollTop = 0;
    store.set(CODE_KEY, code);
    st.dirty = true;
    st.breakpoints.clear();
    st.outLog = []; st.lastPort = null;
    doAssemble(true);
  }

  els.examples.addEventListener("change", () => {
    const id = els.examples.value;
    if (!id) return;
    const current = els.code.value;
    if (id === "__mine") {
      loadCode(store.get(MINE_KEY) || "");
    } else {
      const ex = EXAMPLES.find((x) => x.id === id);
      if (current.trim() && !isUnchangedExample(current)) store.set(MINE_KEY, current); // keep the user's own work
      loadCode(ex.code);
    }
    fillExamples();
    els.examples.value = "";
  });

  /* ------------------------------------------------------------------ */
  /*  Theme toggle (same setting as the main site)                        */
  /* ------------------------------------------------------------------ */
  const themeBtn = $("theme-toggle");
  const syncTheme = () => { themeBtn.textContent = document.documentElement.dataset.theme === "dark" ? "☀️" : "🌙"; };
  themeBtn.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    store.set("mm-theme", next);
    syncTheme();
  });

  /* ------------------------------------------------------------------ */
  /*  Start                                                                */
  /* ------------------------------------------------------------------ */
  buildRegs();
  buildMem();
  syncTheme();
  fillExamples();
  els.plainhex.checked = store.get("sim8085-plainhex") === "1";

  const wanted = new URLSearchParams(location.search).get("example");
  const fromLink = EXAMPLES.find((x) => x.id === wanted);
  const saved = store.get(CODE_KEY);
  if (fromLink) {
    if (saved && saved.trim() && !isUnchangedExample(saved)) store.set(MINE_KEY, saved);
    fillExamples();
    els.code.value = fromLink.code;
  } else {
    els.code.value = saved && saved.trim() ? saved : EXAMPLES[0].code;
  }
  store.set(CODE_KEY, els.code.value);
  doAssemble(true);
})();
