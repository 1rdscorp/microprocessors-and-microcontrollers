/* =====================================================================
 *  SOFTWARE  —  category id: "software"
 * ---------------------------------------------------------------------
 *  Add one { … } block per item inside the [ … ] list below.
 *  Copy this template (remove the // at the start of each line):
 *
 *  {
 *    id: "my-app",                     // unique, lowercase, no spaces
 *    title: "My App",
 *    subcategory: "Utilities",         // see data/site.js for the list
 *    description: "One sentence about it.",
 *    url: "https://example.com",       // website / download page
 *    file: "files/software/my-app.deb",// OR a file you put in files/
 *    version: "1.0.0",
 *    size: "12 MB",
 *    models: ["Raspberry Pi 5", "Raspberry Pi 4"],
 *    tags: ["tool", "gui"],
 *    added: "2026-12-03",              // YYYY-MM-DD
 *    featured: false,
 *  },
 *
 *  All fields except `title` are optional. Full list: ADDING_CONTENT.md
 * ===================================================================== */

addMaterials("software", [
  {
    id: "raspberry-pi-imager",
    title: "Raspberry Pi Imager",
    subcategory: "Utilities",
    description:
      "The official tool for writing Raspberry Pi OS (and other systems) to a microSD card or USB drive, with built-in Wi-Fi, SSH and user setup.",
    url: "https://www.raspberrypi.com/software/",
    urlLabel: "Download Imager",
    models: ["Any"],
    tags: ["setup", "os", "sd-card"],
    added: "2026-12-03",
    featured: true,
    content: `
      ## What it does
      Imager downloads an operating system and writes it to your SD card in one step.

      ## Tips
      - Press **Edit settings** (or **Ctrl + Shift + X** in older versions) to preset the hostname, Wi-Fi, username and SSH.
      - Choose **Raspberry Pi OS (64-bit)** for a Pi 3, 4, 5 or 500.
      - Use **Erase** to format a card back to FAT32.
    `,
  },
  {
    id: "raspberry-pi-os",
    title: "Raspberry Pi OS",
    subcategory: "Operating Systems",
    description:
      "The official Debian-based operating system for Raspberry Pi computers. Available with desktop, full, or Lite (no desktop) editions.",
    url: "https://www.raspberrypi.com/software/operating-systems/",
    urlLabel: "All OS downloads",
    models: ["Raspberry Pi 5", "Raspberry Pi 500", "Raspberry Pi 4", "Raspberry Pi 400", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
    tags: ["os", "debian", "linux"],
    added: "2026-12-03",
    featured: true,
  },
  {
    id: "thonny",
    title: "Thonny Python IDE",
    subcategory: "Development",
    description:
      "A beginner-friendly Python editor. Comes pre-installed on Raspberry Pi OS and can also program a Raspberry Pi Pico with MicroPython.",
    url: "https://thonny.org/",
    models: ["Any"],
    tags: ["python", "ide", "beginner", "micropython"],
    difficulty: "Beginner",
    added: "2026-12-01",
  },
]);
