/* =====================================================================
 *  FILES  —  category id: "files"
 * ---------------------------------------------------------------------
 *  1. Put your file in the files/ folder (e.g. files/scripts/backup.sh)
 *  2. Add an entry like this inside the [ … ] list:
 *
 *  {
 *    id: "backup-script",
 *    title: "Backup script",
 *    subcategory: "Scripts",
 *    description: "Backs up my home folder to a USB drive.",
 *    file: "files/scripts/backup.sh",
 *    size: "2 KB",
 *    tags: ["bash", "backup"],
 *    added: "2026-12-03",
 *  },
 *
 *  Need several files in one entry? Use `downloads`:
 *    downloads: [
 *      { label: "Case – top", file: "files/3d/case-top.stl" },
 *      { label: "Case – bottom", file: "files/3d/case-bottom.stl" },
 *    ],
 *
 *  Tip: GitHub has a 100 MB per-file limit. Store big disk images
 *  elsewhere (Google Drive, Dropbox…) and use `url:` instead of `file:`.
 * ===================================================================== */

addMaterials("files", [
  {
    id: "blink-py",
    title: "blink.py — LED blink script",
    subcategory: "Scripts",
    description: "The classic first GPIO program: blink an LED on GPIO 17 using gpiozero.",
    icon: "🐍",
    file: "files/scripts/blink.py",
    size: "1 KB",
    models: ["Raspberry Pi 5", "Raspberry Pi 4", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
    tags: ["python", "gpio", "gpiozero"],
    added: "2026-12-03",
  },
  {
    id: "pi-status-sh",
    title: "pi-status.sh — system health check",
    subcategory: "Scripts",
    description:
      "Prints temperature, throttling state, CPU load, memory, disk space and IP address in one go.",
    icon: "🩺",
    file: "files/scripts/pi-status.sh",
    size: "1 KB",
    models: ["Any"],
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
]);
