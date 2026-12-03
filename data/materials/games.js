/* =====================================================================
 *  GAMES  —  category id: "games"
 * ---------------------------------------------------------------------
 *  Template:
 *
 *  {
 *    id: "my-game",
 *    title: "My Game",
 *    subcategory: "Python Games",
 *    description: "What the game is about.",
 *    file: "files/games/my_game.py",     // download link
 *    image: "files/images/my-game.png",  // screenshot (optional)
 *    youtube: "https://youtu.be/XXXXXXXXXXX", // gameplay video (optional)
 *    models: ["Any"],
 *    tags: ["python", "pygame"],
 *    difficulty: "Beginner",
 *    added: "2026-12-03",
 *  },
 * ===================================================================== */

addMaterials("games", [
  {
    id: "reaction-game",
    title: "Reaction Timer (LED + button)",
    subcategory: "Hardware Games",
    description:
      "A two-minute Python game: wait for the LED to light up, then hit the button as fast as you can. Uses gpiozero.",
    icon: "⚡",
    file: "files/games/reaction_game.py",
    models: ["Raspberry Pi 5", "Raspberry Pi 4", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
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
    subcategory: "Retro & Emulation",
    description:
      "Turn your Raspberry Pi into a retro-gaming console with EmulationStation and dozens of emulators.",
    url: "https://retropie.org.uk/",
    models: ["Raspberry Pi 4", "Raspberry Pi 400", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
    tags: ["emulation", "retro", "console"],
    difficulty: "Intermediate",
    added: "2026-11-30",
  },
]);
