/* =====================================================================
 *  RADXA BOARDS  —  category id: "radxa"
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
 *    id: "radxa-my-item",                 // unique across the whole site
 *    title: "My item",
 *    subcategory: "tutorials",
 *    topic: "Operating Systems",                      // optional
 *    description: "One sentence about it.",
 *    url: "https://example.com",        // a website / download page
 *    file: "files/radxa/…",               // OR a file you put in files/
 *    boards: ["ROCK 5B"],
 *    tags: ["example"],
 *    added: "2026-12-03",               // YYYY-MM-DD
 *  },
 *
 *  All fields except `title` and `subcategory` are optional.
 *  Full list of fields: ADDING_CONTENT.md
 * ===================================================================== */

addMaterials("radxa", [
  // ───────────── SOFTWARE ─────────────
  // (none yet — e.g. OS images)

  // ───────────── DOCUMENTATION ─────────────
  {
    id: "radxa-docs",
    title: "Radxa Documentation",
    subcategory: "documentation",
    topic: "Official Docs",
    description:
      "Official docs for every Radxa board: getting started, OS images, hardware interfaces, pinouts and accessories.",
    url: "https://docs.radxa.com/",
    boards: ["Any"],
    tags: ["official", "reference", "setup"],
    added: "2026-12-03",
    featured: true,
  },

  // ───────────── GAMES ─────────────
  // (none yet)

  // ───────────── FILES ─────────────
  // (none yet)

  // ───────────── TUTORIALS ─────────────
  // (none yet)

  // ───────────── VIDEOS ─────────────
  // (none yet)

  // ───────────── PROJECTS ─────────────
  // (none yet)

  // ───────────── OTHER MATERIALS ─────────────
  // (none yet)
]);
