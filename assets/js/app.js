/* =====================================================================
 *  Pi Library — app.js
 *  A small single-page app with hash routing:
 *     #/                 home
 *     #/c/<category>     category page
 *     #/i/<item-id>      material detail page
 *     #/search?q=&tag=   search / browse everything
 *     #/add              "Add material" code generator
 *  No build step, no dependencies. You normally never need to edit this
 *  file — content lives in data/site.js and data/materials/*.js
 * ===================================================================== */
(() => {
  "use strict";

  const SITE = Object.assign(
    {
      title: "Pi Library",
      tagline: "",
      footer: "",
      categories: [],
      models: [],
      difficulties: ["Beginner", "Intermediate", "Advanced"],
      showAddHelper: true,
      newBadgeDays: 21,
      recentCount: 6,
    },
    window.SITE || {}
  );
  const CATEGORIES = SITE.categories;
  const MATERIALS = [];
  const problems = [];
  const registered = new Set(); // categories whose data file ran addMaterials()

  /* ------------------------------------------------------------------ */
  /*  Helpers                                                            */
  /* ------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  const safeUrl = (u) => {
    u = String(u || "").trim();
    return /^(javascript|vbscript|data):/i.test(u) ? "#" : u;
  };
  const slugify = (s) =>
    String(s || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item";
  const toList = (v) =>
    Array.isArray(v)
      ? v.filter(Boolean).map(String)
      : v
      ? String(v).split(",").map((s) => s.trim()).filter(Boolean)
      : [];
  const unique = (arr) => Array.from(new Set(arr));
  const fallbackCat = (id) => ({ id, name: id, icon: "📦", color: "#888888", description: "", subcategories: [] });
  const catById = (id) => CATEGORIES.find((c) => c.id === id) || fallbackCat(id);
  const parseDate = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || "");
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  };
  const fmtDate = (s) => {
    const d = parseDate(s);
    return d ? d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "";
  };
  const isNew = (m) => {
    const d = parseDate(m.added);
    return !!d && (Date.now() - d.getTime()) / 864e5 <= SITE.newBadgeDays;
  };
  const youtubeId = (v) => {
    const s = String(v || "").trim();
    const m = s.match(/(?:youtu\.be\/|[?&]v=|embed\/|shorts\/|live\/)([\w-]{11})/);
    if (m) return m[1];
    return /^[\w-]{11}$/.test(s) ? s : "";
  };
  const fileName = (p) => String(p || "").split("/").pop();
  const byNewest = (a, b) =>
    String(b.added || "").localeCompare(String(a.added || "")) || a.title.localeCompare(b.title);
  const SORTS = {
    newest: byNewest,
    oldest: (a, b) => -byNewest(a, b),
    az: (a, b) => a.title.localeCompare(b.title),
    za: (a, b) => b.title.localeCompare(a.title),
  };
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const store = {
    get: (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
  };

  /* ------------------------------------------------------------------ */
  /*  Public API used by data/materials/*.js                             */
  /* ------------------------------------------------------------------ */
  window.addMaterials = (categoryId, items) => {
    registered.add(categoryId);
    if (!Array.isArray(items)) {
      problems.push(`addMaterials("${categoryId}", …) must be given a list in square brackets [ … ].`);
      return;
    }
    items.forEach((item, n) => {
      if (!item || typeof item !== "object") return;
      const m = Object.assign({}, item);
      m.category = m.category || categoryId;
      if (!m.title) {
        problems.push(`Item #${n + 1} in "${categoryId}" has no title.`);
        m.title = "Untitled";
      }
      m.id = m.id ? String(m.id) : slugify(m.title);
      m.tags = toList(m.tags);
      m.models = toList(m.models);
      m.links = Array.isArray(m.links) ? m.links : [];
      m.downloads = Array.isArray(m.downloads) ? m.downloads : [];
      MATERIALS.push(m);
    });
  };

  // Catch syntax errors in data files and show them on the page.
  window.addEventListener("error", (e) => {
    if (e.filename && /\/data\//.test(e.filename)) {
      problems.push(`Error in ${e.filename.split("/").slice(-2).join("/")} line ${e.lineno}: ${e.message}`);
    }
  });

  function loadScript(src, categoryId) {
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = false;
      s.onload = () => {
        if (!registered.has(categoryId)) {
          problems.push(`${src} loaded but did not add any materials. It probably has a typo (a missing comma, quote or bracket) — or its addMaterials("…") id does not match "${categoryId}".`);
        }
        resolve(true);
      };
      s.onerror = () => {
        problems.push(`Could not load ${src} — create this file or remove the category from data/site.js.`);
        resolve(false);
      };
      document.head.appendChild(s);
    });
  }

  function validate() {
    const seen = {};
    MATERIALS.forEach((m) => {
      if (!CATEGORIES.some((c) => c.id === m.category)) {
        problems.push(`"${m.title}" uses category "${m.category}", which is not defined in data/site.js.`);
      }
      if (seen[m.id]) {
        problems.push(`Duplicate id "${m.id}" ("${m.title}"). Give each item a unique id.`);
        let k = 2;
        while (seen[`${m.id}-${k}`]) k++;
        m.id = `${m.id}-${k}`;
      }
      seen[m.id] = true;
      m._hay = [
        m.title, m.description, m.subcategory, catById(m.category).name,
        m.tags.join(" "), m.models.join(" "), m.author, m.difficulty, m.version,
      ].join(" ").toLowerCase();
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Shared UI pieces                                                   */
  /* ------------------------------------------------------------------ */
  const catStyle = (cat) => `--accent:${esc(cat.color || "#888")}`;

  function thumb(m, cat) {
    const yt = youtubeId(m.youtube);
    const img = m.image || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : "");
    if (img) return `<img src="${esc(safeUrl(img))}" alt="" loading="lazy">${yt ? '<span class="play">▶</span>' : ""}`;
    return `<span class="thumb-icon" aria-hidden="true">${esc(m.icon || cat.icon)}</span>`;
  }

  function card(m) {
    const cat = catById(m.category);
    return `
      <a class="card" href="#/i/${encodeURIComponent(m.id)}" style="${catStyle(cat)}">
        <div class="card-thumb">${thumb(m, cat)}</div>
        <div class="card-body">
          <div class="card-meta">
            <span class="badge cat">${esc(cat.icon)} ${esc(cat.name)}</span>
            ${isNew(m) ? '<span class="badge new">New</span>' : ""}
            ${m.featured ? '<span class="badge star" title="Featured">★</span>' : ""}
          </div>
          <h3>${esc(m.title)}</h3>
          ${m.subcategory ? `<div class="card-sub">${esc(m.subcategory)}</div>` : ""}
          <p>${esc(m.description || "")}</p>
          <div class="card-foot">
            <span class="tags">${m.tags.slice(0, 3).map((t) => `<span class="tag">#${esc(t)}</span>`).join("")}</span>
            ${m.added ? `<time>${esc(fmtDate(m.added))}</time>` : ""}
          </div>
        </div>
      </a>`;
  }

  function row(m) {
    const cat = catById(m.category);
    const kind = m.file || m.downloads.length ? "⬇" : m.youtube || m.video ? "▶" : m.url ? "↗" : "";
    return `
      <a class="row" href="#/i/${encodeURIComponent(m.id)}" style="${catStyle(cat)}">
        <span class="row-icon">${esc(m.icon || cat.icon)}</span>
        <span class="row-main">
          <strong>${esc(m.title)}</strong>
          <span class="muted">${esc(m.description || "")}</span>
        </span>
        <span class="row-sub muted">${esc(m.subcategory || cat.name)}</span>
        <span class="row-date muted">${esc(fmtDate(m.added))}</span>
        <span class="row-kind">${kind}</span>
      </a>`;
  }

  const grid = (items) => `<div class="grid">${items.map(card).join("")}</div>`;

  const emptyState = (title, text) => `
    <div class="empty">
      <div class="empty-icon">🫙</div>
      <h3>${esc(title)}</h3>
      <p>${text}</p>
    </div>`;

  const section = (title, body, extra = "") => `
    <section class="section">
      <div class="section-head"><h2>${title}</h2>${extra}</div>
      ${body}
    </section>`;

  function problemsBanner() {
    if (!problems.length) return "";
    return `
      <div class="notice warn">
        <strong>⚠️ Some content could not be loaded correctly:</strong>
        <ul>${unique(problems).map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
        <small>Fix these in the data files, then refresh the page. See ADDING_CONTENT.md for help.</small>
      </div>`;
  }

  /* ------------------------------------------------------------------ */
  /*  Filterable list (used by category + search pages)                  */
  /* ------------------------------------------------------------------ */
  function browser(items, opts) {
    const state = {
      q: opts.q || "",
      tag: opts.tag || "",
      cat: opts.cat || "",
      sub: "",
      model: "",
      diff: "",
      sort: "newest",
      view: store.get("pi-view", "grid"),
    };
    const models = unique(SITE.models.concat(...items.map((m) => m.models)));
    const diffs = unique(SITE.difficulties.concat(items.map((m) => m.difficulty).filter(Boolean)));
    const subs = opts.subcategories || [];
    const subCount = (s) => items.filter((m) => m.subcategory === s).length;

    const html = `
      <div class="browser">
        <div class="toolbar">
          <label class="field grow">
            <span class="sr">Search</span>
            <input type="search" data-f="q" value="${esc(state.q)}" placeholder="${esc(opts.placeholder || "Filter…")}">
          </label>
          ${opts.showCategory ? `
          <label class="field"><span class="sr">Category</span>
            <select data-f="cat"><option value="">All categories</option>
              ${CATEGORIES.map((c) => `<option value="${esc(c.id)}"${c.id === state.cat ? " selected" : ""}>${esc(c.icon)} ${esc(c.name)}</option>`).join("")}
            </select></label>` : ""}
          <label class="field"><span class="sr">Raspberry Pi model</span>
            <select data-f="model"><option value="">All models</option>
              ${models.map((x) => `<option>${esc(x)}</option>`).join("")}
            </select></label>
          <label class="field"><span class="sr">Difficulty</span>
            <select data-f="diff"><option value="">Any level</option>
              ${diffs.map((x) => `<option>${esc(x)}</option>`).join("")}
            </select></label>
          <label class="field"><span class="sr">Sort</span>
            <select data-f="sort">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="az">A → Z</option>
              <option value="za">Z → A</option>
            </select></label>
          <div class="seg" role="group" aria-label="View">
            <button type="button" data-view="grid" title="Grid view">▦</button>
            <button type="button" data-view="list" title="List view">☰</button>
          </div>
        </div>
        ${subs.length ? `
        <div class="chips">
          <button type="button" class="chip active" data-sub="">All <span>${items.length}</span></button>
          ${subs.map((s) => `<button type="button" class="chip${subCount(s) ? "" : " dim"}" data-sub="${esc(s)}">${esc(s)} <span>${subCount(s)}</span></button>`).join("")}
        </div>` : ""}
        <div class="active-tag"></div>
        <div class="results-info muted"></div>
        <div class="results"></div>
      </div>`;

    function update(root) {
      const q = state.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const list = items
        .filter((m) =>
          (!state.cat || m.category === state.cat) &&
          (!state.sub || m.subcategory === state.sub) &&
          (!state.model || m.models.includes(state.model) || m.models.includes("Any")) &&
          (!state.diff || m.difficulty === state.diff) &&
          (!state.tag || m.tags.some((t) => t.toLowerCase() === state.tag.toLowerCase())) &&
          q.every((w) => m._hay.includes(w))
        )
        .sort(SORTS[state.sort]);

      $(".active-tag", root).innerHTML = state.tag
        ? `<span class="chip active">#${esc(state.tag)} <button type="button" data-clear-tag aria-label="Remove tag filter">✕</button></span>`
        : "";
      $(".results-info", root).textContent =
        `${plural(list.length, "material")}` + (list.length !== items.length ? ` (of ${items.length})` : "");
      $$("[data-view]", root).forEach((b) => b.classList.toggle("active", b.dataset.view === state.view));
      $$("[data-sub]", root).forEach((b) => b.classList.toggle("active", b.dataset.sub === state.sub));

      if (!list.length) {
        $(".results", root).innerHTML = items.length
          ? emptyState("No matches", "Try a different search or clear the filters.")
          : emptyState(opts.emptyTitle || "Nothing here yet", opts.emptyText || "");
        return;
      }
      $(".results", root).innerHTML =
        state.view === "list" ? `<div class="list">${list.map(row).join("")}</div>` : grid(list);
    }

    function bind(root) {
      root.addEventListener("input", (e) => {
        const f = e.target.dataset && e.target.dataset.f;
        if (!f) return;
        state[f] = e.target.value;
        update(root);
      });
      root.addEventListener("click", (e) => {
        const sub = e.target.closest("[data-sub]");
        const view = e.target.closest("[data-view]");
        if (sub) { state.sub = sub.dataset.sub; update(root); }
        if (view) { state.view = view.dataset.view; store.set("pi-view", state.view); update(root); }
        if (e.target.closest("[data-clear-tag]")) { state.tag = ""; update(root); }
      });
      update(root);
    }

    return { html, bind };
  }

  /* ------------------------------------------------------------------ */
  /*  Pages                                                              */
  /* ------------------------------------------------------------------ */
  function pageHome() {
    const recent = MATERIALS.slice().sort(byNewest).slice(0, SITE.recentCount);
    const featured = MATERIALS.filter((m) => m.featured).sort(byNewest);
    const tagCounts = {};
    MATERIALS.forEach((m) => m.tags.forEach((t) => (tagCounts[t] = (tagCounts[t] || 0) + 1)));
    const topTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 30);
    const count = (id) => MATERIALS.filter((m) => m.category === id).length;

    return {
      title: "",
      html: `
        ${problemsBanner()}
        <section class="hero">
          <h1>${esc(SITE.title)}</h1>
          <p>${esc(SITE.tagline)}</p>
          <form class="hero-search" data-search-form>
            <input type="search" name="q" placeholder="Search software, docs, games, tutorials…" aria-label="Search the library">
            <button class="btn primary" type="submit">Search</button>
          </form>
          <div class="stats">
            <div><strong>${MATERIALS.length}</strong><span>materials</span></div>
            <div><strong>${CATEGORIES.length}</strong><span>categories</span></div>
            <div><strong>${Object.keys(tagCounts).length}</strong><span>tags</span></div>
          </div>
        </section>

        ${section("Categories", `
          <div class="cat-grid">
            ${CATEGORIES.map((c) => `
              <a class="cat-card" href="#/c/${esc(c.id)}" style="${catStyle(c)}">
                <span class="cat-icon">${esc(c.icon)}</span>
                <span class="cat-text">
                  <strong>${esc(c.name)}</strong>
                  <span>${esc(c.description || "")}</span>
                </span>
                <span class="cat-count">${count(c.id)}</span>
              </a>`).join("")}
          </div>`)}

        ${featured.length ? section("⭐ Featured", grid(featured)) : ""}

        ${section("🆕 Recently added",
          recent.length
            ? grid(recent)
            : emptyState("Your library is empty", `Add your first material — see <code>ADDING_CONTENT.md</code>${SITE.showAddHelper ? ' or use the <a href="#/add">Add material</a> helper' : ""}.`),
          MATERIALS.length ? '<a class="more" href="#/search">Browse all →</a>' : "")}

        ${topTags.length ? section("🏷️ Popular tags", `
          <div class="tag-cloud">
            ${topTags.map(([t, n]) => `<a class="tag" href="#/search?tag=${encodeURIComponent(t)}">#${esc(t)} <span>${n}</span></a>`).join("")}
          </div>`) : ""}
      `,
    };
  }

  function pageCategory(id) {
    const cat = CATEGORIES.find((c) => c.id === id);
    if (!cat) return pageNotFound();
    const items = MATERIALS.filter((m) => m.category === id);
    const subs = unique((cat.subcategories || []).concat(items.map((m) => m.subcategory).filter(Boolean)));
    const b = browser(items, {
      subcategories: subs,
      placeholder: `Filter ${cat.name.toLowerCase()}…`,
      emptyTitle: `No ${cat.name.toLowerCase()} yet`,
      emptyText: `Add items to <code>data/materials/${esc(cat.id)}.js</code>${SITE.showAddHelper ? ` or use the <a href="#/add?cat=${esc(cat.id)}">Add material</a> helper` : ""}.`,
    });
    return {
      title: cat.name,
      html: `
        ${problemsBanner()}
        <header class="page-head" style="${catStyle(cat)}">
          <span class="page-icon">${esc(cat.icon)}</span>
          <div>
            <nav class="crumbs"><a href="#/">Home</a> / ${esc(cat.name)}</nav>
            <h1>${esc(cat.name)}</h1>
            <p class="muted">${esc(cat.description || "")}</p>
          </div>
        </header>
        ${b.html}`,
      after: (root) => b.bind($(".browser", root)),
    };
  }

  function pageSearch(params) {
    const b = browser(MATERIALS, {
      q: params.get("q") || "",
      tag: params.get("tag") || "",
      cat: params.get("cat") || "",
      showCategory: true,
      placeholder: "Search everything…",
      emptyTitle: "The library is empty",
      emptyText: "Add your first material — see <code>ADDING_CONTENT.md</code>.",
    });
    return {
      title: "Browse",
      html: `
        <header class="page-head">
          <span class="page-icon">🔎</span>
          <div>
            <nav class="crumbs"><a href="#/">Home</a> / Browse</nav>
            <h1>Browse all materials</h1>
            <p class="muted">Search and filter across every category.</p>
          </div>
        </header>
        ${b.html}`,
      after: (root) => {
        b.bind($(".browser", root));
        const input = $('[data-f="q"]', root);
        if (params.get("q")) input.focus();
      },
    };
  }

  function pageItem(id) {
    const m = MATERIALS.find((x) => x.id === id);
    if (!m) return pageNotFound();
    const cat = catById(m.category);
    const yt = youtubeId(m.youtube);

    const downloads = (m.file ? [{ label: m.fileLabel || `Download ${fileName(m.file)}`, file: m.file }] : []).concat(m.downloads);
    const links = (m.url ? [{ label: m.urlLabel || "Open website", url: m.url }] : []).concat(m.links);

    const actions = [
      ...downloads.map((d) =>
        `<a class="btn primary" href="${esc(safeUrl(d.file))}" download>⬇ ${esc(d.label || fileName(d.file))}</a>`),
      ...links.map((l, n) =>
        `<a class="btn ${downloads.length || n ? "" : "primary"}" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label || "Open link")} ↗</a>`),
    ].join("");

    let media = "";
    if (yt) {
      media = `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="${esc(m.title)}" loading="lazy"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`;
    } else if (m.video) {
      media = `<div class="video"><video controls preload="metadata" src="${esc(safeUrl(m.video))}"${m.image ? ` poster="${esc(safeUrl(m.image))}"` : ""}></video></div>`;
    } else if (m.image) {
      media = `<figure class="hero-img"><img src="${esc(safeUrl(m.image))}" alt="${esc(m.title)}"></figure>`;
    }

    const details = [
      ["Category", `<a href="#/c/${esc(cat.id)}">${esc(cat.icon)} ${esc(cat.name)}</a>`],
      ["Type", m.subcategory ? esc(m.subcategory) : ""],
      ["Version", esc(m.version || "")],
      ["Size", esc(m.size || "")],
      ["Difficulty", esc(m.difficulty || "")],
      ["Time", esc(m.duration || "")],
      ["Works with", m.models.map(esc).join(", ")],
      ["Author", esc(m.author || "")],
      ["License", esc(m.license || "")],
      ["Added", esc(fmtDate(m.added))],
      ["Updated", esc(fmtDate(m.updated))],
    ].filter(([, v]) => v);

    const related = MATERIALS
      .filter((x) => x !== m)
      .map((x) => ({
        x,
        score: (x.category === m.category ? 2 : 0) +
          (x.subcategory && x.subcategory === m.subcategory ? 2 : 0) +
          x.tags.filter((t) => m.tags.includes(t)).length * 3,
      }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score || byNewest(a.x, b.x))
      .slice(0, 3)
      .map((r) => r.x);

    return {
      title: m.title,
      navKey: `c/${cat.id}`,
      html: `
        <article class="item" style="${catStyle(cat)}">
          <nav class="crumbs"><a href="#/">Home</a> / <a href="#/c/${esc(cat.id)}">${esc(cat.name)}</a>${m.subcategory ? ` / ${esc(m.subcategory)}` : ""}</nav>
          <header class="item-head">
            <span class="page-icon">${esc(m.icon || cat.icon)}</span>
            <div>
              <h1>${esc(m.title)}</h1>
              <div class="card-meta">
                <span class="badge cat">${esc(cat.name)}</span>
                ${m.difficulty ? `<span class="badge">${esc(m.difficulty)}</span>` : ""}
                ${isNew(m) ? '<span class="badge new">New</span>' : ""}
                ${m.featured ? '<span class="badge star">★ Featured</span>' : ""}
              </div>
            </div>
          </header>
          ${m.description ? `<p class="lead">${esc(m.description)}</p>` : ""}
          ${actions ? `<div class="actions">${actions}</div>` : ""}
          <div class="item-layout">
            <div class="item-main">
              ${media}
              ${m.content ? `<div class="prose">${window.renderMarkdown(m.content)}</div>` : ""}
              ${m.contentFile ? `<div class="prose" data-content-file="${esc(m.contentFile)}"><p class="muted">Loading…</p></div>` : ""}
            </div>
            <aside class="item-side">
              <div class="panel">
                <h2>Details</h2>
                <dl>${details.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
              </div>
              ${m.tags.length ? `
              <div class="panel">
                <h2>Tags</h2>
                <div class="tag-cloud">${m.tags.map((t) => `<a class="tag" href="#/search?tag=${encodeURIComponent(t)}">#${esc(t)}</a>`).join("")}</div>
              </div>` : ""}
            </aside>
          </div>
          ${related.length ? section("Related materials", grid(related)) : ""}
        </article>`,
      after: (root) => {
        const box = $("[data-content-file]", root);
        if (box) loadContentFile(box, m.contentFile);
      },
    };
  }

  function loadContentFile(box, path) {
    fetch(path)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then((txt) => { box.innerHTML = window.renderMarkdown(txt); })
      .catch(() => {
        const local = location.protocol === "file:";
        box.innerHTML = `
          <div class="notice">
            <strong>Could not load <code>${esc(path)}</code>.</strong>
            <p>${local
              ? "You opened the site straight from your disk. Browsers block loading separate content files this way. Use GitHub Pages, or run <code>python3 -m http.server</code> in the project folder and open <code>http://localhost:8000</code>."
              : "Check that the file exists and that the path in the data file is correct."}</p>
            <a class="btn" href="${esc(safeUrl(path))}" target="_blank" rel="noopener">Open the raw file ↗</a>
          </div>`;
      });
  }

  /* ---------- Add-material helper (generates code to paste) ---------- */
  function pageAdd(params) {
    if (!SITE.showAddHelper) return pageNotFound();
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const preCat = params.get("cat") || (CATEGORIES[0] && CATEGORIES[0].id) || "";
    const allSubs = unique(CATEGORIES.flatMap((c) => c.subcategories || []).concat(MATERIALS.map((m) => m.subcategory).filter(Boolean)));

    const html = `
      <header class="page-head">
        <span class="page-icon">➕</span>
        <div>
          <nav class="crumbs"><a href="#/">Home</a> / Add material</nav>
          <h1>Add a material</h1>
          <p class="muted">Fill in the form. It writes the code for you. Copy it into the category's data file, save, and refresh.
          Nothing is uploaded from this page.</p>
        </div>
      </header>
      <div class="add-layout">
        <form class="add-form" autocomplete="off">
          <div class="form-grid">
            <label>Category *
              <select name="category">${CATEGORIES.map((c) => `<option value="${esc(c.id)}"${c.id === preCat ? " selected" : ""}>${esc(c.icon)} ${esc(c.name)}</option>`).join("")}</select>
            </label>
            <label>Sub-category
              <input name="subcategory" list="sub-list" placeholder="e.g. Utilities">
              <datalist id="sub-list"></datalist>
            </label>
            <label class="span2">Title *<input name="title" required placeholder="e.g. Raspberry Pi Imager"></label>
            <label class="span2">Short description<input name="description" placeholder="One sentence shown on cards"></label>
            <label class="span2">Website / external link<input name="url" placeholder="https://…"></label>
            <label class="span2">Local file (put it in the files/ folder first)<input name="file" placeholder="files/scripts/my-script.py"></label>
            <label>YouTube link or ID<input name="youtube" placeholder="https://youtu.be/…"></label>
            <label>Local video file<input name="video" placeholder="files/videos/clip.mp4"></label>
            <label>Image / thumbnail<input name="image" placeholder="files/images/photo.jpg"></label>
            <label>Tags (comma separated)<input name="tags" placeholder="gpio, python, beginner"></label>
            <label>Difficulty
              <select name="difficulty"><option value="">—</option>${SITE.difficulties.map((d) => `<option>${esc(d)}</option>`).join("")}</select>
            </label>
            <label>Version<input name="version" placeholder="e.g. 1.9.0"></label>
            <label>Size<input name="size" placeholder="e.g. 1.2 GB"></label>
            <label>Author<input name="author"></label>
            <label>License<input name="license" placeholder="e.g. MIT"></label>
            <label>Date added<input name="added" type="date" value="${iso}"></label>
            <fieldset class="span2"><legend>Works with</legend>
              <div class="checks">${SITE.models.map((x) => `<label class="check"><input type="checkbox" name="models" value="${esc(x)}"> ${esc(x)}</label>`).join("")}</div>
            </fieldset>
            <label class="span2 check"><input type="checkbox" name="featured"> Featured (shown on the home page)</label>
            <label class="span2">Content (optional, Markdown — great for tutorials)
              <textarea name="content" rows="8" placeholder="## Step 1&#10;Do this…&#10;&#10;## Step 2&#10;Then this…"></textarea>
            </label>
          </div>
        </form>
        <div class="add-output">
          <div class="panel sticky">
            <h2>Your code</h2>
            <p class="muted small" data-out-where></p>
            <div class="code-block"><button class="copy-btn" type="button" data-copy>Copy</button><pre><code data-out></code></pre></div>
            <ol class="small steps">
              <li>Open the file shown above.</li>
              <li>Paste the code inside the <code>[ … ]</code> list, after the last item. Make sure the item before it ends with a <code>},</code></li>
              <li>Save the file, then refresh the website.</li>
            </ol>
          </div>
        </div>
      </div>`;

    const after = (root) => {
      const form = $(".add-form", root);
      const out = $("[data-out]", root);
      const where = $("[data-out-where]", root);
      const dl = $("#sub-list", root);

      const gen = () => {
        const f = new FormData(form);
        const get = (k) => String(f.get(k) || "").trim();
        const cat = get("category");
        const c = catById(cat);
        dl.innerHTML = unique((c.subcategories || []).concat(allSubs)).map((s) => `<option value="${esc(s)}">`).join("");

        const obj = {};
        const title = get("title");
        obj.id = slugify(title || "my-new-item");
        obj.title = title || "My new item";
        [
          "subcategory", "description", "url", "file", "youtube", "video", "image",
          "difficulty", "version", "size", "author", "license",
        ].forEach((k) => { if (get(k)) obj[k] = k === "youtube" ? youtubeId(get(k)) || get(k) : get(k); });
        const tags = toList(get("tags"));
        if (tags.length) obj.tags = tags;
        const models = f.getAll("models");
        if (models.length) obj.models = models;
        if (get("added")) obj.added = get("added");
        if (f.get("featured")) obj.featured = true;
        const content = String(f.get("content") || "").replace(/\r\n?/g, "\n").trim();
        if (content) obj.content = content;

        where.innerHTML = `Paste into <code>data/materials/${esc(cat)}.js</code>`;
        out.textContent = toJs(obj);
      };
      form.addEventListener("input", gen);
      form.addEventListener("change", gen);
      gen();
    };
    return { title: "Add material", html, after };
  }

  function toJs(obj) {
    const lines = ["  {"];
    Object.entries(obj).forEach(([k, v]) => {
      let val;
      if (Array.isArray(v)) val = `[${v.map((x) => JSON.stringify(x)).join(", ")}]`;
      else if (typeof v === "string" && v.includes("\n"))
        val = "`\n" + v.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${") + "\n`";
      else val = JSON.stringify(v);
      lines.push(`    ${k}: ${val},`);
    });
    lines.push("  },");
    return lines.join("\n");
  }

  function pageNotFound() {
    return {
      title: "Not found",
      html: `${emptyState("Page not found", 'That page or item does not exist (maybe its id changed). <a href="#/">Go home</a>.')}`,
    };
  }

  /* ------------------------------------------------------------------ */
  /*  Layout: sidebar, router, global events                             */
  /* ------------------------------------------------------------------ */
  function renderSidebar() {
    const count = (id) => MATERIALS.filter((m) => m.category === id).length;
    $("#sidebar").innerHTML = `
      <div class="nav-section">Library</div>
      <a href="#/" data-nav="">🏠 <span>Home</span></a>
      <a href="#/search" data-nav="search">🔎 <span>Browse all</span><b class="count">${MATERIALS.length}</b></a>
      <div class="nav-section">Categories</div>
      ${CATEGORIES.map((c) => `
        <a href="#/c/${esc(c.id)}" data-nav="c/${esc(c.id)}" style="${catStyle(c)}">
          ${esc(c.icon)} <span>${esc(c.name)}</span><b class="count">${count(c.id)}</b>
        </a>`).join("")}
      ${SITE.showAddHelper ? `
        <div class="nav-section">Manage</div>
        <a href="#/add" data-nav="add">➕ <span>Add material</span></a>` : ""}
    `;
  }

  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, "");
    const [path, query = ""] = raw.split("?");
    const parts = path.split("/").filter(Boolean).map((p) => { try { return decodeURIComponent(p); } catch (e) { return p; } });
    return { parts, params: new URLSearchParams(query) };
  }

  function router() {
    const { parts, params } = parseHash();
    let page;
    switch (parts[0]) {
      case undefined: page = pageHome(); break;
      case "c": page = pageCategory(parts[1]); break;
      case "i": page = pageItem(parts[1]); break;
      case "search": page = pageSearch(params); break;
      case "add": page = pageAdd(params); break;
      default: page = pageNotFound();
    }
    const app = $("#app");
    app.innerHTML = page.html;
    if (page.after) page.after(app);
    document.title = page.title ? `${page.title} · ${SITE.title}` : SITE.title;

    const navKey = page.navKey != null ? page.navKey : parts.slice(0, 2).join("/");
    $$("#sidebar a").forEach((a) => a.classList.toggle("active", a.dataset.nav === navKey));
    document.body.classList.remove("nav-open");
    window.scrollTo(0, 0);
  }

  function bindGlobal() {
    const goSearch = (q) => { location.hash = `#/search?q=${encodeURIComponent(q.trim())}`; };

    $("#top-search").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("#top-search-input");
      goSearch(input.value);
      input.value = "";
      input.blur();
    });

    document.addEventListener("submit", (e) => {
      if (!e.target.matches("[data-search-form]")) return;
      e.preventDefault();
      goSearch(new FormData(e.target).get("q") || "");
    });

    // Copy buttons on code blocks
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-copy]");
      if (!btn) return;
      const code = btn.parentElement.querySelector("code");
      const done = () => { btn.textContent = "Copied!"; setTimeout(() => (btn.textContent = "Copy"), 1500); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(code.textContent).then(done, () => {});
      else {
        const r = document.createRange();
        r.selectNodeContents(code);
        const s = getSelection(); s.removeAllRanges(); s.addRange(r);
        try { document.execCommand("copy"); done(); } catch (err) { /* ignore */ }
      }
    });

    // Mobile menu
    $("#nav-toggle").addEventListener("click", () => document.body.classList.toggle("nav-open"));
    $("#scrim").addEventListener("click", () => document.body.classList.remove("nav-open"));

    // Theme
    const themeBtn = $("#theme-toggle");
    const syncThemeIcon = () => {
      themeBtn.textContent = document.documentElement.dataset.theme === "dark" ? "☀️" : "🌙";
    };
    syncThemeIcon();
    themeBtn.addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      store.set("pi-theme", next);
      syncThemeIcon();
    });

    // "/" focuses search
    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !/input|textarea|select/i.test(document.activeElement.tagName)) {
        e.preventDefault();
        $("#top-search-input").focus();
      }
      if (e.key === "Escape") document.body.classList.remove("nav-open");
    });

    window.addEventListener("hashchange", router);
  }

  /* ------------------------------------------------------------------ */
  /*  Boot                                                               */
  /* ------------------------------------------------------------------ */
  async function boot() {
    $("#brand-title").textContent = SITE.title;
    $("#footer").textContent = SITE.footer || "";
    if (!window.SITE) problems.push("data/site.js could not be loaded.");

    await Promise.all(CATEGORIES.map((c) => loadScript(c.file || `data/materials/${c.id}.js`, c.id)));
    validate();
    renderSidebar();
    bindGlobal();
    router();
  }

  boot();
})();
