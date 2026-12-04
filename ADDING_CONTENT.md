# Adding content, step by step

Everything on the website comes from plain text files. You never need to touch
the HTML, CSS or JavaScript to add materials.

## How the site is organised

```
Category (a board / chip family)        Arduino, Raspberry Pi, ESP32, 8085, Teensy, Radxa, STM32
  └─ Subcategory (type of material)     Software, Documentation, Games, Files, Tutorials,
       │                                Videos, Projects, Other Materials (the same 8 everywhere)
       └─ Topic (optional, free text)   e.g. "GPIO & Electronics", "Wi-Fi", "Arithmetic Programs"
            └─ Material                 e.g. "Blink an LED with Python"
```

```
data/site.js                    ← site title, CATEGORIES, shared SUBCATEGORIES, boards
data/materials/arduino.js       ← one file per category, holds all its materials
data/materials/raspberry-pi.js
data/materials/esp32.js
data/materials/8085.js
data/materials/teensy.js
data/materials/radxa.js
data/materials/stm32.js
files/<category>/               ← downloadable files (code, PDFs, images…)
content/<category>/             ← long tutorials written as Markdown (.md) files
```

Inside each data file, the materials are grouped under comments like
`// ───── TUTORIALS ─────` so you can find your way around. The grouping
is only for you: what decides where an item appears is its `subcategory:`.

---

## 1. Add a material (the easy way)

1. Open the website and click **➕ Add material** in the menu (or the link
   shown on any empty subcategory page).
2. Pick the **Category** and **Subcategory**, then fill in the rest. The code
   appears on the right as you type.
3. Click **Copy**.
4. Open the file it tells you, e.g. `data/materials/esp32.js`.
5. Paste the code **inside the `[ … ]` list**, ideally under the matching
   `// ───── SECTION ─────` comment:

   ```js
   addMaterials("esp32", [
     // ───────────── TUTORIALS ─────────────
     {
       id: "esp32-wifi-scan",
       title: "Scan for Wi-Fi networks",
       ...
     },          // ← the item before needs a comma after its }
     {
       id: "esp32-my-new-tutorial",   // ← your pasted item
       title: "My new tutorial",
       subcategory: "tutorials",
     },
   ```

6. Save the file and refresh the browser. Done!

If something is wrong (a missing comma or bracket, or an unknown
subcategory), a yellow warning box at the top of the page names the problem
and the file.

## 2. Add a material (by hand)

Copy the template at the top of the category's file and fill it in. Only
`title` and `subcategory` are required.

| Field | Example | What it does |
|---|---|---|
| `id` | `"esp32-wifi-scan"` | Unique name used in the page address. Lowercase, dashes, no spaces. Must be unique across the **whole** site, so starting it with the category (e.g. `arduino-…`) helps. |
| `title` | `"Blink an LED"` | **Required.** |
| `subcategory` | `"tutorials"` | **Required.** One of `software`, `documentation`, `games`, `files`, `tutorials`, `videos`, `projects`, `other`. |
| `topic` | `"GPIO & Electronics"` | Optional group inside the subcategory, shown as a filter chip. Any text. |
| `description` | `"One sentence…"` | Shown on cards and at the top of the page. |
| `icon` | `"💡"` | Emoji used when there is no image (defaults to the subcategory icon). |
| `url` | `"https://…"` | Main external link (website, download page). |
| `urlLabel` | `"Download IDE"` | Button text for `url`. |
| `file` | `"files/arduino/blink/blink.ino"` | A file in this project to download. |
| `fileLabel` | `"Download sketch"` | Button text for `file`. |
| `downloads` | `[{ label: "STL", file: "files/radxa/case.stl" }]` | Several downloads. |
| `links` | `[{ label: "GitHub", url: "https://…" }]` | Several extra links. |
| `youtube` | `"https://youtu.be/XXXXXXXXXXX"` | Embedded YouTube video (link or 11-character ID). The thumbnail is added automatically. |
| `video` | `"files/esp32/demo.mp4"` | Your own video file. |
| `image` | `"files/teensy/photo.jpg"` | Thumbnail / main picture. |
| `content` | `` `## Step 1 …` `` | Page text written in Markdown, between backticks. |
| `contentFile` | `"content/esp32/x.md"` | Page text loaded from a Markdown file. |
| `tags` | `["wifi", "sensors"]` | Clickable tags, also used for search and "related". |
| `boards` | `["ESP32-S3", "Any"]` | Which boards it works with (filterable). The choices for each category are in `data/site.js`. |
| `difficulty` | `"Beginner"` | Beginner / Intermediate / Advanced. |
| `duration` | `"20 minutes"` | How long a tutorial or video takes. |
| `version` | `"2.3.4"` | Software version. |
| `size` | `"1.2 GB"` | File size. |
| `author` | `"Jane"` | Who made it. |
| `license` | `"MIT"` | License. |
| `added` | `"2026-12-03"` | Date added, `YYYY-MM-DD`. Used for sorting and the **New** badge. |
| `updated` | `"2026-12-10"` | Date last updated. |
| `featured` | `true` | Shows it in **⭐ Featured** on the home page. |

