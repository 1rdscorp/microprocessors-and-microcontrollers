/* =====================================================================
 *  SITE SETTINGS, CATEGORIES & SUBCATEGORIES
 * ---------------------------------------------------------------------
 *  Structure of the site:
 *
 *     Category (a board / chip family)      e.g. Raspberry Pi
 *       └─ Subcategory (type of material)   e.g. Tutorials
 *            └─ Topic (optional, free text) e.g. GPIO & Electronics
 *                 └─ Material (an item)     e.g. "Blink an LED"
 *
 *  ➜ To add a NEW CATEGORY (e.g. STM32):
 *      1. Add an entry to `categories` below (unique lowercase `id`).
 *      2. Create  data/materials/<id>.js  (copy data/materials/radxa.js
 *         and change the id in the addMaterials("…") line).
 *    The site loads data/materials/<id>.js automatically, and the new
 *    category gets all the shared subcategories below.
 *
 *  ➜ To add a NEW SUBCATEGORY for every category, add it to
 *    `subcategories` below.
 *
 *  ➜ To add MATERIALS, edit data/materials/<category-id>.js
 *    (see ADDING_CONTENT.md)
 * ===================================================================== */

window.SITE = {
  title: "Microprocessors and Microcontrollers",
  logo: "µ", // letter shown in the round logo at the top left
  tagline:
    "Software, documentation, games, files, tutorials, videos and projects for Arduino, Raspberry Pi, ESP32, the 8085 microprocessor, Teensy, Radxa and STM32 boards.",
  footer: "Microprocessors and Microcontrollers · A personal resource library",

  // Show the "Add material" helper page (a form that writes the code for you).
  showAddHelper: true,

  // Interactive tools shown in the menu and on the home page.
  // `url` is a page inside this project (or a full https:// address).
  tools: [
    {
      name: "8085 Simulator",
      icon: "🖥️",
      url: "simulator/8085/index.html",
      description: "Write, assemble and run 8085 programs in your browser.",
    },
  ],

  // Items added within this many days get a "New" badge.
  newBadgeDays: 21,

  // How many items to show under "Recently added" on the home page.
  recentCount: 6,

  difficulties: ["Beginner", "Intermediate", "Advanced"],

  // ------------------------------------------------------------------
  //  SUBCATEGORIES — shared by every category.
  //  In a material, write  subcategory: "<id>"  (e.g. "tutorials").
  // ------------------------------------------------------------------
  subcategories: [
    { id: "software",      name: "Software",        icon: "💿", description: "Operating systems, firmware, IDEs, libraries and tools." },
    { id: "documentation", name: "Documentation",   icon: "📘", description: "Manuals, datasheets, pinouts, reference and cheat sheets." },
    { id: "games",         name: "Games",           icon: "🎮", description: "Games to play or build, emulators and fun projects." },
    { id: "files",         name: "Files",           icon: "📁", description: "Code, scripts, config files, images, schematics, 3D prints." },
    { id: "tutorials",     name: "Tutorials",       icon: "🧑‍🏫", description: "Step-by-step guides from first steps to advanced." },
    { id: "videos",        name: "Videos",          icon: "🎬", description: "Video guides, builds, reviews and talks." },
    { id: "projects",      name: "Projects",        icon: "🛠️", description: "Complete builds with parts lists and instructions." },
    { id: "other",         name: "Other Materials", icon: "🧰", description: "Books, magazines, communities, courses, suppliers." },
  ],

  // ------------------------------------------------------------------
  //  CATEGORIES  (order here = order in the menu and on the home page)
  //  `boards` = the choices for the "Works with" filter.
  // ------------------------------------------------------------------
  categories: [
    {
      id: "arduino",
      name: "Arduino",
      icon: "♾️",
      color: "#3a6d70",
      description: "Arduino boards, the Arduino IDE, sketches and shields.",
      boards: ["Arduino Uno R4", "Arduino Uno R3", "Arduino Nano", "Arduino Nano Every", "Arduino Nano ESP32", "Arduino Mega 2560", "Arduino Leonardo", "Arduino Due", "Any"],
    },
    {
      id: "raspberry-pi",
      name: "Raspberry Pi",
      icon: "🍓",
      color: "#935666",
      description: "Raspberry Pi computers and the Pico microcontroller.",
      boards: ["Raspberry Pi 5", "Raspberry Pi 500", "Raspberry Pi 4", "Raspberry Pi 400", "Raspberry Pi 3", "Raspberry Pi Zero 2 W", "Raspberry Pi Zero", "Raspberry Pi Pico", "Compute Module", "Any"],
    },
    {
      id: "esp32",
      name: "ESP32",
      icon: "📶",
      color: "#976451",
      description: "Espressif ESP32 Wi-Fi and Bluetooth microcontrollers.",
      boards: ["ESP32", "ESP32-S2", "ESP32-S3", "ESP32-C3", "ESP32-C6", "ESP32-H2", "ESP32-P4", "Any"],
    },
    {
      id: "8085",
      name: "8085 Microprocessor",
      icon: "🧮",
      color: "#886d50",
      description: "The Intel 8085 8-bit microprocessor: assembly, trainer kits, interfacing.",
      boards: ["8085 Trainer Kit", "Simulator", "Breadboard Build", "Any"],
    },
    {
      id: "teensy",
      name: "Teensy Microcontroller",
      icon: "⚡",
      color: "#4e747e",
      description: "PJRC Teensy boards: fast, small, great for audio and USB.",
      boards: ["Teensy 4.1", "Teensy 4.0", "Teensy 3.6", "Teensy 3.5", "Teensy 3.2", "Teensy LC", "Teensy 2.0", "Any"],
    },
    {
      id: "radxa",
      name: "Radxa Boards",
      icon: "🪨",
      color: "#787096",
      description: "Radxa ROCK, ZERO and X single-board computers.",
      boards: ["ROCK 5B", "ROCK 5C", "ROCK 4", "ROCK 3", "ZERO 3", "Radxa X4", "Compute Module", "Any"],
    },
    {
      id: "stm32",
      name: "STM32",
      icon: "🔷",
      color: "#546d88",
      description: "STMicroelectronics STM32 ARM Cortex-M microcontrollers.",
      boards: ["Blue Pill (F103C8)", "Black Pill (F401/F411)", "Nucleo-64", "Nucleo-144", "Nucleo-32", "Discovery Kit", "Any"],
    },
  ],
};
