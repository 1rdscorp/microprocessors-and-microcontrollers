/* Tiny, safe Markdown renderer used for tutorial / item content.
 * Supports: headings, paragraphs, **bold**, *italic*, ~~strike~~, `code`,
 * fenced ```code blocks```, links, images, lists, > quotes, tables, ---.
 * All text is HTML-escaped first, so content can never inject scripts.
 */
(function () {
  "use strict";

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );

  const safeUrl = (u) => (/^\s*(javascript|vbscript|data):/i.test(u) ? "#" : u);

  function dedent(src) {
    const lines = src.split("\n");
    let min = Infinity;
    for (const l of lines) {
      if (!l.trim()) continue;
      min = Math.min(min, l.match(/^[ \t]*/)[0].length);
    }
    if (!isFinite(min) || min === 0) return src;
    return lines.map((l) => l.slice(min)).join("\n");
  }

  function inline(text) {
    const codes = [];
    let t = text.replace(/`([^`]+)`/g, (_, c) => {
      codes.push(c);
      return "\u0000" + (codes.length - 1) + "\u0000";
    });
    t = esc(t);
    t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) =>
      `<img src="${safeUrl(url)}" alt="${alt}" loading="lazy">`
    );
    t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      const u = safeUrl(url);
      const ext = /^https?:/i.test(u) ? ' target="_blank" rel="noopener"' : "";
      return `<a href="${u}"${ext}>${label}</a>`;
    });
    t = t.replace(/&lt;(https?:\/\/[^\s&]+)&gt;/g,
      '<a href="$1" target="_blank" rel="noopener">$1</a>');
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    t = t.replace(/(^|[^\w])__([^_]+)__(?=[^\w]|$)/g, "$1<strong>$2</strong>");
    t = t.replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?![*\w])/g, "$1<em>$2</em>");
    t = t.replace(/(^|[^\w])_([^_\s][^_]*?)_(?=[^\w]|$)/g, "$1<em>$2</em>");
    t = t.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    t = t.replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${esc(codes[n])}</code>`);
    return t;
  }

  const RE = {
    fence: /^\s*```/,
    heading: /^(#{1,6})\s+(.*?)\s*#*\s*$/,
    hr: /^\s*([-*_])(\s*\1){2,}\s*$/,
    quote: /^\s*>\s?/,
    ul: /^\s*[-*+]\s+(.*)$/,
    ol: /^\s*\d+[.)]\s+(.*)$/,
    tableSep: /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/,
  };

  const isBlockStart = (l) =>
    RE.fence.test(l) || RE.heading.test(l) || RE.hr.test(l) ||
    RE.quote.test(l) || RE.ul.test(l) || RE.ol.test(l);

  const splitRow = (row) =>
    row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());

  function render(src) {
    const lines = dedent(String(src || "").replace(/\r\n?/g, "\n")).split("\n");
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      let m;

      if (!line.trim()) { i++; continue; }

      // ``` fenced code ```
      if (RE.fence.test(line)) {
        const lang = line.trim().slice(3).trim();
        const buf = [];
        i++;
        while (i < lines.length && !RE.fence.test(lines[i])) buf.push(lines[i++]);
        i++;
        out.push(
          `<div class="code-block">${lang ? `<span class="code-lang">${esc(lang)}</span>` : ""}` +
          `<button class="copy-btn" type="button" data-copy>Copy</button>` +
          `<pre><code>${esc(buf.join("\n"))}</code></pre></div>`
        );
        continue;
      }

      if ((m = line.match(RE.heading))) {
        const lvl = Math.min(m[1].length + 1, 6); // page already has an <h1>
        out.push(`<h${lvl}>${inline(m[2])}</h${lvl}>`);
        i++;
        continue;
      }

      if (RE.hr.test(line)) { out.push("<hr>"); i++; continue; }

      if (RE.quote.test(line)) {
        const buf = [];
        while (i < lines.length && RE.quote.test(lines[i])) buf.push(lines[i++].replace(RE.quote, ""));
        out.push(`<blockquote>${render(buf.join("\n"))}</blockquote>`);
        continue;
      }

      if (RE.ul.test(line) || RE.ol.test(line)) {
        const ordered = !RE.ul.test(line);
        const itemRe = ordered ? RE.ol : RE.ul;
        const items = [];
        while (i < lines.length) {
          const l = lines[i];
          if ((m = l.match(itemRe))) { items.push(m[1]); i++; continue; }
          if (l.trim() && /^\s{2,}/.test(l) && items.length && !isBlockStart(l)) {
            items[items.length - 1] += " " + l.trim(); i++; continue;
          }
          break;
        }
        const tag = ordered ? "ol" : "ul";
        out.push(`<${tag}>${items.map((it) => `<li>${inline(it)}</li>`).join("")}</${tag}>`);
        continue;
      }

      // tables:  | a | b |  followed by  |---|---|
      if (line.includes("|") && i + 1 < lines.length && RE.tableSep.test(lines[i + 1])) {
        const head = splitRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(splitRow(lines[i++]));
        out.push(
          `<div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${inline(h)}</th>`).join("")}</tr></thead>` +
          `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
        );
        continue;
      }

      // paragraph
      const buf = [];
      while (i < lines.length && lines[i].trim() && !isBlockStart(lines[i])) buf.push(lines[i++].trim());
      out.push(`<p>${inline(buf.join(" "))}</p>`);
    }
    return out.join("\n");
  }

  window.renderMarkdown = render;
})();
