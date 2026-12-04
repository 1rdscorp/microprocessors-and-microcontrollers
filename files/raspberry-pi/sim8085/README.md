# 8085 Simulator for Raspberry Pi

`sim8085.py` simulates an Intel 8085 microprocessor on a Raspberry Pi (or any computer with Python 3.7+).
It is one file, with nothing extra to install on Raspberry Pi OS.

- **Desktop window**: editor, assembler, registers, flags, memory, stack, listing with breakpoints,
  Run / Step / Stop / Reset, and four speeds, including **real 8085 speed (3 MHz)**.
- **Terminal mode** for SSH: run a program, or step through it in a trainer-kit style monitor.
- **GPIO**: 8085 programs can light **real LEDs** with `OUT`, read **real switches** with `IN`,
  and drive an LED from the **SOD** line with `SIM`.
- All 246 instructions with correct flags and T-states, the same as the website's online simulator.
- 12 built-in example programs, including an LED chaser and a switches-to-LEDs program for the GPIO.
- Export Intel HEX files for EPROM programmers.

## Install

```bash
mkdir -p ~/sim8085
cd ~/sim8085
wget https://1rdscorp.github.io/microprocessors-and-microcontrollers/files/raspberry-pi/sim8085/sim8085.py
```

Raspberry Pi OS with desktop already includes Tkinter (for the window) and gpiozero (for the GPIO).
On Raspberry Pi OS Lite, or if one is missing:

```bash
sudo apt install python3-tk python3-gpiozero
```

## Use it

| Command | What it does |
|---|---|
| `python3 sim8085.py` | open the window |
| `python3 sim8085.py gui myprog.asm` | open a program in the window |
| `python3 sim8085.py gui --gpio` | open the window with the GPIO pins connected |
| `python3 sim8085.py run myprog.asm` | assemble and run in the terminal, then show registers and changed memory |
| `python3 sim8085.py run --example add8 --dump 2050:2053` | run a built-in example and show memory |
| `python3 sim8085.py run myprog.asm --trace` | print every instruction as it runs |
| `python3 sim8085.py debug myprog.asm` | step-by-step monitor (works over SSH) |
| `python3 sim8085.py asm myprog.asm --ihex myprog.hex` | show the listing and write an Intel HEX file |
| `python3 sim8085.py examples` | list the examples |
| `python3 sim8085.py examples add8 > add8.asm` | save an example to a file |

Add `--hex` to read numbers without an `H` as hex (like trainer kits), and `--speed real` to run at 3 MHz.

### Window shortcuts

F5 run · F10 step · F7 assemble · Esc stop · Ctrl+S save · Ctrl+O open

### Monitor commands (`debug`)

| Command | |
|---|---|
| `s [n]` | step n instructions (Enter repeats) |
| `g` | run until HLT, a breakpoint or Ctrl+C |
| `b 200C` | set or remove a breakpoint |
| `m 2050` / `m 2050 = 35 4A` | show / change memory |
| `x` · `set A 7F` | show / change registers and flags |
| `l` | listing around PC |
| `in 05 3C` | value an `IN 05H` will read |
| `reset` · `q` | reload the program · quit |

## GPIO wiring

| 8085 | Bit | GPIO | Physical pin |
|---|---|---|---|
| `OUT 01H` → LED | 0 | GPIO17 | 11 |
| | 1 | GPIO27 | 13 |
| | 2 | GPIO22 | 15 |
| | 3 | GPIO5 | 29 |
| | 4 | GPIO6 | 31 |
| | 5 | GPIO13 | 33 |
| | 6 | GPIO19 | 35 |
| | 7 | GPIO26 | 37 |
| `IN 00H` ← switch | 0 | GPIO23 | 16 |
| | 1 | GPIO24 | 18 |
| | 2 | GPIO25 | 22 |
| | 3 | GPIO12 | 32 |
| | 4 | GPIO16 | 36 |
| | 5 | GPIO20 | 38 |
| | 6 | GPIO21 | 40 |
| | 7 | GPIO4 | 7 |
| SOD (`SIM`) → LED | | GPIO18 | 12 |

- **LEDs:** GPIO pin → 330 Ω resistor → LED long leg; LED short leg → GND (e.g. pin 6, 9, 14, 20, 25, 30, 34 or 39).
- **Switches:** GPIO pin → switch → GND. The internal pull-up is used, so a pressed switch reads as **1**.
- Change the pins with `--led-pins`, `--switch-pins` and `--sod-pin`, and the ports with `--out-port` and `--in-port`.
- Check that the pins are not used by a HAT or another program first.

## Speed

*Full speed* runs as fast as possible. *Real 8085 (3 MHz)* paces the program like a real chip, so delay
loops and LED patterns run at the right speed. A Raspberry Pi 5 should keep up with 3 MHz. On a Pi 4 or
older, busy programs may run somewhat slower than a real 8085.

## Tests

```bash
python3 test_sim8085.py
```

The GPIO test uses gpiozero's mock pins, so it also runs without any hardware.
