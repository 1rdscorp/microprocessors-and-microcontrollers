# Microprocessors and Microcontrollers

🌐 **Live site:** <https://1rdscorp.github.io/microprocessors-and-microcontrollers/>

📦 **Repository:** <https://github.com/1rdscorp/microprocessors-and-microcontrollers>

A personal library website for **software, documentation, games, files,
tutorials, videos, projects** and other materials, organised by board family:

| Category | Subcategories (the same for every category) |
|---|---|
| ♾️ Arduino | 💿 Software · 📘 Documentation · 🎮 Games · 📁 Files |
| 🍓 Raspberry Pi | 🧑‍🏫 Tutorials · 🎬 Videos · 🛠️ Projects · 🧰 Other Materials |
| 📶 ESP32 | |
| 🧮 8085 Microprocessor | |
| ⚡ Teensy Microcontroller | |
| 🪨 Radxa Boards | |
| 🔷 STM32 | |

Inside a subcategory, materials can be grouped further by an optional **topic**
(e.g. *Raspberry Pi → Tutorials → GPIO & Electronics*).

## Features

- 🗂️ **Category → subcategory → topic** navigation, with a sidebar that expands the category you're in.
- 🔎 **Search & filters**: full-text search, filter by subcategory, topic, board and difficulty, sort, grid or list view, clickable tags. "Browse by type" shows, for example, all Documentation across every board.
- 📄 **A page for every material**: download buttons, external links, embedded YouTube or local video, Markdown tutorials with copyable code blocks, details panel and related items.
- 🖥️ **8085 Microprocessor Simulator** (`simulator/8085/`): an assembler and emulator for all 246 instructions, with registers, flags, memory, I/O ports, breakpoints, step-by-step execution and 10 example programs.
- 🍓 **8085 Simulator for Raspberry Pi** (`files/raspberry-pi/sim8085/sim8085.py`): the same simulator as a desktop window and terminal program for the Pi, where 8085 programs can drive real LEDs and read real switches on the GPIO pins.
- 🕹️ **PI ARCADE** (`files/raspberry-pi/pi-arcade/pi_arcade.py`): three original retro games for the Pi (Star Sweeper, Signal Run, Chip Breaker) with pixel art, CRT scanlines, chiptune sounds, high scores, gamepad support and GPIO arcade buttons.
- ➕ **"Add material" helper**: a form that writes the code for a new entry for you.
- ⚠️ Typos in data files are reported on the page, with the file name.
- 🌙 Light/dark mode, works on phones, no build step, no dependencies, no database.

## Run it

**Quickest:** double-click `index.html`.

**Recommended (everything works, including `.md` tutorial files):**

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Publish it free on GitHub Pages

1. Push this repository to GitHub.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, pick your branch (e.g. `main`) and the `/ (root)` folder, then **Save**.
4. After about a minute your site is live at `https://<your-username>.github.io/<repo-name>/`. For this repository that is <https://1rdscorp.github.io/microprocessors-and-microcontrollers/>.

## Add content

See **[ADDING_CONTENT.md](ADDING_CONTENT.md)** for the step-by-step guide. In short:

| To… | Edit… |
|---|---|
| Add a material | `data/materials/<category>.js` (or use **➕ Add material** on the site) |
| Add a downloadable file | put it in `files/<category>/…`, then reference it with `file:` |
| Write a long tutorial | `content/<category>/<name>.md` + `contentFile:` |
| Add / rename a category | `data/site.js` (+ a new `data/materials/<id>.js`) |
| Add a subcategory for every category | `subcategories` in `data/site.js` |
| Change title, boards, colours | `data/site.js`, `assets/css/style.css` |

The entries included now are examples. Edit or delete them as you like.

## Project structure

```
index.html                  page shell
assets/css/style.css        all styles (colours at the top)
assets/js/app.js            the app: routing, pages, search (no need to edit)
assets/js/markdown.js       Markdown renderer for tutorials
assets/img/favicon.svg
data/site.js                ★ settings, categories, shared subcategories, boards
data/materials/*.js         ★ your materials, one file per category
content/<category>/*.md     long-form tutorials
files/<category>/           downloadable files
simulator/8085/             the 8085 simulator (cpu.js, assembler.js, ui.js, examples.js, test.js)
files/raspberry-pi/sim8085/ the 8085 simulator for Raspberry Pi (Python, GPIO)
files/raspberry-pi/pi-arcade/  PI ARCADE retro games (python3 test_pi_arcade.py runs the tests)
ADDING_CONTENT.md           how to add things
```

Page addresses: `#/c/<category>` for a category (e.g. `#/c/esp32`),
`#/c/<category>/<subcategory>` for a subcategory (e.g. `#/c/esp32/tutorials`),
`#/i/<item-id>` for an item, `#/search?q=…`, `?tag=…` or `?sub=…` for search,
and `#/add` for the add helper.

## 8085 simulators

There are two versions that share the same instruction set, assembler, error messages and examples:

| Version | Where | Tests |
|---|---|---|
| Online (browser) | `simulator/8085/` | `node simulator/8085/test.js` |
| Raspberry Pi (Python, GPIO) | `files/raspberry-pi/sim8085/` | `python3 files/raspberry-pi/sim8085/test_sim8085.py` |

### Online simulator

Open it from **Tools → 8085 Simulator** in the menu, or go to `simulator/8085/`.
Link straight to an example with `simulator/8085/?example=<id>` (ids are in
`simulator/8085/examples.js`). To add an example, add an entry to that file.

The CPU and assembler have automated tests:

```bash
node simulator/8085/test.js
```
