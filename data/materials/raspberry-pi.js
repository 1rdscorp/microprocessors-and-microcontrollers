/* =====================================================================
 *  RASPBERRY PI  —  category id: "raspberry-pi"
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
 *    id: "rpi-my-item",                 // unique across the whole site
 *    title: "My item",
 *    subcategory: "software",
 *    topic: "Utilities",                // optional
 *    description: "One sentence about it.",
 *    url: "https://example.com",        // a website / download page
 *    file: "files/raspberry-pi/…",      // OR a file you put in files/
 *    boards: ["Raspberry Pi 5", "Raspberry Pi 4"],
 *    tags: ["tool"],
 *    added: "2026-12-03",               // YYYY-MM-DD
 *  },
 *
 *  All fields except `title` and `subcategory` are optional.
 *  Full list of fields: ADDING_CONTENT.md
 * ===================================================================== */

addMaterials("raspberry-pi", [
  // ───────────── SOFTWARE ─────────────
  {
    id: "raspberry-pi-imager",
    title: "Raspberry Pi Imager",
    subcategory: "software",
    topic: "Utilities",
    description:
      "The official tool for writing Raspberry Pi OS (and other systems) to a microSD card or USB drive, with built-in Wi-Fi, SSH and user setup.",
    url: "https://www.raspberrypi.com/software/",
    urlLabel: "Download Imager",
    boards: ["Any"],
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
    subcategory: "software",
    topic: "Operating Systems",
    description:
      "The official Debian-based operating system for Raspberry Pi computers. Available with desktop, full, or Lite (no desktop) editions.",
    url: "https://www.raspberrypi.com/software/operating-systems/",
    urlLabel: "All OS downloads",
    boards: ["Raspberry Pi 5", "Raspberry Pi 500", "Raspberry Pi 4", "Raspberry Pi 400", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
    tags: ["os", "debian", "linux"],
    added: "2026-12-03",
    featured: true,
  },
  {
    id: "thonny",
    title: "Thonny Python IDE",
    subcategory: "software",
    topic: "Development",
    description:
      "A beginner-friendly Python editor. Comes pre-installed on Raspberry Pi OS and can also program a Raspberry Pi Pico with MicroPython.",
    url: "https://thonny.org/",
    boards: ["Any"],
    tags: ["python", "ide", "beginner", "micropython"],
    difficulty: "Beginner",
    added: "2026-12-01",
  },

  // ───────────── DOCUMENTATION ─────────────
  {
    id: "official-documentation",
    title: "Official Raspberry Pi Documentation",
    subcategory: "documentation",
    topic: "Official Docs",
    description:
      "The complete official docs: getting started, configuration, the OS, hardware, cameras, Pico microcontrollers and more.",
    url: "https://www.raspberrypi.com/documentation/",
    boards: ["Any"],
    tags: ["official", "reference"],
    added: "2026-12-03",
    featured: true,
  },
  {
    id: "config-txt-reference",
    title: "config.txt reference",
    subcategory: "documentation",
    topic: "Configuration",
    description:
      "Every option you can set in the boot config file: display, overclocking, overlays, interfaces and more.",
    url: "https://www.raspberrypi.com/documentation/computers/config_txt.html",
    boards: ["Any"],
    tags: ["config", "boot", "reference"],
    difficulty: "Intermediate",
    added: "2026-12-02",
  },
  {
    id: "gpio-pinout",
    title: "GPIO pinout (pinout.xyz)",
    subcategory: "documentation",
    topic: "Pinouts & Reference",
    description:
      "Interactive map of the 40-pin GPIO header showing power, ground, I²C, SPI, UART and PWM pins.",
    url: "https://pinout.xyz/",
    boards: ["Raspberry Pi 5", "Raspberry Pi 4", "Raspberry Pi 3", "Raspberry Pi Zero 2 W", "Raspberry Pi Zero"],
    tags: ["gpio", "pinout", "electronics"],
    added: "2026-12-02",
  },
  {
    id: "linux-command-cheat-sheet",
    title: "Linux command cheat sheet",
    subcategory: "documentation",
    topic: "Cheat Sheets",
    description: "The terminal commands I use most on the Pi, all on one page.",
    icon: "⌨️",
    boards: ["Any"],
    tags: ["linux", "terminal", "cheat-sheet"],
    difficulty: "Beginner",
    added: "2026-11-28",
    content: `
      ## System
      | Command | What it does |
      |---|---|
      | \`sudo apt update && sudo apt full-upgrade\` | Update all software |
      | \`sudo raspi-config\` | Configuration tool |
      | \`vcgencmd measure_temp\` | CPU temperature |
      | \`df -h\` | Free disk space |
      | \`free -h\` | Memory usage |
      | \`htop\` | Live process viewer |
      | \`sudo reboot\` / \`sudo poweroff\` | Restart / shut down |

      ## Files
      | Command | What it does |
      |---|---|
      | \`ls -la\` | List files (including hidden) |
      | \`cd ~/folder\` | Change directory |
      | \`cp a b\` / \`mv a b\` | Copy / move |
      | \`nano file.txt\` | Edit a file |
      | \`chmod +x script.sh\` | Make a script executable |

      ## Network
      | Command | What it does |
      |---|---|
      | \`hostname -I\` | Show the Pi's IP address |
      | \`ping -c 4 raspberrypi.com\` | Test the connection |
      | \`ssh pi@raspberrypi.local\` | Log in from another computer |
    `,
  },

  // ───────────── GAMES ─────────────
  {
    id: "reaction-game",
    title: "Reaction Timer (LED + button)",
    subcategory: "games",
    topic: "Hardware Games",
    description:
      "A two-minute Python game: wait for the LED to light up, then hit the button as fast as you can. Uses gpiozero.",
    icon: "⚡",
    file: "files/raspberry-pi/games/reaction_game.py",
    boards: ["Raspberry Pi 5", "Raspberry Pi 4", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
    tags: ["python", "gpio", "gpiozero", "beginner"],
    difficulty: "Beginner",
    added: "2026-12-03",
    content: `
      ## You need
      - 1 × LED and a 330 Ω resistor
      - 1 × push button
      - Jumper wires and a breadboard

      ## Wiring
      | Part | Pi pin |
      |---|---|
      | LED (long leg, via resistor) | GPIO 17 |
      | Button | GPIO 2 |
      | LED short leg & other button leg | GND |

      ## Run it
      \`\`\`bash
      python3 reaction_game.py
      \`\`\`
    `,
  },
  {
    id: "retropie",
    title: "RetroPie",
    subcategory: "games",
    topic: "Retro & Emulation",
    description:
      "Turn your Raspberry Pi into a retro-gaming console with EmulationStation and dozens of emulators.",
    url: "https://retropie.org.uk/",
    boards: ["Raspberry Pi 4", "Raspberry Pi 400", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
    tags: ["emulation", "retro", "console"],
    difficulty: "Intermediate",
    added: "2026-11-30",
  },

  // ───────────── FILES ─────────────
  {
    id: "blink-py",
    title: "blink.py — LED blink script",
    subcategory: "files",
    topic: "Scripts",
    description: "The classic first GPIO program: blink an LED on GPIO 17 using gpiozero.",
    icon: "🐍",
    file: "files/raspberry-pi/scripts/blink.py",
    size: "1 KB",
    boards: ["Raspberry Pi 5", "Raspberry Pi 4", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
    tags: ["python", "gpio", "gpiozero"],
    added: "2026-12-03",
  },
  {
    id: "pi-status-sh",
    title: "pi-status.sh — system health check",
    subcategory: "files",
    topic: "Scripts",
    description:
      "Prints temperature, throttling state, CPU load, memory, disk space and IP address in one go.",
    icon: "🩺",
    file: "files/raspberry-pi/scripts/pi-status.sh",
    size: "1 KB",
    boards: ["Any"],
    tags: ["bash", "monitoring", "terminal"],
    added: "2026-12-02",
    content: `
      ## Usage
      \`\`\`bash
      chmod +x pi-status.sh
      ./pi-status.sh
      \`\`\`
    `,
  },

  // ───────────── TUTORIALS ─────────────
  {
    id: "first-time-setup",
    title: "Set up your Raspberry Pi for the first time",
    subcategory: "tutorials",
    topic: "Getting Started",
    description:
      "From an empty microSD card to a working desktop: flashing the OS, first boot, updates and enabling SSH.",
    contentFile: "content/raspberry-pi/first-time-setup.md",
    boards: ["Raspberry Pi 5", "Raspberry Pi 4", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
    tags: ["setup", "beginner", "os", "ssh"],
    difficulty: "Beginner",
    duration: "30 minutes",
    added: "2026-12-03",
    featured: true,
  },
  {
    id: "blink-an-led",
    title: "Blink an LED with Python",
    subcategory: "tutorials",
    topic: "GPIO & Electronics",
    description:
      "Wire an LED to the GPIO header and make it blink with five lines of Python. Your first physical computing project.",
    icon: "💡",
    boards: ["Raspberry Pi 5", "Raspberry Pi 4", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
    tags: ["gpio", "python", "gpiozero", "beginner", "electronics"],
    difficulty: "Beginner",
    duration: "15 minutes",
    added: "2026-12-02",
    content: `
      ## What you need
      - A Raspberry Pi with Raspberry Pi OS
      - 1 × LED, 1 × 330 Ω resistor
      - 2 × jumper wires and a breadboard

      ## Step 1 — Wire it up
      1. Connect **GPIO 17** (physical pin 11) to the resistor.
      2. Connect the resistor to the LED's **long leg** (+).
      3. Connect the LED's **short leg** (−) to a **GND** pin (e.g. pin 9).

      > **Tip:** Not sure which pin is which? See the [GPIO pinout](#/i/gpio-pinout).

      ## Step 2 — Write the code
      Open **Thonny** and type:

      \`\`\`python
      from gpiozero import LED
      from time import sleep

      led = LED(17)

      while True:
          led.on()
          sleep(0.5)
          led.off()
          sleep(0.5)
      \`\`\`

      ## Step 3 — Run it
      Click **Run**. The LED should blink every half second. Press **Stop** to end.

      ## Next steps
      - Download the ready-made [blink.py](#/i/blink-py) script.
      - Try the [Reaction Timer game](#/i/reaction-game).
    `,
  },

  // ───────────── VIDEOS ─────────────
  {
    id: "raspberry-pi-youtube",
    title: "Raspberry Pi official YouTube channel",
    subcategory: "videos",
    topic: "Talks & Livestreams",
    description:
      "Product launches, how-to videos and project showcases from Raspberry Pi. Add your favourite videos from it to this library.",
    url: "https://www.youtube.com/@raspberrypi",
    urlLabel: "Open channel",
    author: "Raspberry Pi",
    boards: ["Any"],
    tags: ["official", "youtube"],
    added: "2026-12-01",
  },

  // ───────────── PROJECTS ─────────────
  // (none yet)

  // ───────────── OTHER MATERIALS ─────────────
  {
    id: "the-magpi",
    title: "The MagPi magazine",
    subcategory: "other",
    topic: "Books & Magazines",
    description:
      "The official Raspberry Pi magazine, full of projects, tutorials and reviews. Every issue can be downloaded as a free PDF.",
    url: "https://magpi.raspberrypi.com/",
    icon: "📰",
    boards: ["Any"],
    tags: ["magazine", "pdf", "projects", "official"],
    added: "2026-11-29",
  },
  {
    id: "raspberry-pi-forums",
    title: "Raspberry Pi Forums",
    subcategory: "other",
    topic: "Websites & Communities",
    description: "The official community forums, the best place to ask questions and get help.",
    url: "https://forums.raspberrypi.com/",
    icon: "💬",
    boards: ["Any"],
    tags: ["community", "help", "official"],
    added: "2026-11-29",
  },
]);
