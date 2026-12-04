/* =====================================================================
 *  app.js — a small single-page app with hash routing:
 *     #/                        home
 *     #/c/<category>            category page (e.g. #/c/arduino)
 *     #/c/<category>/<sub>      subcategory page (e.g. #/c/arduino/tutorials)
 *     #/i/<item-id>             material page
 *     #/search?q=&tag=&cat=&sub=  search / browse everything
 *     #/add                     "Add material" code generator
 *  No build step, no dependencies. You normally never need to edit this
 *  file — content lives in data/site.js and data/materials/*.js
 * ===================================================================== */
(() => {
  "use strict";

  const SITE = Object.assign(
    {
      title: "Library",
      logo: "µ",
      tagline: "",
      footer: "",
      categories: [],
      subcategories: [],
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
  const catById = (id) =>
    CATEGORIES.find((c) => c.id === id) ||
    { id, name: id, icon: "📦", color: "#888888", description: "", boards: [] };

  // Subcategories: shared list from SITE.subcategories (a category may override with its own).
  const normSub = (s) =>
    typeof s === "string" ? { id: slugify(s), name: s, icon: "📂", description: "" } : Object.assign({ icon: "📂", description: "" }, s);
  const subsFor = (cat) => (cat && cat.subcategories ? cat.subcategories : SITE.subcategories).map(normSub);
  const ALL_SUBS = []; // every subcategory used anywhere, without duplicates
  SITE.subcategories.concat(...CATEGORIES.map((c) => c.subcategories || [])).map(normSub).forEach((s) => {
    if (!ALL_SUBS.some((x) => x.id === s.id)) ALL_SUBS.push(s);
  });
  const subById = (id) => ALL_SUBS.find((s) => s.id === id) || { id: id || "", name: id || "Uncategorised", icon: "📦", description: "" };
  const findSubId = (cat, value) => {
    const v = String(value || "").trim().toLowerCase();
    if (!v) return "";
    const s = subsFor(cat).find((x) => x.id.toLowerCase() === v || x.name.toLowerCase() === v || slugify(x.name) === slugify(v));
    return s ? s.id : null;
  };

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
  const subUrl = (catId, subId) => `#/c/${encodeURIComponent(catId)}/${encodeURIComponent(subId)}`;
  const itemUrl = (m) => `#/i/${encodeURIComponent(m.id)}`;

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
      m.id = m.id ? String(m.id) : slugify(`${m.category}-${m.title}`);
      m.tags = toList(m.tags);
      m.boards = toList(m.boards || m.models);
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
          problems.push(`${src} loaded but did not add any materials. It probably has a typo (a missing comma, quote or bracket), or its addMaterials("…") id does not match "${categoryId}".`);
        }
        resolve(true);
      };
      s.onerror = () => {
        problems.push(`Could not load ${src}. Create this file or remove the category from data/site.js.`);
        resolve(false);
      };
      document.head.appendChild(s);
    });
  }

  function validate() {
    const seen = {};
    MATERIALS.forEach((m) => {
      const cat = CATEGORIES.find((c) => c.id === m.category);
      if (!cat) problems.push(`"${m.title}" uses category "${m.category}", which is not defined in data/site.js.`);

      const subId = findSubId(cat, m.subcategory);
      if (subId === null) {
        problems.push(`"${m.title}" uses subcategory "${m.subcategory}", which is not defined in data/site.js. Use one of: ${subsFor(cat).map((s) => s.id).join(", ")}.`);
        m.sub = slugify(m.subcategory);
      } else if (subId === "") {
        problems.push(`"${m.title}" has no subcategory. Add e.g. subcategory: "software".`);
        m.sub = "";
      } else {
        m.sub = subId;
      }

      if (seen[m.id]) {
        problems.push(`Duplicate id "${m.id}" ("${m.title}"). Give each item a unique id.`);
        let k = 2;
        while (seen[`${m.id}-${k}`]) k++;
        m.id = `${m.id}-${k}`;
      }
      seen[m.id] = true;
      m._hay = [
        m.title, m.description, m.topic, subById(m.sub).name, catById(m.category).name,
        m.tags.join(" "), m.boards.join(" "), m.author, m.difficulty, m.version,
      ].join(" ").toLowerCase();
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Shared UI pieces                                                   */
  /* ------------------------------------------------------------------ */
  const catStyle = (cat) => `--accent:${esc(cat.color || "#888")}`;

  // Picture strip on top of a card: only for items with an image or a YouTube video.
  function thumb(m) {
    const yt = youtubeId(m.youtube);
    const img = m.image || (yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : "");
    if (!img) return "";
    return `<div class="card-thumb"><img src="${esc(safeUrl(img))}" alt="" loading="lazy">${yt ? '<span class="play">▶</span>' : ""}</div>`;
  }

  const subLine = (m) => [subById(m.sub).name, m.topic].filter(Boolean).map(esc).join(" · ");

  function card(m) {
    const cat = catById(m.category);
    return `
      <a class="card" href="${itemUrl(m)}" style="${catStyle(cat)}">
        ${thumb(m)}
        <div class="card-body">
          <div class="card-top">
            <span class="card-icon" aria-hidden="true">${esc(m.icon || subById(m.sub).icon)}</span>
            <div class="card-meta">
              <span class="badge cat">${esc(cat.icon)} ${esc(cat.name)}</span>
            ${isNew(m) ? '<span class="badge new">New</span>' : ""}
              ${m.featured ? '<span class="badge star" title="Featured">★</span>' : ""}
            </div>
          </div>
          <h3>${esc(m.title)}</h3>
          <div class="card-sub">${subLine(m)}</div>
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
      <a class="row" href="${itemUrl(m)}" style="${catStyle(cat)}">
        <span class="row-icon">${esc(m.icon || subById(m.sub).icon)}</span>
        <span class="row-main">
          <strong>${esc(m.title)}</strong>
          <span class="muted">${esc(m.description || "")}</span>
        </span>
        <span class="row-sub muted">${esc(cat.name)}<br>${subLine(m)}</span>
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

  // Tile used for categories and subcategories.
  const tile = ({ href, icon, name, description, count, style = "" }) => `
    <a class="cat-card${count ? "" : " is-empty"}" href="${href}" style="${style}">
      <span class="cat-icon">${esc(icon)}</span>
      <span class="cat-text">
        <strong>${esc(name)}</strong>
        <span>${esc(description || "")}</span>
      </span>
      <span class="cat-count">${count}</span>
    </a>`;

  /* ------------------------------------------------------------------ */
  /*  Filterable list (used by category, subcategory and search pages)   */
  /* ------------------------------------------------------------------ */
  function browser(items, opts) {
    const state = {
      q: opts.q || "",
      tag: opts.tag || "",
      cat: opts.cat || "",
      sub: opts.sub || "",
      topic: "",
      board: "",
      diff: "",
      sort: "newest",
      view: store.get("mm-view", "grid"),
    };
    const chipKey = opts.chipKey; // "sub" or "topic"
    const chips = opts.chips || [];
    const boards = unique((opts.boards || []).concat(...items.map((m) => m.boards)));
    const diffs = unique(SITE.difficulties.concat(items.map((m) => m.difficulty).filter(Boolean)));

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
            </select></label>
          <label class="field"><span class="sr">Subcategory</span>
            <select data-f="sub"><option value="">All subcategories</option>
              ${ALL_SUBS.map((s) => `<option value="${esc(s.id)}"${s.id === state.sub ? " selected" : ""}>${esc(s.icon)} ${esc(s.name)}</option>`).join("")}
            </select></label>` : ""}
          ${boards.length ? `
          <label class="field"><span class="sr">Board</span>
            <select data-f="board"><option value="">All boards</option>
              ${boards.map((x) => `<option>${esc(x)}</option>`).join("")}
            </select></label>` : ""}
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
        ${chips.length ? `
        <div class="chips">
          ${opts.chipsLabel ? `<span class="chips-label muted">${esc(opts.chipsLabel)}</span>` : ""}
          <button type="button" class="chip active" data-chip="">All <span>${items.length}</span></button>
          ${chips.map((c) => `<button type="button" class="chip${c.count ? "" : " dim"}" data-chip="${esc(c.value)}">${esc(c.label)} <span>${c.count}</span></button>`).join("")}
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
          (!state.sub || m.sub === state.sub) &&
          (!state.topic || m.topic === state.topic) &&
          (!state.board || m.boards.includes(state.board) || m.boards.includes("Any")) &&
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
      if (chipKey) $$("[data-chip]", root).forEach((b) => b.classList.toggle("active", b.dataset.chip === state[chipKey]));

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
        const chip = e.target.closest("[data-chip]");
        const view = e.target.closest("[data-view]");
        if (chip && chipKey) { state[chipKey] = chip.dataset.chip; update(root); }
        if (view) { state.view = view.dataset.view; store.set("mm-view", state.view); update(root); }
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
    const countCat = (id) => MATERIALS.filter((m) => m.category === id).length;
    const countSub = (id) => MATERIALS.filter((m) => m.sub === id).length;

    return {
      title: "",
      html: `
        ${problemsBanner()}
        <section class="hero">
          <h1>${esc(SITE.title)}</h1>
          <p>${esc(SITE.tagline)}</p>
          <form class="hero-search" data-search-form>
            <input type="search" name="q" placeholder="Search Arduino, ESP32, STM32, Raspberry Pi, 8085…" aria-label="Search the library">
            <button class="btn primary" type="submit">Search</button>
          </form>
          <div class="stats">
            <div><strong>${MATERIALS.length}</strong><span>materials</span></div>
            <div><strong>${CATEGORIES.length}</strong><span>categories</span></div>
            <div><strong>${ALL_SUBS.length}</strong><span>subcategories</span></div>
            <div><strong>${Object.keys(tagCounts).length}</strong><span>tags</span></div>
          </div>
        </section>

        ${section("Categories", `
          <div class="cat-grid">
            ${CATEGORIES.map((c) => tile({
              href: `#/c/${esc(c.id)}`, icon: c.icon, name: c.name, description: c.description,
              count: countCat(c.id), style: catStyle(c),
            })).join("")}
          </div>`)}

        ${(SITE.tools || []).length ? section("Tools", `
          <div class="cat-grid">
            ${SITE.tools.map((t) => tile({ href: esc(safeUrl(t.url)), icon: t.icon || "🔧", name: t.name, description: t.description, count: "Open →" })).join("")}
          </div>`) : ""}

        ${section("Browse by type", `
          <div class="type-grid">
            ${ALL_SUBS.map((s) => `
              <a class="type-chip" href="#/search?sub=${encodeURIComponent(s.id)}">
                <span>${esc(s.icon)}</span> ${esc(s.name)} <b>${countSub(s.id)}</b>
              </a>`).join("")}
          </div>`)}

        ${featured.length ? section("⭐ Featured", grid(featured)) : ""}

        ${section("🆕 Recently added",
          recent.length
            ? grid(recent)
            : emptyState("Your library is empty", `Add your first material. See <code>ADDING_CONTENT.md</code>${SITE.showAddHelper ? ' or use the <a href="#/add">Add material</a> helper' : ""}.`),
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
    const subs = subsFor(cat);
    const count = (sid) => items.filter((m) => m.sub === sid).length;
    const b = browser(items, {
      chipKey: "sub",
      chips: subs.map((s) => ({ value: s.id, label: `${s.icon} ${s.name}`, count: count(s.id) })),
      boards: cat.boards,
      placeholder: `Filter ${cat.name}…`,
      emptyTitle: `No ${cat.name} materials yet`,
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
        <div style="${catStyle(cat)}">
          ${section("Subcategories", `
            <div class="cat-grid sub-grid">
              ${subs.map((s) => tile({ href: subUrl(cat.id, s.id), icon: s.icon, name: s.name, description: s.description, count: count(s.id) })).join("")}
            </div>`)}
          ${section(`All ${esc(cat.name)} materials`, b.html)}
        </div>`,
      after: (root) => b.bind($(".browser", root)),
    };
  }

  function pageSubcategory(catId, subId) {
    const cat = CATEGORIES.find((c) => c.id === catId);
    if (!cat) return pageNotFound();
    const sub = subsFor(cat).find((s) => s.id === subId);
    if (!sub) return pageNotFound();
    const items = MATERIALS.filter((m) => m.category === cat.id && m.sub === sub.id);
    const topics = unique(items.map((m) => m.topic).filter(Boolean)).sort();
    const b = browser(items, {
      chipKey: "topic",
      chipsLabel: "Topics:",
      chips: topics.map((t) => ({ value: t, label: t, count: items.filter((m) => m.topic === t).length })),
      boards: cat.boards,
      placeholder: `Filter ${cat.name} ${sub.name.toLowerCase()}…`,
      emptyTitle: `No ${cat.name} ${sub.name.toLowerCase()} yet`,
      emptyText: `Add items to <code>data/materials/${esc(cat.id)}.js</code> with <code>subcategory: "${esc(sub.id)}"</code>${SITE.showAddHelper ? `, or use the <a href="#/add?cat=${esc(cat.id)}&sub=${esc(sub.id)}">Add material</a> helper` : ""}.`,
    });
    const siblings = subsFor(cat);
    return {
      title: `${sub.name} · ${cat.name}`,
      navKey: `c/${cat.id}/${sub.id}`,
      html: `
        ${problemsBanner()}
        <div style="${catStyle(cat)}">
          <header class="page-head">
            <span class="page-icon">${esc(sub.icon)}</span>
            <div>
              <nav class="crumbs"><a href="#/">Home</a> / <a href="#/c/${esc(cat.id)}">${esc(cat.name)}</a> / ${esc(sub.name)}</nav>
              <h1>${esc(cat.name)} ${esc(sub.name)}</h1>
              <p class="muted">${esc(sub.description || "")}</p>
            </div>
          </header>
          <nav class="sub-tabs" aria-label="${esc(cat.name)} subcategories">
            ${siblings.map((s) => `<a href="${subUrl(cat.id, s.id)}"${s.id === sub.id ? ' class="active" aria-current="page"' : ""}>${esc(s.icon)} ${esc(s.name)}</a>`).join("")}
          </nav>
          ${b.html}
        </div>`,
      after: (root) => b.bind($(".browser", root)),
    };
  }

  function pageSearch(params) {
    const b = browser(MATERIALS, {
      q: params.get("q") || "",
      tag: params.get("tag") || "",
      cat: params.get("cat") || "",
      sub: params.get("sub") || "",
      showCategory: true,
      placeholder: "Search everything…",
      emptyTitle: "The library is empty",
      emptyText: "Add your first material. See <code>ADDING_CONTENT.md</code>.",
    });
    return {
      title: "Browse",
      html: `
        <header class="page-head">
          <span class="page-icon">🔎</span>
          <div>
            <nav class="crumbs"><a href="#/">Home</a> / Browse</nav>
            <h1>Browse all materials</h1>
            <p class="muted">Search and filter across every category and subcategory.</p>
          </div>
        </header>
        ${b.html}`,
      after: (root) => {
        b.bind($(".browser", root));
        if (params.get("q")) $('[data-f="q"]', root).focus();
      },
    };
  }

  function pageItem(id) {
    const m = MATERIALS.find((x) => x.id === id);
    if (!m) return pageNotFound();
    const cat = catById(m.category);
    const sub = subById(m.sub);
    const yt = youtubeId(m.youtube);

    const downloads = (m.file ? [{ label: m.fileLabel || `Download ${fileName(m.file)}`, file: m.file }] : []).concat(m.downloads);
    const links = (m.url ? [{ label: m.urlLabel || "Open website", url: m.url }] : []).concat(m.links);

    const actions = [
      ...downloads.map((d) =>
        `<a class="btn primary" href="${esc(safeUrl(d.file))}" download>⬇ ${esc(d.label || fileName(d.file))}</a>`),
      ...links.map((l, n) =>
        /^https?:/i.test(l.url)
          ? `<a class="btn ${downloads.length || n ? "" : "primary"}" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label || "Open link")} ↗</a>`
          : `<a class="btn ${downloads.length || n ? "" : "primary"}" href="${esc(safeUrl(l.url))}">${esc(l.label || "Open")} →</a>`),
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
      ["Subcategory", m.sub ? `<a href="${subUrl(cat.id, sub.id)}">${esc(sub.icon)} ${esc(sub.name)}</a>` : ""],
      ["Topic", esc(m.topic || "")],
      ["Version", esc(m.version || "")],
      ["Size", esc(m.size || "")],
      ["Difficulty", esc(m.difficulty || "")],
      ["Time", esc(m.duration || "")],
      ["Works with", m.boards.map(esc).join(", ")],
      ["Author", esc(m.author || "")],
      ["License", esc(m.license || "")],
      ["Added", esc(fmtDate(m.added))],
      ["Updated", esc(fmtDate(m.updated))],
    ].filter(([, v]) => v);

    const related = MATERIALS
      .filter((x) => x !== m)
      .map((x) => {
        const shared = x.tags.filter((t) => m.tags.includes(t)).length;
        const same = x.category === m.category;
        return {
          x,
          // other boards only count as related when they share 2+ tags
          score: same || shared >= 2
            ? (same ? 2 : 0) + (x.sub === m.sub ? 1 : 0) + (x.topic && x.topic === m.topic ? 2 : 0) + shared * 3
            : 0,
        };
      })
      .filter((r) => r.score > 1)
      .sort((a, b) => b.score - a.score || byNewest(a.x, b.x))
      .slice(0, 3)
      .map((r) => r.x);

    return {
      title: m.title,
      navKey: m.sub ? `c/${cat.id}/${m.sub}` : `c/${cat.id}`,
      html: `
        <article class="item" style="${catStyle(cat)}">
          <nav class="crumbs"><a href="#/">Home</a> / <a href="#/c/${esc(cat.id)}">${esc(cat.name)}</a>${m.sub ? ` / <a href="${subUrl(cat.id, sub.id)}">${esc(sub.name)}</a>` : ""}${m.topic ? ` / ${esc(m.topic)}` : ""}</nav>
          <header class="item-head">
            <span class="page-icon">${esc(m.icon || sub.icon)}</span>
            <div>
              <h1>${esc(m.title)}</h1>
              <div class="card-meta">
                <span class="badge cat">${esc(cat.icon)} ${esc(cat.name)}</span>
                ${m.sub ? `<span class="badge">${esc(sub.name)}</span>` : ""}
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
    const preSub = params.get("sub") || "";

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
            <label>Subcategory *
              <select name="subcategory" data-subs></select>
            </label>
            <label class="span2">Title *<input name="title" required placeholder="e.g. Arduino IDE"></label>
            <label class="span2">Topic (optional, groups items inside a subcategory)
              <input name="topic" list="topic-list" placeholder="e.g. Sensors, IDEs & Tools, GPIO & Electronics">
              <datalist id="topic-list"></datalist>
            </label>
            <label class="span2">Short description<input name="description" placeholder="One sentence shown on cards"></label>
            <label class="span2">Website / external link<input name="url" placeholder="https://…"></label>
            <label class="span2">Local file (put it in the files/ folder first)<input name="file" data-file placeholder="files/arduino/my-sketch/my-sketch.ino"></label>
            <label>YouTube link or ID<input name="youtube" placeholder="https://youtu.be/…"></label>
            <label>Local video file<input name="video" placeholder="files/…/clip.mp4"></label>
            <label>Image / thumbnail<input name="image" placeholder="files/…/photo.jpg"></label>
            <label>Tags (comma separated)<input name="tags" placeholder="sensors, i2c, beginner"></label>
            <label>Difficulty
              <select name="difficulty"><option value="">—</option>${SITE.difficulties.map((d) => `<option>${esc(d)}</option>`).join("")}</select>
            </label>
            <label>Version<input name="version" placeholder="e.g. 2.3.4"></label>
            <label>Size<input name="size" placeholder="e.g. 1.2 GB"></label>
            <label>Author<input name="author"></label>
            <label>License<input name="license" placeholder="e.g. MIT"></label>
            <label>Date added<input name="added" type="date" value="${iso}"></label>
            <fieldset class="span2"><legend>Works with</legend>
              <div class="checks" data-boards></div>
            </fieldset>
            <label class="span2 check"><input type="checkbox" name="featured"> Featured (shown on the home page)</label>
            <label class="span2">Content (optional, Markdown, great for tutorials)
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
      const subSel = $("[data-subs]", root);
      const boardsBox = $("[data-boards]", root);
      const topicList = $("#topic-list", root);
      const fileInput = $("[data-file]", root);

      const syncCategory = (keepSub) => {
        const cat = catById(form.elements.category.value);
        const current = keepSub || subSel.value;
        subSel.innerHTML = subsFor(cat).map((s) => `<option value="${esc(s.id)}"${s.id === current ? " selected" : ""}>${esc(s.icon)} ${esc(s.name)}</option>`).join("");
        boardsBox.innerHTML = (cat.boards || []).map((x) =>
          `<label class="check"><input type="checkbox" name="boards" value="${esc(x)}"> ${esc(x)}</label>`).join("") ||
          '<span class="muted small">No boards listed for this category (add them in data/site.js).</span>';
        fileInput.placeholder = `files/${cat.id}/…`;
      };

      const gen = () => {
        const f = new FormData(form);
        const get = (k) => String(f.get(k) || "").trim();
        const cat = get("category");
        const sub = get("subcategory");
        topicList.innerHTML = unique(MATERIALS.filter((m) => m.category === cat && m.sub === sub).map((m) => m.topic).filter(Boolean))
          .map((t) => `<option value="${esc(t)}">`).join("");

        const obj = {};
        const title = get("title");
        obj.id = slugify(title ? `${cat}-${title}` : "my-new-item");
        obj.title = title || "My new item";
        obj.subcategory = sub;
        [
          "topic", "description", "url", "file", "youtube", "video", "image",
          "difficulty", "version", "size", "author", "license",
        ].forEach((k) => { if (get(k)) obj[k] = k === "youtube" ? youtubeId(get(k)) || get(k) : get(k); });
        const tags = toList(get("tags"));
        if (tags.length) obj.tags = tags;
        const boards = f.getAll("boards");
        if (boards.length) obj.boards = boards;
        if (get("added")) obj.added = get("added");
        if (f.get("featured")) obj.featured = true;
        const content = String(f.get("content") || "").replace(/\r\n?/g, "\n").trim();
        if (content) obj.content = content;

        where.innerHTML = `Paste into <code>data/materials/${esc(cat)}.js</code>`;
        out.textContent = toJs(obj);
      };

      form.addEventListener("change", (e) => {
        if (e.target.name === "category") syncCategory();
        gen();
      });
      form.addEventListener("input", gen);
      syncCategory(preSub);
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
  // Sidebar state: the category the current page belongs to, the categories
  // the user has closed by clicking them, and the highlighted link.
  const nav = { cat: "", key: "", collapsed: new Set() };

  function renderSidebar() {
    const openCat = nav.collapsed.has(nav.cat) ? "" : nav.cat;
    const count = (id) => MATERIALS.filter((m) => m.category === id).length;
    const countSub = (cid, sid) => MATERIALS.filter((m) => m.category === cid && m.sub === sid).length;
    $("#sidebar").innerHTML = `
      <div class="nav-section">Library</div>
      <a href="#/" data-nav="">🏠 <span>Home</span></a>
      <a href="#/search" data-nav="search">🔎 <span>Browse all</span><b class="count">${MATERIALS.length}</b></a>
      <div class="nav-section">Categories</div>
      ${CATEGORIES.map((c) => `
        <a href="#/c/${esc(c.id)}" data-nav="c/${esc(c.id)}" data-cat="${esc(c.id)}" style="${catStyle(c)}"
           class="${c.id === openCat ? "open" : ""}" aria-expanded="${c.id === openCat}">
          ${esc(c.icon)} <span>${esc(c.name)}</span><b class="count">${count(c.id)}</b><i class="chev" aria-hidden="true">${c.id === openCat ? "▾" : "▸"}</i>
        </a>
        ${c.id === openCat ? `
        <div class="nav-sub" style="${catStyle(c)}">
          ${subsFor(c).map((s) => `
            <a href="${subUrl(c.id, s.id)}" data-nav="c/${esc(c.id)}/${esc(s.id)}">
              ${esc(s.icon)} <span>${esc(s.name)}</span><b class="count">${countSub(c.id, s.id)}</b>
            </a>`).join("")}
        </div>` : ""}`).join("")}
      ${(SITE.tools || []).length ? `
        <div class="nav-section">Tools</div>
        ${SITE.tools.map((t) => `<a href="${esc(safeUrl(t.url))}">${esc(t.icon || "🔧")} <span>${esc(t.name)}</span></a>`).join("")}` : ""}
      ${SITE.showAddHelper ? `
        <div class="nav-section">Manage</div>
        <a href="#/add" data-nav="add">➕ <span>Add material</span></a>` : ""}
    `;
    $$("#sidebar a").forEach((a) => a.classList.toggle("active", a.dataset.nav === nav.key));
  }

  // Clicking an open category closes it (and stays on the page);
  // clicking a closed one opens it and goes to the category page.
  function onSidebarClick(e) {
    const link = e.target.closest("a[data-cat]");
    if (!link) return;
    const id = link.dataset.cat;
    const isOpen = nav.cat === id && !nav.collapsed.has(id);
    if (isOpen) {
      e.preventDefault();
      nav.collapsed.add(id);
      renderSidebar();
      return;
    }
    nav.collapsed.delete(id);
    if (location.hash === link.getAttribute("href")) {
      e.preventDefault(); // already on this page: just reopen it
      nav.cat = id;
      renderSidebar();
    }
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
    let openCat = "";
    switch (parts[0]) {
      case undefined: page = pageHome(); break;
      case "c":
        openCat = parts[1];
        page = parts[2] ? pageSubcategory(parts[1], parts[2]) : pageCategory(parts[1]);
        break;
      case "i": {
        page = pageItem(parts[1]);
        const m = MATERIALS.find((x) => x.id === parts[1]);
        if (m) openCat = m.category;
        break;
      }
      case "search": page = pageSearch(params); break;
      case "add": page = pageAdd(params); break;
      default: page = pageNotFound();
    }
    const app = $("#app");
    app.innerHTML = page.html;
    if (page.after) page.after(app);
    document.title = page.title ? `${page.title} · ${SITE.title}` : SITE.title;

    nav.cat = openCat;
    nav.key = page.navKey != null ? page.navKey : parts.slice(0, 3).join("/");
    renderSidebar();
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

    // Sidebar category toggle
    $("#sidebar").addEventListener("click", onSidebarClick);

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
      store.set("mm-theme", next);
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
    $(".brand-mark").textContent = SITE.logo || "µ";
    $("#footer").textContent = SITE.footer || "";
    if (!window.SITE) problems.push("data/site.js could not be loaded.");

    await Promise.all(CATEGORIES.map((c) => loadScript(c.file || `data/materials/${c.id}.js`, c.id)));
    validate();
    bindGlobal();
    router();
  }

  boot();
})();
