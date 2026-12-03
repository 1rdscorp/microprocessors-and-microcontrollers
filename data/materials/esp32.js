/* =====================================================================
 *  ESP32  —  category id: "esp32"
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
 *    id: "esp32-my-item",                 // unique across the whole site
 *    title: "My item",
 *    subcategory: "tutorials",
 *    topic: "Wi-Fi",                      // optional
 *    description: "One sentence about it.",
 *    url: "https://example.com",        // a website / download page
 *    file: "files/esp32/…",               // OR a file you put in files/
 *    boards: ["ESP32", "ESP32-S3"],
 *    tags: ["example"],
 *    added: "2026-12-03",               // YYYY-MM-DD
 *  },
 *
 *  All fields except `title` and `subcategory` are optional.
 *  Full list of fields: ADDING_CONTENT.md
 * ===================================================================== */

addMaterials("esp32", [
  // ───────────── SOFTWARE ─────────────
  {
    id: "esp32-arduino-core",
    title: "Arduino core for ESP32",
    subcategory: "software",
    topic: "Frameworks",
    description:
      "Espressif's official package for programming ESP32 chips from the Arduino IDE, with Wi-Fi, Bluetooth and more.",
    url: "https://github.com/espressif/arduino-esp32",
    urlLabel: "GitHub repository",
    boards: ["Any"],
    tags: ["arduino", "official", "wifi", "bluetooth"],
    added: "2026-12-03",
    featured: true,
  },
  {
    id: "esp32-micropython",
    title: "MicroPython firmware for ESP32",
    subcategory: "software",
    topic: "Firmware",
    description: "Run Python directly on the ESP32. Download the firmware for your chip and flash it.",
    url: "https://micropython.org/download/ESP32_GENERIC/",
    urlLabel: "Download firmware",
    boards: ["ESP32"],
    tags: ["micropython", "python", "firmware"],
    added: "2026-12-02",
  },

  // ───────────── DOCUMENTATION ─────────────
  {
    id: "esp-idf-docs",
    title: "ESP-IDF Programming Guide",
    subcategory: "documentation",
    topic: "Official Docs",
    description:
      "The official Espressif IoT Development Framework docs: getting started, API reference, hardware guides.",
    url: "https://docs.espressif.com/projects/esp-idf/en/latest/",
    boards: ["Any"],
    tags: ["official", "esp-idf", "reference"],
    difficulty: "Intermediate",
    added: "2026-12-03",
  },

  // ───────────── GAMES ─────────────
  // (none yet)

  // ───────────── FILES ─────────────
  // (none yet)

  // ───────────── TUTORIALS ─────────────
  {
    id: "esp32-wifi-scan",
    title: "Scan for Wi-Fi networks with an ESP32",
    subcategory: "tutorials",
    topic: "Wi-Fi",
    description: "Use the Arduino core to list nearby Wi-Fi networks and their signal strength in the Serial Monitor.",
    icon: "📡",
    boards: ["ESP32", "ESP32-S2", "ESP32-S3", "ESP32-C3", "ESP32-C6"],
    tags: ["wifi", "arduino", "beginner"],
    difficulty: "Beginner",
    duration: "15 minutes",
    added: "2026-12-03",
    content: `
      ## Before you start
      Install the [Arduino core for ESP32](#/i/esp32-arduino-core) in the Arduino IDE
      (**Boards Manager → search "esp32" → Install**), then select your board and port.

      ## The sketch
      \`\`\`cpp
      #include <WiFi.h>

      void setup() {
        Serial.begin(115200);
        WiFi.mode(WIFI_STA);
        WiFi.disconnect();
        delay(100);
      }

      void loop() {
        Serial.println("Scanning...");
        int n = WiFi.scanNetworks();
        for (int i = 0; i < n; i++) {
          Serial.printf("%2d  %-32s  %4d dBm\\n", i + 1, WiFi.SSID(i).c_str(), WiFi.RSSI(i));
        }
        Serial.println();
        delay(5000);
      }
      \`\`\`

      ## Run it
      1. Upload the sketch.
      2. Open **Tools → Serial Monitor** and set the speed to **115200**.
      3. A list of networks appears every 5 seconds. Values closer to 0 dBm mean a stronger signal.

      > **Upload fails?** Hold the **BOOT** button while the upload starts, then release it.
    `,
  },

  // ───────────── VIDEOS ─────────────
  // (none yet)

  // ───────────── PROJECTS ─────────────
  // (none yet)

  // ───────────── OTHER MATERIALS ─────────────
  // (none yet)
]);
