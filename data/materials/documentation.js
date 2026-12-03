/* =====================================================================
 *  DOCUMENTATION  —  category id: "documentation"
 * ---------------------------------------------------------------------
 *  Template (remove the // and paste inside the [ … ] list):
 *
 *  {
 *    id: "pico-datasheet",
 *    title: "Raspberry Pi Pico datasheet",
 *    subcategory: "Hardware & Datasheets",
 *    description: "Electrical specs and pinout for the Pico.",
 *    file: "files/documents/pico-datasheet.pdf",   // a PDF you saved
 *    url: "https://…",                             // or the online version
 *    models: ["Raspberry Pi Pico"],
 *    tags: ["pico", "datasheet", "pdf"],
 *    added: "2026-12-03",
 *  },
 *
 *  You can also write the document right here with `content:` (Markdown).
 * ===================================================================== */

addMaterials("documentation", [
  {
    id: "official-documentation",
    title: "Official Raspberry Pi Documentation",
    subcategory: "Official Docs",
    description:
      "The complete official docs: getting started, configuration, the OS, hardware, cameras, Pico microcontrollers and more.",
    url: "https://www.raspberrypi.com/documentation/",
    models: ["Any"],
    tags: ["official", "reference"],
    added: "2026-12-03",
    featured: true,
  },
  {
    id: "config-txt-reference",
    title: "config.txt reference",
    subcategory: "Configuration",
    description:
      "Every option you can set in the boot config file: display, overclocking, overlays, interfaces and more.",
    url: "https://www.raspberrypi.com/documentation/computers/config_txt.html",
    models: ["Any"],
    tags: ["config", "boot", "reference"],
    difficulty: "Intermediate",
    added: "2026-12-02",
  },
  {
    id: "gpio-pinout",
    title: "GPIO pinout (pinout.xyz)",
    subcategory: "Pinouts & Reference",
    description:
      "Interactive map of the 40-pin GPIO header showing power, ground, I²C, SPI, UART and PWM pins.",
    url: "https://pinout.xyz/",
    models: ["Raspberry Pi 5", "Raspberry Pi 4", "Raspberry Pi 3", "Raspberry Pi Zero 2 W", "Raspberry Pi Zero"],
    tags: ["gpio", "pinout", "electronics"],
    added: "2026-12-02",
  },
  {
    id: "linux-command-cheat-sheet",
    title: "Linux command cheat sheet",
    subcategory: "Cheat Sheets",
    description: "The terminal commands I use most on the Pi, all on one page.",
    icon: "⌨️",
    models: ["Any"],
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
]);
