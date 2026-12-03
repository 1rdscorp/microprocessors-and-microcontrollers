/* =====================================================================
 *  TEENSY MICROCONTROLLER  —  category id: "teensy"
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
 *    id: "teensy-my-item",                 // unique across the whole site
 *    title: "My item",
 *    subcategory: "tutorials",
 *    topic: "Audio",                      // optional
 *    description: "One sentence about it.",
 *    url: "https://example.com",        // a website / download page
 *    file: "files/teensy/…",               // OR a file you put in files/
 *    boards: ["Teensy 4.1", "Teensy 4.0"],
 *    tags: ["example"],
 *    added: "2026-12-03",               // YYYY-MM-DD
 *  },
 *
 *  All fields except `title` and `subcategory` are optional.
 *  Full list of fields: ADDING_CONTENT.md
 * ===================================================================== */

addMaterials("teensy", [
  // ───────────── SOFTWARE ─────────────
  {
    id: "teensyduino",
    title: "Teensyduino",
    subcategory: "software",
    topic: "IDEs & Tools",
    description:
      "PJRC's add-on that lets you program every Teensy board from the Arduino IDE. Includes the Teensy Loader and many libraries.",
    url: "https://www.pjrc.com/teensy/td_download.html",
    urlLabel: "Download / install guide",
    boards: ["Any"],
    tags: ["arduino", "ide", "official", "setup"],
    difficulty: "Beginner",
    added: "2026-12-03",
    featured: true,
  },

  // ───────────── DOCUMENTATION ─────────────
  {
    id: "teensy-41-reference",
    title: "Teensy 4.1 pinout and specifications",
    subcategory: "documentation",
    topic: "Pinouts & Reference",
    description:
      "The official product page with the pinout card, specs (600 MHz Cortex-M7), memory, Ethernet and SD card details.",
    url: "https://www.pjrc.com/store/teensy41.html",
    boards: ["Teensy 4.1"],
    tags: ["official", "pinout", "specs"],
    added: "2026-12-03",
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