### Rules that avoid 90 % of mistakes

- Text goes in `"double quotes"`. If your text contains a `"`, write `\"`.
- Every `{ … }` item ends with `},` (a comma).
- Lists use square brackets: `tags: ["a", "b"]`.
- Multi-line `content` goes between backticks `` ` ``. Inside it, write a
  backtick as `` \` `` (see the tutorials in any data file for code-block examples).
- Each `id` must be unique across the whole site.

## 3. Add a file to download

1. Copy the file into the category's folder in `files/`, e.g. `files/8085/sub8.asm`
   (make sub-folders as you like).
2. Add an item with `file: "files/8085/sub8.asm"`.

> GitHub refuses files larger than **100 MB**. Upload big OS images or long
> videos to Google Drive, Dropbox or YouTube, and use `url:` or `youtube:` instead.

## 4. Write a tutorial

**Short tutorial:** put the Markdown in `content:`. See `arduino-first-sketch`
in `data/materials/arduino.js`.

**Long tutorial:**
1. Create `content/<category>/my-tutorial.md` and write it in Markdown.
2. Add an item with `subcategory: "tutorials"` and
   `contentFile: "content/<category>/my-tutorial.md"`.

> Separate `.md` files only load when the site runs from a web server
> (GitHub Pages or `python3 -m http.server`), not when `index.html` is
> double-clicked. `content:` works everywhere.

### Markdown you can use

````markdown
## Heading            ### Smaller heading
**bold**  *italic*  ~~strike~~  `inline code`
[a link](https://example.com)    [link to another item](#/i/esp32-wifi-scan)
![a picture](files/esp32/board.jpg)

- bullet list
1. numbered list

> A tip or warning box

| Table | Header |
|---|---|
| cell | cell |

```cpp
// code block with a Copy button (cpp, python, bash, asm…)
```
---   (horizontal line)
````

## 5. Add a video

```js
{
  id: "teensy-audio-intro",
  title: "Teensy Audio Library introduction",
  subcategory: "videos",
  topic: "Audio",
  youtube: "https://www.youtube.com/watch?v=XXXXXXXXXXX",
  duration: "15 min",
  tags: ["audio"],
  added: "2026-12-03",
},
```

## 6. Add a new category (e.g. PIC microcontrollers)

1. Open `data/site.js` and add an entry to `categories`:

   ```js
   {
     id: "pic",                      // lowercase, no spaces
     name: "PIC Microcontrollers",
     icon: "🔺",
     color: "#c2410c",
     description: "Microchip PIC 8-, 16- and 32-bit microcontrollers.",
     boards: ["PIC16F877A", "PIC18F4550", "Curiosity Nano", "Any"],
   },
   ```

2. Copy `data/materials/radxa.js` to `data/materials/pic.js`. Change the
   `addMaterials("radxa", [` line to `addMaterials("pic", [`, and delete
   the Radxa items.
3. Refresh. The new category appears in the menu and on the home page,
   with all 8 subcategories ready.

(STM32 was added exactly this way. Compare `data/materials/stm32.js`.)

You can rename a category, or change its icon, colour or board list, at any
time. To **remove** one, delete its entry in `data/site.js`.

## 7. Add or change a subcategory

The subcategories are shared by every category and listed once in the
`subcategories` section of `data/site.js`. Add an entry there, e.g.

```js
{ id: "datasheets", name: "Datasheets", icon: "📑", description: "Chip and board datasheets." },
```

and every category gets it. Don't change the `id` of a subcategory that
materials already use (their `subcategory:` would no longer match). Changing
its `name`, `icon` or `description` is fine.

## 8. Add a tool to the menu

Interactive pages such as the 8085 simulator are listed under `tools` in
`data/site.js`. Each entry has a `name`, `icon`, `url` and `description`, and
appears in the menu's **Tools** section and on the home page.

## 9. Change the site title, logo or colours

- Title, logo letter, tagline, footer → `data/site.js`
- Colours → the top of `assets/css/style.css` (`--brand`, `--brand-2`, …)

## 10. Publish your changes

If the site is on GitHub Pages: commit and push. The site updates in about a
minute. If you still see the old version, do a hard refresh (Ctrl + F5 / Cmd + Shift + R).
