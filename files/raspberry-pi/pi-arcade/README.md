# PI ARCADE

Three original retro games for the Raspberry Pi in one Python file, with a 320×240 pixel look,
CRT scanlines, chiptune sound effects, high-score tables and a demo mode.

| Game | How to play |
|---|---|
| **STAR SWEEPER** | Fly your ship along the bottom of the screen and clear each wave of alien drones, darters and gunners. Every 5th wave a mothership arrives with a health bar and a spread shot. Catch capsules for **D**ouble shot, **R**apid fire and **S**hield. An extra ship every 10,000 points. |
| **SIGNAL RUN** | Steer a signal along a circuit board. Each electron you collect makes your copper trace 3 cells longer. Don't hit the board edge, a chip or your own trace. Grab the flashing capacitor for bonus points. Fill the signal bar to move to the next board. Every board is faster. |
| **CHIP BREAKER** | Bounce the ball off your paddle and smash every brick. Silver bricks take two hits, metal ones never break. Levels include a chip with pins, the digits **8085**, a diamond and a fortress. Capsules give a **W**ide paddle, **M**ulti-ball, **S**low ball and extra **L**ives. |

## Install

```bash
mkdir -p ~/pi-arcade
cd ~/pi-arcade
wget https://1rdscorp.github.io/microprocessors-and-microcontrollers/files/raspberry-pi/pi-arcade/pi_arcade.py
```

The games use pygame. If it isn't installed yet:

```bash
sudo apt install python3-pygame
```

## Play

```bash
python3 pi_arcade.py
```

| Option | |
|---|---|
| `--fullscreen` | start in full screen (**F11** switches at any time) |
| `--game star` / `signal` / `breaker` | start a game straight away |
| `--scale 4` | window size: 4 × 320×240 pixels |
| `--no-scanlines` | turn off the CRT effect (also in the menu) |
| `--mute` | no sound (also in the menu) |
| `--gpio` | use arcade buttons wired to the GPIO pins |

### Controls

| | Keyboard | Gamepad |
|---|---|---|
| Move | Arrow keys or W A S D | D-pad or left stick |
| Fire / select | Space, Z, X or Ctrl | A (button 0) |
| Pause / start | Enter or P | Start |
| Back to the menu | Esc | Back / Select |
| Full screen | F11 | |

High scores: enter your initials with up/down (letter), left/right (move) and fire. Scores are
saved in `~/.pi_arcade_scores.json`. Leave the menu alone for 20 seconds to watch a demo.

## Arcade buttons on the GPIO pins

Wire each button between its GPIO pin and a GND pin. The internal pull-up resistors are used, so no
resistors are needed. Then start the games with `--gpio`.

| Button | GPIO | Physical pin |
|---|---|---|
| Up | GPIO17 | 11 |
| Down | GPIO27 | 13 |
| Left | GPIO22 | 15 |
| Right | GPIO23 | 16 |
| Fire | GPIO24 | 18 |
| Start / pause | GPIO25 | 22 |
| Back | GPIO5 | 29 |

GND pins: 6, 9, 14, 20, 25, 30, 34 or 39. Use different pins with, for example, `--pins fire=12,start=16`.
GPIO buttons work together with the keyboard and gamepads.

## Tests

```bash
python3 test_pi_arcade.py
```

The tests play every game with its autopilot. They don't need a screen, a sound card or GPIO hardware.
