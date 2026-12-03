# files/

Put the files you want to share on the website here, then add an entry
pointing to them in `data/materials/<category>.js` with
`file: "files/…"`.

| Folder | For |
|---|---|
| `software/` | Installers, `.deb` packages, AppImages |
| `documents/` | PDFs, manuals, datasheets |
| `games/` | Game source code and assets |
| `scripts/` | Python / Bash scripts |
| `config/` | `config.txt`, `.service` files, dotfiles |
| `images/` | Screenshots, photos and thumbnails |
| `videos/` | Short video clips (`.mp4` / `.webm`) |

Create more folders whenever you like (for example `3d/` for STL files).

**Size limits:** GitHub rejects files over 100 MB and works best with a
repository under 1 GB. Host large OS images and long videos elsewhere
(YouTube, Google Drive, Dropbox…) and link to them with `url:` instead.
