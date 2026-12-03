# files/

Put the files you want to share on the website here, in the folder of their
category, then add an entry pointing to them in `data/materials/<category>.js`
with `file: "files/…"`.

| Folder | For |
|---|---|
| `arduino/` | Arduino sketches, libraries, schematics… |
| `raspberry-pi/` | Raspberry Pi scripts, games, configs… |
| `esp32/` | ESP32 firmware, sketches, MicroPython code… |
| `8085/` | 8085 assembly programs, hex listings, kit manuals… |
| `teensy/` | Teensy sketches, audio projects… |
| `radxa/` | Radxa scripts, configs, images… |
| `stm32/` | STM32 sketches, CubeIDE projects, firmware… |

Make sub-folders whenever you like, e.g. `files/arduino/blink/blink.ino`,
`files/raspberry-pi/scripts/`, `files/esp32/images/`.

**Size limits:** GitHub rejects files over 100 MB and works best with a
repository under 1 GB. Host large OS images and long videos elsewhere
(YouTube, Google Drive, Dropbox…) and link to them with `url:` instead.
