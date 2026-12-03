# Adding content to Pi Library — step by step

Everything on the website comes from plain text files. You never need to touch
the HTML, CSS or JavaScript to add materials.

```
data/site.js                 ← site title, Pi models, list of CATEGORIES
data/materials/software.js   ← one file per category, holds its materials
data/materials/documentation.js
data/materials/games.js
data/materials/files.js
data/materials/tutorials.js
data/materials/videos.js
data/materials/projects.js
data/materials/other.js
files/                       ← your downloadable files (scripts, PDFs, images…)
content/tutorials/           ← long tutorials written as Markdown (.md) files
```

---

## 1. Add a material (the easy way)

1. Open the website and click **➕ Add material** in the menu.
2. Fill in the form. The code appears on the right as you type.
3. Click **Copy**.
4. Open the file it tells you, e.g. `data/materials/games.js`.
5. Paste the code **inside the `[ … ]` list**, after the last item:

   ```js
   addMaterials("games", [
     {
       id: "reaction-game",
       title: "Reaction Timer",
       ...
     },            // ← the item before needs a comma after its }
     {
       id: "my-new-game",       // ← your pasted item
       title: "My new game",
     },
   ]);
   ```

6. Save the file and refresh the browser. Done!

If something is wrong (a missing comma or bracket), a yellow warning box at the
top of the home page tells you which file has the problem.

## 2. Add a material (by hand)

Copy the template at the top of the category's file and fill it in. Only
`title` is required. Here are all the fields you can use:

| Field | Example | What it does |
|---|---|---|
| `id` | `"blink-led"` | Unique name used in the page address. Lowercase, dashes, no spaces. Created from the title if left out. |
| `title` | `"Blink an LED"` | **Required.** |
| `subcategory` | `"Scripts"` | Filter chip on the category page (see `data/site.js`). |
| `description` | `"One sentence…"` | Shown on cards and at the top of the page. |
| `icon` | `"💡"` | Emoji used when there is no image (defaults to the category icon). |
| `url` | `"https://…"` | Main external link (website, download page). |
| `urlLabel` | `"Download Imager"` | Button text for `url`. |
| `file` | `"files/scripts/blink.py"` | A file in this project to download. |
| `fileLabel` | `"Download script"` | Button text for `file`. |
| `downloads` | `[{ label: "STL", file: "files/3d/case.stl" }]` | Several downloads. |
| `links` | `[{ label: "GitHub", url: "https://…" }]` | Several extra links. |
| `youtube` | `"https://youtu.be/XXXXXXXXXXX"` | Embedded YouTube video (link or 11-character ID). The thumbnail is added automatically. |
| `video` | `"files/videos/clip.mp4"` | Your own video file. |
| `image` | `"files/images/photo.jpg"` | Thumbnail / main picture. |
| `content` | `` `## Step 1 …` `` | Page text written in Markdown, between backticks. |
| `contentFile` | `"content/tutorials/x.md"` | Page text loaded from a Markdown file. |
| `tags` | `["python", "gpio"]` | Clickable tags, also used for search and "related". |
| `models` | `["Raspberry Pi 5", "Any"]` | Which Pis it works with (filterable). |
| `difficulty` | `"Beginner"` | Beginner / Intermediate / Advanced. |
| `duration` | `"20 minutes"` | How long a tutorial or video takes. |
| `version` | `"1.8.5"` | Software version. |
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
  backtick as `` \` `` (see the tutorials file for examples with code blocks).
- Each `id` must be unique across the **whole** site.

## 3. Add a file to download

1. Copy the file into the matching folder in `files/` (e.g. `files/documents/manual.pdf`).
2. Add an item with `file: "files/documents/manual.pdf"`.

> GitHub refuses files larger than **100 MB**. Upload big OS images or long
> videos to Google Drive, Dropbox or YouTube, and use `url:` or `youtube:` instead.

## 4. Write a tutorial

**Short tutorial:** put the Markdown in `content:`. See `blink-an-led` in
`data/materials/tutorials.js`.

**Long tutorial:**
1. Create `content/tutorials/my-tutorial.md` and write it in Markdown.
2. Add an item with `contentFile: "content/tutorials/my-tutorial.md"`.

> Separate `.md` files only load when the site runs from a web server
> (GitHub Pages or `python3 -m http.server`), not when `index.html` is
> double-clicked. `content:` works everywhere.

### Markdown you can use

````markdown
## Heading            ### Smaller heading
**bold**  *italic*  ~~strike~~  `inline code`
[a link](https://example.com)    [link to another item](#/i/blink-an-led)
![a picture](files/images/photo.jpg)

- bullet list
1. numbered list

> A tip or warning box

| Table | Header |
|---|---|
| cell | cell |

```python
print("code block with a Copy button")
```
---   (horizontal line)
````

## 5. Add a video

```js
{
  id: "pi5-unboxing",
  title: "Raspberry Pi 5 unboxing",
  subcategory: "Reviews",
  youtube: "https://www.youtube.com/watch?v=XXXXXXXXXXX",
  duration: "10 min",
  tags: ["pi5", "review"],
  added: "2026-12-03",
},
```

## 6. Add or change a category

1. Open `data/site.js` and add an entry to `categories`:

   ```js
   {
     id: "hardware",                 // lowercase, no spaces
     name: "Hardware",
     icon: "🔌",
     color: "#9333ea",
     description: "HATs, sensors, cases and accessories.",
     subcategories: ["HATs", "Sensors", "Cases", "Displays"],
   },
   ```

2. Copy `data/materials/projects.js` to `data/materials/hardware.js` and change
   the first line to `addMaterials("hardware", [`.
3. Refresh. The new category shows up in the menu and on the home page.

You can rename a category, change its icon or colour, or add sub-categories at
any time. To **remove** a category, delete its entry in `data/site.js` (and the
data file if you like).

## 7. Change the site title, colours or models

- Title, tagline, footer, Pi model list → `data/site.js`
- Colours → the top of `assets/css/style.css` (`--brand`, `--brand-2`, …)

## 8. Publish your changes

If the site is on GitHub Pages: commit and push. The site updates in about a
minute. If you still see the old version, do a hard refresh (Ctrl + F5 / Cmd + Shift + R).
