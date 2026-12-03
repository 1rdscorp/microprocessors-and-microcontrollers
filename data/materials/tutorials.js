/* =====================================================================
 *  TUTORIALS  —  category id: "tutorials"
 * ---------------------------------------------------------------------
 *  Two ways to write a tutorial:
 *
 *  A) Short tutorial — write it right here with `content:` (Markdown):
 *
 *  {
 *    id: "my-tutorial",
 *    title: "My tutorial",
 *    subcategory: "Python",
 *    description: "What you will learn.",
 *    difficulty: "Beginner",
 *    duration: "20 minutes",
 *    tags: ["python"],
 *    added: "2026-12-03",
 *    content: `
 *      ## Step 1
 *      Do this…
 *
 *      ## Step 2
 *      Then this…
 *    `,
 *  },
 *
 *  B) Long tutorial — write a Markdown file in content/tutorials/
 *     and point to it with `contentFile:`
 *       contentFile: "content/tutorials/my-tutorial.md",
 *     (Needs the site to be served by GitHub Pages or a local server.)
 * ===================================================================== */

addMaterials("tutorials", [
  {
    id: "first-time-setup",
    title: "Set up your Raspberry Pi for the first time",
    subcategory: "Getting Started",
    description:
      "From an empty microSD card to a working desktop: flashing the OS, first boot, updates and enabling SSH.",
    contentFile: "content/tutorials/first-time-setup.md",
    models: ["Raspberry Pi 5", "Raspberry Pi 4", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
    tags: ["setup", "beginner", "os", "ssh"],
    difficulty: "Beginner",
    duration: "30 minutes",
    added: "2026-12-03",
    featured: true,
  },
  {
    id: "blink-an-led",
    title: "Blink an LED with Python",
    subcategory: "GPIO & Electronics",
    description:
      "Wire an LED to the GPIO header and make it blink with five lines of Python. Your first physical computing project.",
    icon: "💡",
    models: ["Raspberry Pi 5", "Raspberry Pi 4", "Raspberry Pi 3", "Raspberry Pi Zero 2 W"],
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
]);
