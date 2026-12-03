# Pi Library — Raspberry Pi Website

A personal library website for Raspberry Pi **software, documentation, games,
files, tutorials, videos** and other materials, organised into categories you
can grow step by step.

- 🗂️ **8 categories** (Software, Documentation, Games, Files, Tutorials, Videos, Projects, Other) with sub-categories. Add your own in one line.
- 🔎 **Search & filters**: full-text search, sub-category chips, filter by Pi model and difficulty, sort, grid or list view, clickable tags.
- 📄 **A page for every material**: download buttons, external links, embedded YouTube or local video, Markdown tutorials with copyable code blocks, details panel and related items.
- ➕ **"Add material" helper**: a form that writes the code for a new entry for you.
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
4. After about a minute your site is live at `https://<your-username>.github.io/<repo-name>/`.

## Add content

See **[ADDING_CONTENT.md](ADDING_CONTENT.md)** for the step-by-step guide. In short:

| To… | Edit… |
|---|---|
| Add a material | `data/materials/<category>.js` (or use **➕ Add material** on the site) |
| Add a downloadable file | put it in `files/…`, then reference it with `file:` |
| Write a long tutorial | `content/tutorials/<name>.md` + `contentFile:` |
| Add / rename a category | `data/site.js` (+ a new `data/materials/<id>.js`) |
| Change title, models, colours | `data/site.js`, `assets/css/style.css` |

The entries included now are examples. Edit or delete them as you like.

## Project structure

```
index.html                  page shell
assets/css/style.css        all styles (colours at the top)
assets/js/app.js            the app: routing, pages, search (no need to edit)
assets/js/markdown.js       Markdown renderer for tutorials
assets/img/favicon.svg
data/site.js                ★ settings + categories
data/materials/*.js         ★ your materials, one file per category
content/tutorials/*.md      long-form tutorials
files/                      downloadable files (scripts, docs, images, videos…)
ADDING_CONTENT.md           how to add things
```

Page addresses: `#/c/<category>` for a category, `#/i/<item-id>` for an item,
`#/search?q=…` or `#/search?tag=…` for search, `#/add` for the add helper.
