/* =====================================================================
 *  STM32  —  category id: "stm32"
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
 *    id: "stm32-my-item",               // unique across the whole site
 *    title: "My item",
 *    subcategory: "tutorials",
 *    topic: "Timers & PWM",             // optional
 *    description: "One sentence about it.",
 *    url: "https://example.com",        // a website / download page
 *    file: "files/stm32/…",             // OR a file you put in files/
 *    boards: ["Blue Pill (F103C8)", "Nucleo-64"],
 *    tags: ["example"],
 *    added: "2026-12-03",               // YYYY-MM-DD
 *  },
 *
 *  All fields except `title` and `subcategory` are optional.
 *  Full list of fields: ADDING_CONTENT.md
 * ===================================================================== */

addMaterials("stm32", [
  // ───────────── SOFTWARE ─────────────
  {
    id: "stm32cubeide",
    title: "STM32CubeIDE",
    subcategory: "software",
    topic: "IDEs & Tools",
    description:
      "ST's free all-in-one IDE: graphical pin and clock configuration (CubeMX), code generation, compiler and debugger.",
    url: "https://www.st.com/en/development-tools/stm32cubeide.html",
    urlLabel: "Download STM32CubeIDE",
    boards: ["Any"],
    tags: ["ide", "official", "hal", "debugging"],
    difficulty: "Intermediate",
    added: "2026-12-03",
    featured: true,
  },
  {
    id: "stm32cubeprogrammer",
    title: "STM32CubeProgrammer",
    subcategory: "software",
    topic: "IDEs & Tools",
    description:
      "Flash and erase STM32 chips over ST-LINK (SWD), USB DFU or UART. The Arduino IDE also uses it to upload.",
    url: "https://www.st.com/en/development-tools/stm32cubeprog.html",
    boards: ["Any"],
    tags: ["flashing", "st-link", "official"],
    added: "2026-12-03",
  },
  {
    id: "stm32duino-core",
    title: "STM32duino (Arduino core for STM32)",
    subcategory: "software",
    topic: "Frameworks",
    description:
      "The official Arduino core from STMicroelectronics. Program Blue Pill, Black Pill, Nucleo and Discovery boards from the Arduino IDE.",
    url: "https://github.com/stm32duino/Arduino_Core_STM32",
    urlLabel: "GitHub repository",
    boards: ["Any"],
    tags: ["arduino", "official"],
    difficulty: "Beginner",
    added: "2026-12-03",
  },

  // ───────────── DOCUMENTATION ─────────────
  {
    id: "stm32-mcu-wiki",
    title: "STM32 MCU wiki",
    subcategory: "documentation",
    topic: "Official Docs",
    description:
      "ST's official wiki: getting-started guides, peripheral how-tos, and tips for the STM32Cube tools and HAL.",
    url: "https://wiki.st.com/stm32mcu/",
    boards: ["Any"],
    tags: ["official", "reference", "hal"],
    added: "2026-12-03",
  },

  // ───────────── GAMES ─────────────
  // (none yet)

  // ───────────── FILES ─────────────
  {
    id: "stm32-bluepill-blink-sketch",
    title: "bluepill_blink.ino — Blue Pill blink sketch",
    subcategory: "files",
    topic: "Sketches",
    description: "Blinks the Blue Pill's on-board LED on PC13 (which is active-low) once per second.",
    icon: "💡",
    file: "files/stm32/bluepill_blink/bluepill_blink.ino",
    size: "1 KB",
    boards: ["Blue Pill (F103C8)"],
    tags: ["sketch", "led", "beginner", "arduino"],
    added: "2026-12-03",
  },

  // ───────────── TUTORIALS ─────────────
  {
    id: "stm32-bluepill-arduino-blink",
    title: "Program a Blue Pill with the Arduino IDE",
    subcategory: "tutorials",
    topic: "Getting Started",
    description:
      "Install STM32duino, wire an ST-LINK programmer to an STM32F103 Blue Pill and upload your first blink sketch.",
    icon: "🚀",
    boards: ["Blue Pill (F103C8)"],
    tags: ["beginner", "arduino", "st-link", "led"],
    difficulty: "Beginner",
    duration: "30 minutes",
    added: "2026-12-03",
    content: `
      ## What you need
      - An STM32F103C8 "Blue Pill" board
      - An ST-LINK V2 programmer (or the ST-LINK built into a Nucleo board)
      - 4 jumper wires
      - The [Arduino IDE](#/i/arduino-ide) and [STM32CubeProgrammer](#/i/stm32cubeprogrammer) installed

      ## Step 1 — Install the STM32 core
      1. Open the [STM32duino repository](#/i/stm32duino-core) and copy the **Boards Manager URL** from its README.
      2. In the Arduino IDE open **File → Preferences** and paste it into **Additional boards manager URLs**.
      3. Open **Boards Manager**, search for **STM32 MCU based boards** and click **Install**.

      ## Step 2 — Wire the ST-LINK
      | ST-LINK | Blue Pill (4-pin SWD header) |
      |---|---|
      | 3.3V | 3.3 |
      | GND | GND |
      | SWDIO | DIO |
      | SWCLK | DCLK / CLK |

      > **Warning:** Don't power the Blue Pill from USB and from the ST-LINK's 3.3 V at the same time.

      ## Step 3 — Choose the board settings
      | Menu | Setting |
      |---|---|
      | Tools → Board | Generic STM32F1 series |
      | Tools → Board part number | BluePill F103C8 |
      | Tools → Upload method | STM32CubeProgrammer (SWD) |

      ## Step 4 — Upload the sketch
      \`\`\`cpp
      void setup() {
        pinMode(PC13, OUTPUT);
      }

      void loop() {
        digitalWrite(PC13, LOW);   // the LED is active-low: LOW = on
        delay(500);
        digitalWrite(PC13, HIGH);  // HIGH = off
        delay(500);
      }
      \`\`\`

      Click **Upload**. The green LED next to the reset button blinks once per second.

      ## Troubleshooting
      - **"No STM32 target found"**: check the four wires. Then hold **RESET** on the Blue Pill and release it just as the upload starts.
      - **Upload works but nothing blinks**: check that the board part number is **BluePill F103C8**.

      Download the ready-made [bluepill_blink.ino](#/i/stm32-bluepill-blink-sketch).
    `,
  },

  // ───────────── VIDEOS ─────────────
  // (none yet)

  // ───────────── PROJECTS ─────────────
  // (none yet)

  // ───────────── OTHER MATERIALS ─────────────
  // (none yet)
]);
