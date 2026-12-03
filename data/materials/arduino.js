/* =====================================================================
 *  ARDUINO  —  category id: "arduino"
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
 *    id: "arduino-my-item",                 // unique across the whole site
 *    title: "My item",
 *    subcategory: "tutorials",
 *    topic: "Sensors",                      // optional
 *    description: "One sentence about it.",
 *    url: "https://example.com",        // a website / download page
 *    file: "files/arduino/…",               // OR a file you put in files/
 *    boards: ["Arduino Uno R4", "Arduino Nano"],
 *    tags: ["example"],
 *    added: "2026-12-03",               // YYYY-MM-DD
 *  },
 *
 *  All fields except `title` and `subcategory` are optional.
 *  Full list of fields: ADDING_CONTENT.md
 * ===================================================================== */

addMaterials("arduino", [
  // ───────────── SOFTWARE ─────────────
  {
    id: "arduino-ide",
    title: "Arduino IDE",
    subcategory: "software",
    topic: "IDEs & Tools",
    description:
      "The official editor for writing, compiling and uploading sketches to Arduino and many compatible boards.",
    url: "https://www.arduino.cc/en/software",
    urlLabel: "Download Arduino IDE",
    boards: ["Any"],
    tags: ["ide", "official", "setup"],
    difficulty: "Beginner",
    added: "2026-12-03",
    featured: true,
  },

  // ───────────── DOCUMENTATION ─────────────
  {
    id: "arduino-docs",
    title: "Arduino Documentation",
    subcategory: "documentation",
    topic: "Official Docs",
    description:
      "Official hardware pages, pinouts, datasheets, the language reference and tutorials for every Arduino board.",
    url: "https://docs.arduino.cc/",
    boards: ["Any"],
    tags: ["official", "reference", "pinout"],
    added: "2026-12-03",
  },

  // ───────────── GAMES ─────────────
  // (none yet)

  // ───────────── FILES ─────────────
  {
    id: "arduino-blink-sketch",
    title: "blink.ino — Blink sketch",
    subcategory: "files",
    topic: "Sketches",
    description: "The classic first sketch: blinks the board's built-in LED once per second.",
    icon: "💡",
    file: "files/arduino/blink/blink.ino",
    size: "1 KB",
    boards: ["Any"],
    tags: ["sketch", "led", "beginner"],
    added: "2026-12-03",
  },

  // ───────────── TUTORIALS ─────────────
  {
    id: "arduino-first-sketch",
    title: "Your first Arduino sketch",
    subcategory: "tutorials",
    topic: "Getting Started",
    description: "Install the IDE, connect a board and upload the Blink sketch in about 10 minutes.",
    icon: "🚀",
    boards: ["Any"],
    tags: ["beginner", "ide", "led", "sketch"],
    difficulty: "Beginner",
    duration: "10 minutes",
    added: "2026-12-03",
    content: `
      ## Step 1 — Install the IDE
      Download and install the [Arduino IDE](#/i/arduino-ide).

      ## Step 2 — Connect your board
      1. Plug the board in with a USB cable that carries **data** (some cables are charge-only).
      2. In the IDE, open the board/port menu at the top and pick your board and its port.

      ## Step 3 — Write the sketch
      \`\`\`cpp
      void setup() {
        pinMode(LED_BUILTIN, OUTPUT);
      }

      void loop() {
        digitalWrite(LED_BUILTIN, HIGH);
        delay(1000);
        digitalWrite(LED_BUILTIN, LOW);
        delay(1000);
      }
      \`\`\`

      ## Step 4 — Upload
      Click the **Upload** (→) button. When it says *Done uploading*, the on-board LED blinks once per second.

      > **Tip:** Change both \`delay(1000)\` values to \`delay(200)\` and upload again to see it blink faster.

      You can also download the ready-made [blink.ino](#/i/arduino-blink-sketch).
    `,
  },

  // ───────────── VIDEOS ─────────────
  // (none yet)

  // ───────────── PROJECTS ─────────────
  // (none yet)

  // ───────────── OTHER MATERIALS ─────────────
  // (none yet)
]);
