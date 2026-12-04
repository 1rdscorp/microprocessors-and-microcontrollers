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
    id: "rpi-8085-simulator",
    title: "8085 Simulator for Raspberry Pi",
    subcategory: "software",
    topic: "Simulators",
    description:
      "Run Intel 8085 programs on your Pi, in a desktop window or the terminal. Programs can light real LEDs and read real switches on the GPIO pins.",
    icon: "🧮",
    image: "files/raspberry-pi/sim8085/screenshot.png",
    file: "files/raspberry-pi/sim8085/sim8085.py",
    fileLabel: "Download sim8085.py",
    downloads: [
      { label: "README", file: "files/raspberry-pi/sim8085/README.md" },
      { label: "Tests", file: "files/raspberry-pi/sim8085/test_sim8085.py" },
    ],
    version: "1.0",
    size: "99 KB",
    boards: ["Raspberry Pi 5", "Raspberry Pi 500", "Raspberry Pi 4", "Raspberry Pi 400", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
    tags: ["8085", "simulator", "python", "gpio", "assembly", "leds"],
    difficulty: "Beginner",
    added: "2026-12-04",
    featured: true,
    content: `
      This program simulates an Intel 8085 microprocessor on a Raspberry Pi (or any computer with Python 3.7+).
      It is one file, with nothing extra to install on Raspberry Pi OS.

      - **Desktop window**: editor, assembler, registers, flags, memory, stack, listing with breakpoints,
        Run / Step / Stop / Reset, and four speeds, including **real 8085 speed (3 MHz)**.
      - **Terminal mode** for SSH: run a program, or step through it in a trainer-kit style monitor.
      - **GPIO**: 8085 programs can light **real LEDs** with \`OUT\`, read **real switches** with \`IN\`,
        and drive an LED from the **SOD** line with \`SIM\`.
      - All 246 instructions with correct flags and T-states, the same as the website's online simulator.
      - 12 built-in example programs, including an LED chaser and a switches-to-LEDs program for the GPIO.
      - Export Intel HEX files for EPROM programmers.

      ## Install

      \`\`\`bash
      mkdir -p ~/sim8085
      cd ~/sim8085
      wget https://1rdscorp.github.io/microprocessors-and-microcontrollers/files/raspberry-pi/sim8085/sim8085.py
      \`\`\`

      Raspberry Pi OS with desktop already includes Tkinter (for the window) and gpiozero (for the GPIO).
      On Raspberry Pi OS Lite, or if one is missing:

      \`\`\`bash
      sudo apt install python3-tk python3-gpiozero
      \`\`\`

      ## Use it

      | Command | What it does |
      |---|---|
      | \`python3 sim8085.py\` | open the window |
      | \`python3 sim8085.py gui myprog.asm\` | open a program in the window |
      | \`python3 sim8085.py gui --gpio\` | open the window with the GPIO pins connected |
      | \`python3 sim8085.py run myprog.asm\` | assemble and run in the terminal, then show registers and changed memory |
      | \`python3 sim8085.py run --example add8 --dump 2050:2053\` | run a built-in example and show memory |
      | \`python3 sim8085.py run myprog.asm --trace\` | print every instruction as it runs |
      | \`python3 sim8085.py debug myprog.asm\` | step-by-step monitor (works over SSH) |
      | \`python3 sim8085.py asm myprog.asm --ihex myprog.hex\` | show the listing and write an Intel HEX file |
      | \`python3 sim8085.py examples\` | list the examples |
      | \`python3 sim8085.py examples add8 > add8.asm\` | save an example to a file |

      Add \`--hex\` to read numbers without an \`H\` as hex (like trainer kits), and \`--speed real\` to run at 3 MHz.

      ### Window shortcuts

      F5 run · F10 step · F7 assemble · Esc stop · Ctrl+S save · Ctrl+O open

      ### Monitor commands (\`debug\`)

      | Command | |
      |---|---|
      | \`s [n]\` | step n instructions (Enter repeats) |
      | \`g\` | run until HLT, a breakpoint or Ctrl+C |
      | \`b 200C\` | set or remove a breakpoint |
      | \`m 2050\` / \`m 2050 = 35 4A\` | show / change memory |
      | \`x\` · \`set A 7F\` | show / change registers and flags |
      | \`l\` | listing around PC |
      | \`in 05 3C\` | value an \`IN 05H\` will read |
      | \`reset\` · \`q\` | reload the program · quit |

      ## GPIO wiring

      | 8085 | Bit | GPIO | Physical pin |
      |---|---|---|---|
      | \`OUT 01H\` → LED | 0 | GPIO17 | 11 |
      | | 1 | GPIO27 | 13 |
      | | 2 | GPIO22 | 15 |
      | | 3 | GPIO5 | 29 |
      | | 4 | GPIO6 | 31 |
      | | 5 | GPIO13 | 33 |
      | | 6 | GPIO19 | 35 |
      | | 7 | GPIO26 | 37 |
      | \`IN 00H\` ← switch | 0 | GPIO23 | 16 |
      | | 1 | GPIO24 | 18 |
      | | 2 | GPIO25 | 22 |
      | | 3 | GPIO12 | 32 |
      | | 4 | GPIO16 | 36 |
      | | 5 | GPIO20 | 38 |
      | | 6 | GPIO21 | 40 |
      | | 7 | GPIO4 | 7 |
      | SOD (\`SIM\`) → LED | | GPIO18 | 12 |

      - **LEDs:** GPIO pin → 330 Ω resistor → LED long leg; LED short leg → GND (e.g. pin 6, 9, 14, 20, 25, 30, 34 or 39).
      - **Switches:** GPIO pin → switch → GND. The internal pull-up is used, so a pressed switch reads as **1**.
      - Change the pins with \`--led-pins\`, \`--switch-pins\` and \`--sod-pin\`, and the ports with \`--out-port\` and \`--in-port\`.
      - Check that the pins are not used by a HAT or another program first.

      ## Speed

      *Full speed* runs as fast as possible. *Real 8085 (3 MHz)* paces the program like a real chip, so delay
      loops and LED patterns run at the right speed. A Raspberry Pi 5 should keep up with 3 MHz. On a Pi 4 or
      older, busy programs may run somewhat slower than a real 8085.

      ## Learn the 8085 first?

      The [step-by-step guide for the online simulator](#/i/8085-simulator-guide) uses the same examples and
      works the same way. You can also try programs in the browser with the [8085 Online Simulator](simulator/8085/index.html).
    `,
  },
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
