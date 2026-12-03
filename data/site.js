/* =====================================================================
 *  SITE SETTINGS & CATEGORIES
 * ---------------------------------------------------------------------
 *  Edit this file to change the site title, the list of Raspberry Pi
 *  models, and the CATEGORIES shown in the menu.
 *
 *  ➜ To add a NEW CATEGORY:
 *      1. Add an entry to the `categories` list below
 *         (give it a unique lowercase `id`, e.g. "hardware").
 *      2. Create the file  data/materials/<id>.js   (copy any existing
 *         one, e.g. data/materials/projects.js, and change the id).
 *    That's it — the site loads data/materials/<id>.js automatically.
 *
 *  ➜ To add MATERIALS to an existing category, edit
 *      data/materials/<category-id>.js   (see ADDING_CONTENT.md)
 * ===================================================================== */

window.SITE = {
  title: "Pi Library",
  tagline:
    "My collection of Raspberry Pi software, documentation, games, files, tutorials, videos and more.",
  footer: "Pi Library · A personal Raspberry Pi resource collection",

  // Show the "Add material" helper page (a form that writes the code for you).
  showAddHelper: true,

  // Items added within this many days get a "New" badge.
  newBadgeDays: 21,

  // How many items to show under "Recently added" on the home page.
  recentCount: 6,

  // Raspberry Pi models you can tag materials with (used for filtering).
  models: [
    "Raspberry Pi 5",
    "Raspberry Pi 500",
    "Raspberry Pi 4",
    "Raspberry Pi 400",
    "Raspberry Pi 3",
    "Raspberry Pi Zero 2 W",
    "Raspberry Pi Zero",
    "Raspberry Pi Pico",
    "Compute Module",
    "Any",
  ],

  difficulties: ["Beginner", "Intermediate", "Advanced"],

  // ------------------------------------------------------------------
  //  CATEGORIES  (order here = order in the menu and on the home page)
  // ------------------------------------------------------------------
  categories: [
    {
      id: "software",
      name: "Software",
      icon: "💿",
      color: "#c51a4a",
      description: "Operating systems, apps, tools and utilities for the Pi.",
      subcategories: [
        "Operating Systems",
        "Utilities",
        "Development",
        "Media & Entertainment",
        "Networking & Servers",
        "Home Automation",
      ],
    },
    {
      id: "documentation",
      name: "Documentation",
      icon: "📘",
      color: "#2f6fdb",
      description: "Manuals, datasheets, pinouts and reference material.",
      subcategories: [
        "Official Docs",
        "Hardware & Datasheets",
        "Pinouts & Reference",
        "Configuration",
        "Cheat Sheets",
      ],
    },
    {
      id: "games",
      name: "Games",
      icon: "🎮",
      color: "#8a3ffc",
      description: "Retro emulation, Python games, Scratch and hardware games.",
      subcategories: [
        "Retro & Emulation",
        "Python Games",
        "Scratch",
        "Minecraft",
        "Hardware Games",
      ],
    },
    {
      id: "files",
      name: "Files",
      icon: "📁",
      color: "#d97706",
      description: "Scripts, config files, disk images, schematics and 3D prints.",
      subcategories: [
        "Scripts",
        "Config Files",
        "Images & Backups",
        "Schematics",
        "3D Prints & Cases",
      ],
    },
    {
      id: "tutorials",
      name: "Tutorials",
      icon: "🧑‍🏫",
      color: "#16a34a",
      description: "Step-by-step guides from first boot to advanced projects.",
      subcategories: [
        "Getting Started",
        "GPIO & Electronics",
        "Python",
        "Linux & Command Line",
        "Networking",
        "Pico & MicroPython",
      ],
    },
    {
      id: "videos",
      name: "Videos",
      icon: "🎬",
      color: "#dc2626",
      description: "Video guides, builds, reviews and talks.",
      subcategories: [
        "Setup & Basics",
        "Builds & Projects",
        "Reviews",
        "Talks & Livestreams",
      ],
    },
    {
      id: "projects",
      name: "Projects",
      icon: "🛠️",
      color: "#0891b2",
      description: "Complete builds: robots, media centres, weather stations…",
      subcategories: [
        "Robotics",
        "Home & IoT",
        "Media Centre",
        "Retro Gaming",
        "Science & Sensors",
      ],
    },
    {
      id: "other",
      name: "Other Materials",
      icon: "🧰",
      color: "#64748b",
      description: "Books, magazines, communities, courses and anything else.",
      subcategories: [
        "Books & Magazines",
        "Websites & Communities",
        "Courses",
        "Parts & Suppliers",
      ],
    },
  ],
};
