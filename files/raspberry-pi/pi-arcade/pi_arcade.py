#!/usr/bin/env python3
"""
PI ARCADE - three original retro games for Raspberry Pi
=========================================================

  STAR SWEEPER   clear waves of alien drones; a mothership arrives every 5th wave
  SIGNAL RUN     steer a signal around a circuit board, collect electrons, avoid the chips
  CHIP BREAKER   bounce the ball, smash the bricks, catch the power-ups

Run:   python3 pi_arcade.py            (needs pygame: sudo apt install python3-pygame)

Options:
  --fullscreen        start in full screen (F11 switches at any time)
  --game NAME         jump straight into star, signal or breaker
  --scale N           window size: N x 320x240 pixels
  --no-scanlines      turn off the CRT scanline effect
  --mute              no sound
  --gpio              use arcade buttons on the GPIO pins (see --help for the pins)

Controls:
  Arrows / WASD move     Space / Z / Ctrl fire     Enter / P pause or start     Esc back
  A USB gamepad works too (d-pad or stick, button A = fire, Start = pause).

Part of the "Microprocessors and Microcontrollers" library. Game names, art, levels and sounds are original.
"""

import argparse
import array
import json
import math
import os
import random
import sys

try:
    import pygame
except ImportError:  # pragma: no cover
    sys.exit("PI ARCADE needs pygame. On Raspberry Pi OS:  sudo apt install python3-pygame")

__version__ = "1.0"
W, H = 320, 240
FPS = 60
SCORE_FILE = os.path.join(os.path.expanduser("~"), ".pi_arcade_scores.json")

# ---------------------------------------------------------------- palette
BLACK = (8, 8, 16)
BG = (14, 12, 28)
WHITE = (240, 238, 228)
GREY = (120, 120, 140)
DARK = (40, 38, 62)
CYAN = (80, 220, 240)
BLUE = (70, 110, 240)
PURPLE = (150, 90, 230)
MAGENTA = (230, 80, 200)
RED = (232, 64, 72)
ORANGE = (245, 140, 60)
YELLOW = (250, 212, 80)
GREEN = (90, 220, 120)
LIME = (180, 240, 90)
PCB = (16, 58, 40)
PCB_LINE = (26, 84, 56)
COPPER = (222, 170, 80)


# =====================================================================
#  Pixel font (3x5, original)
# =====================================================================

_FONT_ROWS = {
    "A": "### #.# ### #.# #.#", "B": "##. #.# ##. #.# ##.", "C": "### #.. #.. #.. ###",
    "D": "##. #.# #.# #.# ##.", "E": "### #.. ##. #.. ###", "F": "### #.. ##. #.. #..",
    "G": "### #.. #.# #.# ###", "H": "#.# #.# ### #.# #.#", "I": "### .#. .#. .#. ###",
    "J": "..# ..# ..# #.# ###", "K": "#.# #.# ##. #.# #.#", "L": "#.. #.. #.. #.. ###",
    "M": "#.# ### ### #.# #.#", "N": "##. #.# #.# #.# #.#", "O": "### #.# #.# #.# ###",
    "P": "### #.# ### #.. #..", "Q": "### #.# #.# ### ..#", "R": "### #.# ##. #.# #.#",
    "S": "### #.. ### ..# ###", "T": "### .#. .#. .#. .#.", "U": "#.# #.# #.# #.# ###",
    "V": "#.# #.# #.# #.# .#.", "W": "#.# #.# ### ### #.#", "X": "#.# #.# .#. #.# #.#",
    "Y": "#.# #.# .#. .#. .#.", "Z": "### ..# .#. #.. ###",
    "0": "### #.# #.# #.# ###", "1": ".#. ##. .#. .#. ###", "2": "### ..# ### #.. ###",
    "3": "### ..# .## ..# ###", "4": "#.# #.# ### ..# ..#", "5": "### #.. ### ..# ###",
    "6": "### #.. ### #.# ###", "7": "### ..# ..# .#. .#.", "8": "### #.# ### #.# ###",
    "9": "### #.# ### ..# ###", " ": "... ... ... ... ...", ".": "... ... ... ... .#.",
    ",": "... ... ... .#. #..", ":": "... .#. ... .#. ...", "-": "... ... ### ... ...",
    "+": "... .#. ### .#. ...", "!": ".#. .#. .#. ... .#.", "?": "### ..# .## ... .#.",
    "/": "..# ..# .#. #.. #..", "(": ".#. #.. #.. #.. .#.", ")": ".#. ..# ..# ..# .#.",
    ">": "#.. .#. ..# .#. #..", "<": "..# .#. #.. .#. ..#", "=": "... ### ... ### ...",
    "'": ".#. .#. ... ... ...", "%": "#.# ..# .#. #.. #.#", "_": "... ... ... ... ###",
    "#": "#.# ### #.# ### #.#", "x": "... #.# .#. #.# ...", "*": "... #.# .#. #.# ...",
}
FONT = {ch: [row for row in rows.split(" ")] for ch, rows in _FONT_ROWS.items()}
_glyph_cache = {}


def glyph(ch, color, scale):
    key = (ch, color, scale)
    surf = _glyph_cache.get(key)
    if surf is None:
        rows = FONT.get(ch) or FONT["?"]
        surf = pygame.Surface((3 * scale, 5 * scale), pygame.SRCALPHA)
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if c == "#":
                    surf.fill(color, (x * scale, y * scale, scale, scale))
        _glyph_cache[key] = surf
    return surf


def text_width(text, scale=1):
    return max(0, len(text) * 4 * scale - scale)


def draw_text(surf, text, x, y, color=WHITE, scale=1, align="left", shadow=True):
    text = str(text).upper()
    if align == "center":
        x -= text_width(text, scale) // 2
    elif align == "right":
        x -= text_width(text, scale)
    for i, ch in enumerate(text):
        gx = x + i * 4 * scale
        if shadow:
            surf.blit(glyph(ch, BLACK, scale), (gx + max(1, scale // 2), y + max(1, scale // 2)))
        surf.blit(glyph(ch, color, scale), (gx, y))


def make_sprite(rows, colors):
    s = pygame.Surface((len(rows[0]), len(rows)), pygame.SRCALPHA)
    for y, row in enumerate(rows):
        for x, c in enumerate(row):
            if c in colors:
                s.set_at((x, y), colors[c])
    return s


# =====================================================================
#  Sound (generated in code: square, triangle and noise waves)
# =====================================================================

class Sounds:
    RATE = 22050

    def __init__(self, enabled=True):
        self.on = enabled
        self.ok = False
        self.bank = {}
        try:
            if not pygame.mixer.get_init():
                pygame.mixer.init(self.RATE, -16, 1, 512)
            freq, _, chans = pygame.mixer.get_init()
            self.rate, self.chans = freq, chans
            self.ok = True
        except pygame.error:
            return
        self.bank = {
            "shoot": self.make([(880, 440, 0.07, 0.25, "sq")]),
            "hit": self.make([(220, 110, 0.06, 0.3, "sq")]),
            "boom": self.make([(0, 0, 0.35, 0.5, "noise")]),
            "bigboom": self.make([(0, 0, 0.8, 0.6, "noise")]),
            "power": self.make([(440, 880, 0.08, 0.3, "sq"), (660, 1320, 0.08, 0.3, "sq"), (880, 1760, 0.1, 0.3, "sq")]),
            "pickup": self.make([(988, 988, 0.05, 0.3, "sq"), (1319, 1319, 0.08, 0.3, "sq")]),
            "die": self.make([(440, 55, 0.6, 0.4, "tri")]),
            "select": self.make([(660, 660, 0.04, 0.25, "sq")]),
            "start": self.make([(523, 523, 0.08, 0.3, "sq"), (659, 659, 0.08, 0.3, "sq"), (784, 784, 0.08, 0.3, "sq"),
                                (1047, 1047, 0.16, 0.3, "sq")]),
            "bounce": self.make([(330, 330, 0.03, 0.25, "sq")]),
            "brick": self.make([(523, 523, 0.04, 0.25, "tri")]),
            "level": self.make([(392, 392, 0.1, 0.3, "sq"), (523, 523, 0.1, 0.3, "sq"), (659, 659, 0.1, 0.3, "sq"),
                                (784, 784, 0.1, 0.3, "sq"), (1047, 1047, 0.25, 0.3, "tri")]),
            "over": self.make([(392, 392, 0.2, 0.3, "tri"), (330, 330, 0.2, 0.3, "tri"), (262, 262, 0.2, 0.3, "tri"),
                               (196, 196, 0.5, 0.3, "tri")]),
            "eat": self.make([(1200, 1600, 0.05, 0.25, "sq")]),
        }

    def make(self, parts):
        buf = array.array("h")
        for f0, f1, dur, vol, wave in parts:
            n = int(self.rate * dur)
            phase = 0.0
            for i in range(n):
                t = i / n
                f = f0 + (f1 - f0) * t
                phase += f / self.rate
                if wave == "sq":
                    v = 1.0 if (phase % 1.0) < 0.5 else -1.0
                elif wave == "tri":
                    v = 4.0 * abs((phase % 1.0) - 0.5) - 1.0
                else:
                    v = random.uniform(-1.0, 1.0)
                env = (1.0 - t) if dur > 0.06 else 1.0
                s = int(v * vol * env * 32767)
                for _ in range(self.chans):
                    buf.append(s)
        return pygame.mixer.Sound(buffer=buf.tobytes())

    def play(self, name):
        if self.ok and self.on and name in self.bank:
            self.bank[name].play()


# =====================================================================
#  Input: keyboard, gamepads and optional GPIO buttons
# =====================================================================

ACTIONS = ("up", "down", "left", "right", "fire", "start", "back")
KEYMAP = {
    "up": (pygame.K_UP, pygame.K_w), "down": (pygame.K_DOWN, pygame.K_s),
    "left": (pygame.K_LEFT, pygame.K_a), "right": (pygame.K_RIGHT, pygame.K_d),
    "fire": (pygame.K_SPACE, pygame.K_z, pygame.K_x, pygame.K_LCTRL, pygame.K_RCTRL),
    "start": (pygame.K_RETURN, pygame.K_KP_ENTER, pygame.K_p),
    "back": (pygame.K_ESCAPE, pygame.K_BACKSPACE),
}
DEFAULT_GPIO = {"up": 17, "down": 27, "left": 22, "right": 23, "fire": 24, "start": 25, "back": 5}


class Controls:
    """What the player is doing this frame: held = still down, pressed = went down this frame."""

    def __init__(self, held=(), pressed=()):
        self.held, self.pressed = set(held), set(pressed)

    def down(self, action):
        return action in self.held

    def hit(self, action):
        return action in self.pressed

    def any_hit(self):
        return bool(self.pressed)


class InputManager:
    def __init__(self, app, gpio_pins=None):
        self.app = app
        self.prev = set()
        self.joys = {}
        self.buttons = {}
        if gpio_pins:
            try:
                from gpiozero import Button
            except ImportError:
                raise RuntimeError("gpiozero is not installed:  sudo apt install python3-gpiozero")
            try:
                self.buttons = {a: Button(p, pull_up=True, bounce_time=None) for a, p in gpio_pins.items()}
            except Exception as e:
                raise RuntimeError("Could not open the GPIO pins (%s)." % e)

    def poll(self):
        pressed_keys = set()
        for ev in pygame.event.get():
            if ev.type == pygame.QUIT:
                self.app.running = False
            elif ev.type == pygame.KEYDOWN:
                if ev.key == pygame.K_F11 or (ev.key == pygame.K_RETURN and ev.mod & pygame.KMOD_ALT):
                    self.app.toggle_fullscreen()
                    continue
                for a, keys in KEYMAP.items():
                    if ev.key in keys:
                        pressed_keys.add(a)
            elif ev.type == pygame.JOYDEVICEADDED:
                try:
                    j = pygame.joystick.Joystick(ev.device_index)
                    j.init()
                    self.joys[j.get_instance_id()] = j
                except pygame.error:
                    pass
            elif ev.type == pygame.JOYDEVICEREMOVED:
                self.joys.pop(ev.instance_id, None)
        held = set()
        keys = pygame.key.get_pressed()
        for a, ks in KEYMAP.items():
            if any(keys[k] for k in ks):
                held.add(a)
        for j in list(self.joys.values()):
            try:
                if j.get_numaxes() >= 2:
                    ax, ay = j.get_axis(0), j.get_axis(1)
                    if ax < -0.5: held.add("left")
                    if ax > 0.5: held.add("right")
                    if ay < -0.5: held.add("up")
                    if ay > 0.5: held.add("down")
                if j.get_numhats() > 0:
                    hx, hy = j.get_hat(0)
                    if hx < 0: held.add("left")
                    if hx > 0: held.add("right")
                    if hy > 0: held.add("up")
                    if hy < 0: held.add("down")
                nb = j.get_numbuttons()
                for b, a in ((0, "fire"), (2, "fire"), (1, "back"), (7, "start"), (9, "start"), (6, "back")):
                    if b < nb and j.get_button(b):
                        held.add(a)
            except pygame.error:
                pass
        for a, btn in self.buttons.items():
            if btn.is_pressed:
                held.add(a)
        pressed = (held - self.prev) | pressed_keys
        self.prev = held
        return Controls(held, pressed)

    def close(self):
        for b in self.buttons.values():
            b.close()


# =====================================================================
#  Shared effects
# =====================================================================

class Particles:
    def __init__(self):
        self.items = []

    def burst(self, x, y, colors, n=16, speed=2.0, life=30):
        for _ in range(n):
            a = random.uniform(0, math.tau)
            s = random.uniform(0.3, speed)
            self.items.append([x, y, math.cos(a) * s, math.sin(a) * s, random.randint(life // 2, life), random.choice(colors)])

    def update(self):
        for p in self.items:
            p[0] += p[2]
            p[1] += p[3]
            p[2] *= 0.96
            p[3] *= 0.96
            p[4] -= 1
        self.items = [p for p in self.items if p[4] > 0]

    def draw(self, s, ox=0, oy=0):
        for x, y, _, _, life, c in self.items:
            size = 2 if life > 12 else 1
            s.fill(c, (int(x) + ox, int(y) + oy, size, size))


class Starfield:
    def __init__(self, n=70):
        self.stars = [[random.uniform(0, W), random.uniform(0, H), random.choice((0.25, 0.5, 1.0, 1.6))] for _ in range(n)]

    def update(self, speed=1.0):
        for st in self.stars:
            st[1] += st[2] * speed
            if st[1] >= H:
                st[0], st[1] = random.uniform(0, W), 0

    def draw(self, s, ox=0, oy=0):
        for x, y, sp in self.stars:
            c = WHITE if sp > 1.2 else GREY if sp > 0.4 else DARK
            s.fill(c, (int(x) + ox, int(y) + oy, 1, 2 if sp > 1.2 else 1))


# =====================================================================
#  Game base
# =====================================================================

class Game:
    id = "game"
    title = "GAME"
    blurb = ""

    def __init__(self, app):
        self.app = app
        self.score = 0
        self.lives = 3
        self.finished = False
        self.frame = 0
        self.banner = None  # (text, frames left, color)
        self.reset()

    def reset(self):
        pass

    def sound(self, name):
        self.app.sound.play(name)

    def say(self, text, frames=90, color=YELLOW):
        self.banner = [text, frames, color]

    def draw_banner(self, s):
        if self.banner and self.banner[1] > 0:
            text, left, color = self.banner
            if left > 20 or left % 6 < 3:
                draw_text(s, text, W // 2, H // 2 - 14, color, 3, "center")
            self.banner[1] -= 1

    def draw_hud(self, s, extra=""):
        draw_text(s, "SCORE %d" % self.score, 4, 3, WHITE)
        draw_text(s, "HI %d" % max(self.score, self.app.best(self.id)), W // 2, 3, YELLOW, 1, "center")
        draw_text(s, extra, W - 4, 3, CYAN, 1, "right")

    def autopilot(self):
        return Controls()


# =====================================================================
#  STAR SWEEPER - space shooter
# =====================================================================

SHIP = make_sprite([
    "......#......",
    ".....#c#.....",
    ".....#c#.....",
    "....##c##....",
    "...##ccc##...",
    ".#.#######.#.",
    "##.##o#o##.##",
    "#############",
    "##..#...#..##",
], {"#": (200, 210, 230), "c": CYAN, "o": ORANGE})

DRONE = make_sprite([
    "....##....",
    "..######..",
    ".##oooo##.",
    "##oo##oo##",
    "##oo##oo##",
    ".##oooo##.",
    "..######..",
    ".#..##..#.",
], {"#": MAGENTA, "o": (90, 30, 90)})

DARTER = make_sprite([
    "#.......#",
    "##.....##",
    ".##...##.",
    ".#######.",
    "..#ooo#..",
    "..#ooo#..",
    "...###...",
    "...#.#...",
    "....#....",
], {"#": LIME, "o": (40, 90, 30)})

GUNNER = make_sprite([
    "...#####...",
    ".##ooooo##.",
    "##o#ooo#o##",
    "###########",
    ".#..###..#.",
    "##.......##",
], {"#": ORANGE, "o": (100, 50, 20)})

ENEMY = {
    "drone": {"spr": DRONE, "hp": 1, "pts": 100, "colors": (MAGENTA, WHITE, PURPLE)},
    "darter": {"spr": DARTER, "hp": 1, "pts": 150, "colors": (LIME, WHITE, GREEN)},
    "gunner": {"spr": GUNNER, "hp": 3, "pts": 250, "colors": (ORANGE, YELLOW, RED)},
}
POWERUPS = {"D": ("DOUBLE SHOT", CYAN), "R": ("RAPID FIRE", YELLOW), "S": ("SHIELD", GREEN)}


class StarSweeper(Game):
    id = "star"
    title = "STAR SWEEPER"
    blurb = "CLEAR THE WAVES. A MOTHERSHIP COMES EVERY 5TH WAVE."

    def reset(self):
        self.px, self.py = W / 2, H - 22.0
        self.shots, self.bombs, self.enemies, self.pickups = [], [], [], []
        self.queue = []
        self.parts = Particles()
        self.stars = Starfield()
        self.wave = 0
        self.wave_gap = 60
        self.cool = 0
        self.inv = 120
        self.shield = self.double = self.rapid = 0
        self.boss = None
        self.shake = 0
        self.dead_timer = 0
        self.next_life = 10000

    # ----- waves
    def start_wave(self):
        self.wave += 1
        if self.wave % 5 == 0:
            n = self.wave // 5
            self.boss = {"x": W / 2, "y": -30.0, "hp": 30 + 15 * n, "max": 30 + 15 * n, "t": 0, "n": n, "flash": 0}
            self.say("MOTHERSHIP!", 100, RED)
            return
        count = min(8 + self.wave * 2, 30)
        kinds = ["drone"] * 6 + ["darter"] * min(self.wave, 4) + ["gunner"] * min(max(self.wave - 1, 0), 3)
        for i in range(count):
            kind = random.choice(kinds)
            group_x = random.choice((60, 120, 160, 200, 260)) if i % 5 == 0 else None
            self.queue.append([i * 22 + (40 if i % 5 == 0 else 0), kind, group_x])
        self.say("WAVE %d" % self.wave, 80)

    def spawn(self, kind, gx):
        x = gx if gx is not None else (self.enemies[-1]["x0"] if self.enemies and random.random() < 0.6 else random.uniform(30, W - 30))
        info = ENEMY[kind]
        e = {"k": kind, "x": x, "x0": x, "y": -10.0, "t": random.randint(0, 100), "hp": info["hp"],
             "amp": random.uniform(20, 50), "vy": 0.6 + min(self.wave, 10) * 0.07,
             "fire": random.randint(60, 140), "flash": 0, "state": 0}
        if kind == "gunner":
            e["ty"] = random.uniform(30, 90)
        self.enemies.append(e)

    # ----- update
    def update(self, ctl):
        self.frame += 1
        self.stars.update(1.0 + (0.6 if self.boss else 0))
        self.parts.update()
        if self.shake:
            self.shake -= 1
        for k in ("inv", "shield", "double", "rapid", "cool"):
            if getattr(self, k) > 0:
                setattr(self, k, getattr(self, k) - 1)

        if self.dead_timer:
            self.dead_timer -= 1
            if self.dead_timer == 0:
                if self.lives <= 0:
                    self.finished = True
                    return
                self.px, self.py, self.inv = W / 2, H - 22.0, 150
        else:
            self.move_player(ctl)

        # spawning
        for q in self.queue:
            q[0] -= 1
        for q in [q for q in self.queue if q[0] <= 0]:
            self.queue.remove(q)
            self.spawn(q[1], q[2])
        if not self.queue and not self.enemies and not self.boss:
            self.wave_gap -= 1
            if self.wave_gap <= 0:
                self.wave_gap = 90
                self.start_wave()

        # player shots
        for b in self.shots:
            b[0] += b[2]
            b[1] += b[3]
        self.shots = [b for b in self.shots if -8 < b[1] < H and 0 < b[0] < W]

        self.update_enemies()
        if self.boss:
            self.update_boss()
        for b in self.bombs:
            b[0] += b[2]
            b[1] += b[3]
        self.bombs = [b for b in self.bombs if -4 < b[1] < H + 4 and -4 < b[0] < W + 4]
        for p in self.pickups:
            p[1] += 0.8
        self.pickups = [p for p in self.pickups if p[1] < H + 8]

        self.collisions()
        if self.score >= self.next_life:
            self.next_life += 10000
            self.lives += 1
            self.say("EXTRA SHIP!", 70, GREEN)
            self.sound("power")

    def move_player(self, ctl):
        sp = 2.3
        if ctl.down("left"): self.px -= sp
        if ctl.down("right"): self.px += sp
        if ctl.down("up"): self.py -= sp * 0.7
        if ctl.down("down"): self.py += sp * 0.7
        self.px = max(8, min(W - 8, self.px))
        self.py = max(H - 90, min(H - 12, self.py))
        if (ctl.down("fire") or ctl.hit("fire")) and self.cool == 0:
            self.cool = 6 if self.rapid else 11
            if self.double:
                self.shots += [[self.px - 5, self.py - 4, -0.4, -5.5], [self.px + 5, self.py - 4, 0.4, -5.5]]
            else:
                self.shots.append([self.px, self.py - 6, 0, -5.5])
            self.sound("shoot")

    def update_enemies(self):
        for e in self.enemies:
            e["t"] += 1
            if e["flash"]:
                e["flash"] -= 1
            k = e["k"]
            if k == "drone":
                e["y"] += e["vy"]
                e["x"] = e["x0"] + math.sin(e["t"] * 0.045) * e["amp"]
            elif k == "darter":
                if e["state"] == 0:
                    e["y"] += e["vy"] * 1.2
                    if e["y"] > 50 + e["amp"]:
                        e["state"] = 1
                else:
                    e["y"] += e["vy"] * 2.4
                    e["x"] += max(-1.2, min(1.2, (self.px - e["x"]) * 0.03))
            else:  # gunner
                if e["y"] < e["ty"]:
                    e["y"] += 0.8
                else:
                    e["x"] = e["x0"] + math.sin(e["t"] * 0.02) * 70
                    if e["t"] > 900:
                        e["y"] += 1.2
                e["x"] = max(10, min(W - 10, e["x"]))
                e["fire"] -= 1
                if e["fire"] <= 0 and e["y"] > 0 and not self.dead_timer:
                    e["fire"] = max(45, 110 - self.wave * 6)
                    self.aim_bomb(e["x"], e["y"] + 4, 1.7)
        self.enemies = [e for e in self.enemies if e["y"] < H + 12]

    def aim_bomb(self, x, y, speed):
        dx, dy = self.px - x, self.py - y
        d = math.hypot(dx, dy) or 1
        self.bombs.append([x, y, dx / d * speed, dy / d * speed])

    def update_boss(self):
        b = self.boss
        b["t"] += 1
        if b["flash"]:
            b["flash"] -= 1
        if b["y"] < 36:
            b["y"] += 0.5
        b["x"] = W / 2 + math.sin(b["t"] * 0.012 * (1 + b["n"] * 0.15)) * (W / 2 - 40)
        if b["y"] >= 36 and not self.dead_timer:
            if b["t"] % max(30, 60 - b["n"] * 6) == 0:
                for a in (-0.5, -0.25, 0, 0.25, 0.5):
                    self.bombs.append([b["x"], b["y"] + 10, math.sin(a) * 1.6, math.cos(a) * 1.6])
            if b["t"] % 170 == 0:
                for dx in (-30, 30):
                    self.queue.append([0, "drone", b["x"] + dx])

    def collisions(self):
        hits = []
        for e in self.enemies:
            w, h = ENEMY[e["k"]]["spr"].get_size()
            r = pygame.Rect(e["x"] - w / 2, e["y"] - h / 2, w, h)
            for b in self.shots:
                if r.collidepoint(b[0], b[1]):
                    b[1] = -100
                    e["hp"] -= 1
                    e["flash"] = 4
                    if e["hp"] <= 0:
                        hits.append(e)
                        break
                    self.sound("hit")
        for e in hits:
            if e in self.enemies:
                self.enemies.remove(e)
                info = ENEMY[e["k"]]
                self.score += info["pts"]
                self.parts.burst(e["x"], e["y"], info["colors"], 18)
                self.sound("boom")
                if random.random() < 0.09:
                    self.pickups.append([e["x"], e["y"], random.choice("DRS")])
        if self.boss:
            b = self.boss
            r = pygame.Rect(b["x"] - 24, b["y"] - 9, 48, 20)
            for s in self.shots:
                if r.collidepoint(s[0], s[1]):
                    s[1] = -100
                    b["hp"] -= 1
                    b["flash"] = 3
                    self.score += 10
                    self.parts.burst(s[0], s[1], (YELLOW, WHITE), 4, 1.2, 12)
            if b["hp"] <= 0:
                self.score += 2000 * b["n"]
                for i in range(6):
                    self.parts.burst(b["x"] + random.uniform(-20, 20), b["y"] + random.uniform(-8, 8),
                                     (PURPLE, CYAN, YELLOW, WHITE), 20, 3.0, 50)
                self.boss = None
                self.shake = 30
                self.sound("bigboom")
                self.say("MOTHERSHIP DOWN!", 100, GREEN)
                self.pickups.append([b["x"], b["y"], random.choice("DRS")])
                self.enemies.clear()
        self.shots = [s for s in self.shots if s[1] > -50]
        if self.dead_timer:
            return
        pr = pygame.Rect(self.px - 5, self.py - 3, 10, 8)
        for p in self.pickups:
            if pr.inflate(8, 8).collidepoint(p[0], p[1]):
                p[1] = H + 100
                self.score += 50
                kind = p[2]
                if kind == "D": self.double = 900
                if kind == "R": self.rapid = 900
                if kind == "S": self.shield = 900
                self.say(POWERUPS[kind][0], 60, POWERUPS[kind][1])
                self.sound("power")
        if self.inv:
            return
        danger = any(pr.collidepoint(b[0], b[1]) for b in self.bombs)
        for e in self.enemies:
            w, h = ENEMY[e["k"]]["spr"].get_size()
            if pr.colliderect(pygame.Rect(e["x"] - w / 2 + 1, e["y"] - h / 2 + 1, w - 2, h - 2)):
                danger = True
                e["hp"] = 0
                e["y"] = H + 50
        if danger:
            self.bombs = [b for b in self.bombs if not pr.inflate(30, 30).collidepoint(b[0], b[1])]
            if self.shield:
                self.shield = 0
                self.inv = 60
                self.sound("hit")
                self.parts.burst(self.px, self.py, (GREEN, WHITE), 12)
            else:
                self.lose_life()

    def lose_life(self):
        self.lives -= 1
        self.parts.burst(self.px, self.py, (WHITE, CYAN, ORANGE, YELLOW), 40, 3.0, 50)
        self.sound("die")
        self.shake = 20
        self.dead_timer = 120 if self.lives > 0 else 150
        self.double = self.rapid = self.shield = 0
        if self.lives <= 0:
            self.say("GAME OVER", 150, RED)

    # ----- draw
    def draw(self, s):
        s.fill(BLACK)
        ox = random.randint(-2, 2) if self.shake else 0
        oy = random.randint(-2, 2) if self.shake else 0
        self.stars.draw(s, ox, oy)
        for p in self.pickups:
            name, color = POWERUPS[p[2]]
            pygame.draw.rect(s, color, (int(p[0]) - 5 + ox, int(p[1]) - 5 + oy, 11, 11), 1)
            draw_text(s, p[2], int(p[0]) - 1 + ox, int(p[1]) - 2 + oy, color, 1, shadow=False)
        for e in self.enemies:
            spr = ENEMY[e["k"]]["spr"]
            if e["flash"]:
                spr = _white(spr)
            s.blit(spr, (int(e["x"] - spr.get_width() / 2) + ox, int(e["y"] - spr.get_height() / 2) + oy))
        if self.boss:
            self.draw_boss(s, ox, oy)
        for b in self.shots:
            pygame.draw.line(s, CYAN, (int(b[0]) + ox, int(b[1]) + oy), (int(b[0] - b[2]) + ox, int(b[1]) + 4 + oy), 2)
        for b in self.bombs:
            c = RED if (self.frame // 4) % 2 else YELLOW
            s.fill(c, (int(b[0]) - 1 + ox, int(b[1]) - 1 + oy, 3, 3))
        if not self.dead_timer and (not self.inv or self.frame % 8 < 5):
            x, y = int(self.px) + ox, int(self.py) + oy
            flame = random.choice((ORANGE, YELLOW, RED))
            s.fill(flame, (x - 1, y + 5, 3, random.randint(2, 5)))
            s.blit(SHIP, (x - 6, y - 4))
            if self.shield:
                if self.shield > 120 or self.frame % 10 < 6:
                    pygame.draw.circle(s, GREEN, (x, y + 1), 11, 1)
        self.parts.draw(s, ox, oy)
        self.draw_hud(s, "WAVE %d" % max(self.wave, 1))
        for i in range(min(self.lives, 6)):
            s.blit(_mini_ship(), (4 + i * 10, H - 9))
        tags = [(k, v) for k, v in (("D", self.double), ("R", self.rapid), ("S", self.shield)) if v]
        for i, (k, v) in enumerate(tags):
            draw_text(s, k, W - 10 - i * 10, H - 9, POWERUPS[k][1])
        self.draw_banner(s)

    def draw_boss(self, s, ox, oy):
        b = self.boss
        x, y = int(b["x"]) + ox, int(b["y"]) + oy
        body = WHITE if b["flash"] else PURPLE
        pygame.draw.ellipse(s, (60, 30, 100), (x - 26, y - 4, 52, 16))
        pygame.draw.ellipse(s, body, (x - 24, y - 6, 48, 14))
        pygame.draw.ellipse(s, CYAN, (x - 10, y - 12, 20, 12))
        pygame.draw.ellipse(s, WHITE, (x - 6, y - 10, 6, 4))
        for i in range(6):
            lit = (self.frame // 8 + i) % 3 == 0
            s.fill(YELLOW if lit else ORANGE, (x - 19 + i * 7, y, 3, 2))
        s.fill(random.choice((ORANGE, RED)), (x - 3, y + 8, 6, random.randint(2, 4)))
        bw = 100
        pygame.draw.rect(s, DARK, (W // 2 - bw // 2, 14, bw, 4))
        pygame.draw.rect(s, RED, (W // 2 - bw // 2, 14, int(bw * max(b["hp"], 0) / b["max"]), 4))

    def autopilot(self):
        held = {"fire"}
        target = None
        if self.boss:
            target = self.boss["x"]
        elif self.enemies:
            target = max(self.enemies, key=lambda e: e["y"])["x"]
        for b in self.bombs:
            if abs(b[0] - self.px) < 12 and 0 < self.py - b[1] < 50:
                target = self.px + (30 if b[0] < self.px else -30)
        if self.pickups:
            target = self.pickups[0][0]
        if target is not None:
            if target < self.px - 3: held.add("left")
            if target > self.px + 3: held.add("right")
        return Controls(held)


_white_cache = {}


def _white(spr):
    s = _white_cache.get(id(spr))
    if s is None:
        s = spr.copy()
        s.fill((255, 255, 255, 0), special_flags=pygame.BLEND_RGBA_MAX)
        _white_cache[id(spr)] = s
    return s


_mini = []


def _mini_ship():
    if not _mini:
        _mini.append(make_sprite(["..#..", ".###.", "#####", "#.#.#"], {"#": CYAN}))
    return _mini[0]


# =====================================================================
#  SIGNAL RUN - snake on a circuit board
# =====================================================================

class SignalRun(Game):
    id = "signal"
    title = "SIGNAL RUN"
    blurb = "COLLECT ELECTRONS. DON'T HIT THE CHIPS OR YOUR OWN TRACE."
    COLS, ROWS, CELL, OY = 32, 22, 10, 18

    def reset(self):
        self.level = 1
        self.parts = Particles()
        self.start_level()

    # ----- boards
    def board(self, n):
        chips, bars = [], []
        k = (n - 1) % 5
        if k == 1:
            chips = [(9, 7, 4, 7), (19, 7, 4, 7)]
        elif k == 2:
            bars = [(4, 6, 24, 1), (4, 15, 24, 1)]
            chips = [(14, 9, 4, 4)]
        elif k == 3:
            chips = [(3, 2, 6, 4), (23, 2, 6, 4), (3, 16, 6, 4), (23, 16, 6, 4), (14, 13, 4, 4)]
        elif k == 4:
            bars = [(10, 0, 1, 9), (10, 14, 1, 8), (21, 0, 1, 9), (21, 14, 1, 8), (13, 4, 6, 1), (13, 17, 6, 1)]
        walls = set()
        for x, y, w, h in chips + bars:
            for i in range(w):
                for j in range(h):
                    walls.add((x + i, y + j))
        return chips, bars, walls

    def start_level(self):
        self.chips, self.bars, self.walls = self.board(self.level)
        self.need = 6 + 2 * self.level
        self.got = 0
        self.speed = max(3, 8 - (self.level - 1) // 2)  # frames per move
        self.respawn()
        self.background = self.render_board()

    def respawn(self):
        self.body = [(5, 11), (4, 11), (3, 11)]
        self.dir = (1, 0)
        self.turns = []
        self.grow = 0
        self.tick = 0
        self.ready = 70
        self.dying = 0
        self.cap = None
        self.place_electron()

    def free_cells(self):
        used = self.walls | set(self.body)
        return [(x, y) for x in range(self.COLS) for y in range(self.ROWS) if (x, y) not in used]

    def place_electron(self):
        cells = [c for c in self.free_cells() if abs(c[0] - self.body[0][0]) + abs(c[1] - self.body[0][1]) > 3]
        self.electron = random.choice(cells) if cells else None

    def render_board(self):
        s = pygame.Surface((W, H))
        s.fill(PCB)
        rng = random.Random(self.level * 77)
        for _ in range(26):  # decorative traces
            x, y = rng.randrange(self.COLS), rng.randrange(self.ROWS)
            dx, dy = rng.choice(((1, 0), (0, 1)))
            length = rng.randint(3, 10)
            p0 = (x * self.CELL + 5, self.OY + y * self.CELL + 5)
            p1 = (min(W - 3, p0[0] + dx * length * self.CELL), min(H - 3, p0[1] + dy * length * self.CELL))
            pygame.draw.line(s, PCB_LINE, p0, p1, 2)
            pygame.draw.circle(s, PCB_LINE, p1, 2)
        for x in range(self.COLS):
            for y in range(self.ROWS):
                s.set_at((x * self.CELL + 5, self.OY + y * self.CELL + 5), PCB_LINE)
        pygame.draw.rect(s, (60, 140, 90), (0, self.OY - 2, W, H - self.OY + 2), 2)
        for x, y, w, h in self.bars:
            pygame.draw.rect(s, (90, 90, 100), (x * self.CELL + 1, self.OY + y * self.CELL + 1, w * self.CELL - 2, h * self.CELL - 2))
        for i, (x, y, w, h) in enumerate(self.chips):
            r = pygame.Rect(x * self.CELL, self.OY + y * self.CELL, w * self.CELL, h * self.CELL)
            for py in range(r.top + 4, r.bottom - 2, 5):  # pins
                s.fill((200, 200, 210), (r.left - 2, py, 3, 2))
                s.fill((200, 200, 210), (r.right - 1, py, 3, 2))
            pygame.draw.rect(s, (30, 30, 36), r.inflate(-2, 0))
            pygame.draw.circle(s, (70, 70, 80), (r.left + 5, r.top + 4), 2)
            label = ("8085", "IC%d" % (i + 1), "CPU", "RAM", "ROM")[i % 5]
            if w * self.CELL > text_width(label) + 4:
                draw_text(s, label, r.centerx, r.centery - 2, GREY, 1, "center", shadow=False)
        return s

    # ----- update
    def update(self, ctl):
        self.frame += 1
        self.parts.update()
        if self.cap:
            self.cap["life"] -= 1
            if self.cap["life"] <= 0:
                self.cap = None
        for a, d in (("up", (0, -1)), ("down", (0, 1)), ("left", (-1, 0)), ("right", (1, 0))):
            if ctl.hit(a) or (ctl.down(a) and not self.turns and d != self.dir):
                last = self.turns[-1] if self.turns else self.dir
                if d != last and d != (-last[0], -last[1]) and len(self.turns) < 3:
                    self.turns.append(d)
        if self.dying:
            self.dying -= 1
            if self.dying == 0:
                if self.lives <= 0:
                    self.finished = True
                else:
                    self.respawn()
            return
        if self.ready:
            self.ready -= 1
            return
        self.tick += 1
        if self.tick < self.speed:
            return
        self.tick = 0
        if self.turns:
            self.dir = self.turns.pop(0)
        hx, hy = self.body[0]
        nx, ny = hx + self.dir[0], hy + self.dir[1]
        tail_moves = self.grow == 0
        body_hit = (nx, ny) in (self.body[:-1] if tail_moves else self.body)
        if not (0 <= nx < self.COLS and 0 <= ny < self.ROWS) or (nx, ny) in self.walls or body_hit:
            self.crash()
            return
        self.body.insert(0, (nx, ny))
        if (nx, ny) == self.electron:
            self.got += 1
            self.grow += 3
            self.score += 10 * self.level
            self.sound("eat")
            self.parts.burst(*self.cell_center(nx, ny), (CYAN, WHITE), 10, 1.5, 20)
            if self.got >= self.need:
                self.level_up()
                return
            self.place_electron()
            if not self.cap and random.random() < 0.3:
                cells = self.free_cells()
                if cells:
                    self.cap = {"pos": random.choice(cells), "life": 400}
        if self.cap and (nx, ny) == self.cap["pos"]:
            self.score += 50 * self.level
            self.sound("pickup")
            self.parts.burst(*self.cell_center(nx, ny), (YELLOW, WHITE), 14, 2.0, 24)
            self.cap = None
        if self.grow:
            self.grow -= 1
        else:
            self.body.pop()

    def cell_center(self, x, y):
        return x * self.CELL + 5, self.OY + y * self.CELL + 5

    def crash(self):
        self.lives -= 1
        self.sound("die")
        for c in self.body[::2]:
            self.parts.burst(*self.cell_center(*c), (COPPER, YELLOW, WHITE), 4, 1.5, 30)
        self.dying = 90 if self.lives > 0 else 140
        if self.lives <= 0:
            self.say("GAME OVER", 140, RED)
        else:
            self.say("SHORT CIRCUIT!", 80, RED)

    def level_up(self):
        self.score += 100 * self.level
        self.level += 1
        self.sound("level")
        self.say("BOARD %d" % self.level, 90, GREEN)
        self.start_level()

    # ----- draw
    def draw(self, s):
        s.blit(self.background, (0, 0))
        C = self.CELL
        if self.electron:
            x, y = self.cell_center(*self.electron)
            r = 3 + (self.frame // 6) % 2
            pygame.draw.circle(s, (30, 110, 130), (x, y), r + 2)
            pygame.draw.circle(s, CYAN, (x, y), r)
            s.fill(WHITE, (x - 1, y - 1, 2, 2))
        if self.cap and (self.cap["life"] > 90 or self.frame % 10 < 6):
            x, y = self.cell_center(*self.cap["pos"])
            s.fill(YELLOW, (x - 4, y - 4, 2, 9))
            s.fill(YELLOW, (x + 2, y - 4, 2, 9))
            s.fill(YELLOW, (x - 7, y, 3, 1))
            s.fill(YELLOW, (x + 4, y, 3, 1))
        if not self.dying:
            n = len(self.body)
            for i in range(n - 1, 0, -1):  # one rectangle per pair of cells = a continuous copper trace
                bx, by = self.body[i]
                px, py = self.body[i - 1]
                shade = 1.0 - 0.45 * i / max(n, 1)
                pygame.draw.rect(s, tuple(int(c * shade) for c in COPPER),
                                 (min(bx, px) * C + 2, self.OY + min(by, py) * C + 2,
                                  (abs(bx - px) + 1) * C - 4, (abs(by - py) + 1) * C - 4))
            hx, hy = self.body[0]
            head = pygame.Rect(hx * C + 1, self.OY + hy * C + 1, C - 2, C - 2)
            pygame.draw.rect(s, (255, 244, 170), head)
            pygame.draw.rect(s, WHITE, head.inflate(-4, -4))
            # signal pulse travelling along the trace
            k = (self.frame // 2) % max(n, 1)
            bx, by = self.body[k]
            s.fill(WHITE, (bx * C + 4, self.OY + by * C + 4, 2, 2))
        self.parts.draw(s)
        s.fill(BLACK, (0, 0, W, self.OY - 3))
        self.draw_hud(s, "BOARD %d" % self.level)
        draw_text(s, "LIVES %d" % self.lives, 4, 10, COPPER)
        bw = 80
        pygame.draw.rect(s, DARK, (W - 4 - bw, 10, bw, 4))
        pygame.draw.rect(s, CYAN, (W - 4 - bw, 10, int(bw * self.got / self.need), 4))
        draw_text(s, "%d/%d" % (self.got, self.need), W - 8 - bw, 10, CYAN, 1, "right")
        if self.ready and not self.dying:
            draw_text(s, "GET READY", W // 2, H // 2 + 20, WHITE, 2, "center")
        self.draw_banner(s)

    def autopilot(self):
        """Breadth-first search to the nearest target, else any safe move."""
        target = self.cap["pos"] if self.cap else self.electron
        head = self.body[0]
        blocked = self.walls | set(self.body[:-1])
        if self.turns:
            return Controls()

        def ok(c):
            return 0 <= c[0] < self.COLS and 0 <= c[1] < self.ROWS and c not in blocked

        first = {}
        frontier = []
        for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            if d == (-self.dir[0], -self.dir[1]):
                continue
            c = (head[0] + d[0], head[1] + d[1])
            if ok(c):
                first[c] = d
                frontier.append(c)
        seen = set(frontier)
        best = None
        while frontier and target:
            nxt = []
            for c in frontier:
                if c == target:
                    best = first[c]
                    break
                for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    n = (c[0] + d[0], c[1] + d[1])
                    if n not in seen and ok(n):
                        seen.add(n)
                        first[n] = first[c]
                        nxt.append(n)
            if best:
                break
            frontier = nxt
        if best is None and first:
            best = max(first.items(), key=lambda kv: self.space(kv[0], blocked))[1]
        names = {(1, 0): "right", (-1, 0): "left", (0, 1): "down", (0, -1): "up"}
        return Controls(pressed=[names[best]] if best and best != self.dir else [])

    def space(self, start, blocked, limit=60):
        seen, stack = {start}, [start]
        while stack and len(seen) < limit:
            c = stack.pop()
            for d in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                n = (c[0] + d[0], c[1] + d[1])
                if n not in seen and 0 <= n[0] < self.COLS and 0 <= n[1] < self.ROWS and n not in blocked:
                    seen.add(n)
                    stack.append(n)
        return len(seen)


# =====================================================================
#  CHIP BREAKER - paddle and bricks
# =====================================================================

BRICK_W, BRICK_H, BRICK_COLS, BRICK_TOP, WALL = 16, 8, 19, 26, 8
BRICK_COLORS = {"1": RED, "2": ORANGE, "3": YELLOW, "4": GREEN, "5": CYAN, "6": PURPLE}
CAPSULES = {"W": ("WIDE PADDLE", BLUE), "M": ("MULTI BALL", MAGENTA), "S": ("SLOW BALL", GREEN), "L": ("EXTRA LIFE", RED)}


def _breaker_levels():
    levels = []
    levels.append(["." * 19] + [str(n) * 19 for n in range(1, 7)])  # rainbow
    levels.append([                                                    # a chip with pins
        "..4.4.4.4.4.4.4.4..",
        "..4.4.4.4.4.4.4.4..",
        ".HHHHHHHHHHHHHHHHH.",
        ".H222222222222222H.",
        ".H2.....333.....2H.",
        ".H222222222222222H.",
        ".HHHHHHHHHHHHHHHHH.",
        "..4.4.4.4.4.4.4.4..",
        "..4.4.4.4.4.4.4.4..",
    ])
    digits = "8085"                                                     # "8085" in bricks
    rows = ["." * 19]
    for y in range(5):
        row = "."
        for i, d in enumerate(digits):
            row += "".join("1356"[i] if c == "#" else "." for c in FONT[d][y])
            row += ".." if i < 3 else ""
        rows.append(row.ljust(19, "."))
    rows.append("." * 19)
    rows.append("2" * 19)
    levels.append(rows)
    diamond = []                                                        # diamond
    for y in range(9):
        k = 4 - abs(4 - y)
        width = 3 + 4 * k
        line = ("6" if y % 2 else "5") * width
        if y == 4:
            line = "H" * width
        diamond.append(line.center(19, "."))
    levels.append(diamond)
    levels.append([                                                     # fortress
        "M.M.M.M.....M.M.M.M",
        "MHHHM.......MHHHM..",
        "M333M...H...M333M..",
        "M333M..H4H..M333M..",
        "MMMMM.H444H.MMMMM..",
        "......H444H........",
        "..5555HHHHH5555....",
    ])
    levels[-1] = [r.ljust(19, ".")[:19] for r in levels[-1]]
    return levels


BREAKER_LEVELS = _breaker_levels()


class ChipBreaker(Game):
    id = "breaker"
    title = "CHIP BREAKER"
    blurb = "SMASH EVERY BRICK. CATCH THE CAPSULES FOR POWER-UPS."

    def reset(self):
        self.level = 1
        self.parts = Particles()
        self.load_level()

    def load_level(self):
        rows = BREAKER_LEVELS[(self.level - 1) % len(BREAKER_LEVELS)]
        self.bricks = []
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if c == ".":
                    continue
                r = pygame.Rect(WALL + x * BRICK_W, BRICK_TOP + y * BRICK_H, BRICK_W - 1, BRICK_H - 1)
                hp = 99 if c == "M" else 2 if c == "H" else 1
                self.bricks.append({"r": r, "c": c, "hp": hp, "flash": 0})
        self.base_speed = 2.2 + 0.25 * ((self.level - 1) % 5) + 0.3 * ((self.level - 1) // 5)
        self.reset_paddle()

    def reset_paddle(self):
        self.pw = 40
        self.px = W / 2
        self.wide = self.slow = 0
        self.balls = [{"x": self.px, "y": H - 22.0, "vx": 0.0, "vy": 0.0, "stuck": True}]
        self.capsules = []
        self.lost_timer = 0
        self.speed = self.base_speed

    def launch(self, ball, offset=0.2):
        ball["stuck"] = False
        self.set_angle(ball, offset)

    def set_angle(self, ball, offset):
        a = max(-1.0, min(1.0, offset)) * math.radians(60)
        sp = self.speed * (0.7 if self.slow else 1.0)
        ball["vx"], ball["vy"] = math.sin(a) * sp, -math.cos(a) * sp

    def update(self, ctl):
        self.frame += 1
        self.parts.update()
        for k in ("wide", "slow"):
            if getattr(self, k):
                setattr(self, k, getattr(self, k) - 1)
        target_w = 64 if self.wide else 40
        self.pw += (target_w - self.pw) * 0.2
        if self.lost_timer:
            self.lost_timer -= 1
            if self.lost_timer == 0:
                if self.lives <= 0:
                    self.finished = True
                else:
                    self.reset_paddle()
            return
        sp = 3.6
        if ctl.down("left"): self.px -= sp
        if ctl.down("right"): self.px += sp
        self.px = max(WALL + self.pw / 2, min(W - WALL - self.pw / 2, self.px))
        for b in self.balls:
            if b["stuck"]:
                b["x"], b["y"] = self.px, H - 22.0
                if ctl.hit("fire") or ctl.hit("start") or ctl.hit("up"):
                    self.launch(b, random.choice((-0.3, 0.3)))
                    self.sound("bounce")
        for b in [b for b in self.balls if not b["stuck"]]:
            self.move_ball(b)
        self.balls = [b for b in self.balls if b["y"] < H + 6]
        if not self.balls:
            self.lives -= 1
            self.sound("die")
            self.lost_timer = 70 if self.lives > 0 else 140
            self.say("GAME OVER" if self.lives <= 0 else "BALL LOST", 120 if self.lives <= 0 else 60, RED)
            return
        for c in self.capsules:
            c[1] += 1.0
        caught = [c for c in self.capsules if H - 20 <= c[1] <= H - 12 and abs(c[0] - self.px) < self.pw / 2 + 5]
        for c in caught:
            self.apply(c[2])
        self.capsules = [c for c in self.capsules if c not in caught and c[1] < H + 8]
        if not any(br["c"] != "M" for br in self.bricks):
            self.score += 500 * self.level
            self.level += 1
            self.sound("level")
            self.say("LEVEL %d" % self.level, 90, GREEN)
            self.load_level()

    def move_ball(self, b):
        steps = 4
        for _ in range(steps):
            b["x"] += b["vx"] / steps
            b["y"] += b["vy"] / steps
            if b["x"] < WALL + 2:
                b["x"], b["vx"] = WALL + 2, abs(b["vx"])
                self.sound("bounce")
            if b["x"] > W - WALL - 2:
                b["x"], b["vx"] = W - WALL - 2, -abs(b["vx"])
                self.sound("bounce")
            if b["y"] < 20:
                b["y"], b["vy"] = 20, abs(b["vy"])
                self.sound("bounce")
            # paddle
            py = H - 18
            if b["vy"] > 0 and py - 2 <= b["y"] <= py + 4 and abs(b["x"] - self.px) <= self.pw / 2 + 2:
                self.speed = min(self.speed + 0.03, self.base_speed + 1.6)
                self.set_angle(b, (b["x"] - self.px) / (self.pw / 2))
                b["y"] = py - 2
                self.sound("bounce")
            # bricks
            br_hit = None
            ball_r = pygame.Rect(b["x"] - 2, b["y"] - 2, 4, 4)
            for br in self.bricks:
                if br["r"].colliderect(ball_r):
                    br_hit = br
                    break
            if br_hit:
                r = br_hit["r"]
                ox = min(ball_r.right - r.left, r.right - ball_r.left)
                oy = min(ball_r.bottom - r.top, r.bottom - ball_r.top)
                if ox < oy:
                    b["vx"] = -b["vx"]
                    b["x"] += math.copysign(ox, b["vx"])
                else:
                    b["vy"] = -b["vy"]
                    b["y"] += math.copysign(oy, b["vy"])
                self.damage(br_hit)

    def damage(self, br):
        if br["c"] == "M":
            br["flash"] = 6
            self.sound("bounce")
            return
        br["hp"] -= 1
        br["flash"] = 6
        if br["hp"] > 0:
            self.sound("hit")
            self.score += 20
            return
        self.bricks.remove(br)
        self.score += 100 if br["c"] == "H" else 50
        color = BRICK_COLORS.get(br["c"], GREY)
        self.parts.burst(br["r"].centerx, br["r"].centery, (color, WHITE), 10, 1.5, 22)
        self.sound("brick")
        if random.random() < 0.12 and len(self.capsules) < 3:
            self.capsules.append([br["r"].centerx, br["r"].centery, random.choice("WWMMSL")])

    def apply(self, kind):
        self.say(CAPSULES[kind][0], 60, CAPSULES[kind][1])
        self.sound("power")
        self.score += 100
        if kind == "W":
            self.wide = 900
        elif kind == "S":
            self.slow = 600
            for b in self.balls:
                if not b["stuck"]:
                    self.set_angle(b, b["vx"] / (math.hypot(b["vx"], b["vy"]) or 1) * 1.15)
        elif kind == "L":
            self.lives += 1
        elif kind == "M":
            for src in [b for b in self.balls if not b["stuck"]][:1] or self.balls[:1]:
                for off in (-0.6, 0.6):
                    nb = dict(src, stuck=False)
                    self.set_angle(nb, off)
                    self.balls.append(nb)

    def draw(self, s):
        s.fill((12, 14, 30))
        for y in range(BRICK_TOP - 6, H, 12):  # faint grid
            s.fill((18, 20, 40), (WALL, y, W - 2 * WALL, 1))
        s.fill((70, 72, 96), (0, 16, WALL, H))
        s.fill((70, 72, 96), (W - WALL, 16, WALL, H))
        s.fill((70, 72, 96), (0, 14, W, 4))
        for br in self.bricks:
            r = br["r"]
            if br["flash"]:
                br["flash"] -= 1
                pygame.draw.rect(s, WHITE, r)
                continue
            if br["c"] == "M":
                pygame.draw.rect(s, (150, 150, 165), r)
                s.fill((210, 210, 220), (r.left, r.top, r.width, 1))
                s.fill((90, 90, 100), (r.left, r.bottom - 1, r.width, 1))
            elif br["c"] == "H":
                c = (200, 200, 215) if br["hp"] > 1 else (140, 140, 160)
                pygame.draw.rect(s, c, r)
                s.fill((100, 100, 120), (r.left + 2, r.top + 3, r.width - 4, 1))
            else:
                c = BRICK_COLORS[br["c"]]
                pygame.draw.rect(s, c, r)
                s.fill(tuple(min(255, v + 60) for v in c), (r.left, r.top, r.width, 1))
                s.fill(tuple(v // 2 for v in c), (r.left, r.bottom - 1, r.width, 1))
        for x, y, k in self.capsules:
            color = CAPSULES[k][1]
            pygame.draw.rect(s, color, (int(x) - 7, int(y) - 3, 14, 7))
            draw_text(s, k, int(x) - 1, int(y) - 2, WHITE, 1, shadow=False)
        if not self.lost_timer or self.lives > 0 and self.lost_timer < 40:
            pw = int(self.pw)
            r = pygame.Rect(int(self.px) - pw // 2, H - 18, pw, 5)
            pygame.draw.rect(s, (90, 120, 240), r)
            s.fill(WHITE, (r.left + 3, r.top + 1, r.width - 6, 1))
            s.fill(RED, (r.left, r.top, 3, r.height))
            s.fill(RED, (r.right - 3, r.top, 3, r.height))
        for b in self.balls:
            s.fill(WHITE, (int(b["x"]) - 2, int(b["y"]) - 2, 4, 4))
            s.fill(CYAN, (int(b["x"]) - 1, int(b["y"]) - 1, 2, 2))
        self.parts.draw(s)
        self.draw_hud(s, "LEVEL %d" % self.level)
        for i in range(min(self.lives, 8)):
            s.fill((90, 120, 240), (WALL + 2 + i * 12, H - 6, 9, 3))
        if any(b["stuck"] for b in self.balls) and not self.lost_timer:
            draw_text(s, "PRESS FIRE", W // 2, H // 2 + 30, WHITE, 1, "center")
        self.draw_banner(s)

    def autopilot(self):
        held, pressed = set(), set()
        free = [b for b in self.balls if not b["stuck"]]
        if not free:
            pressed.add("fire")
            target = W / 2
        else:
            b = max(free, key=lambda b: b["y"] if b["vy"] > 0 else -1)
            target = b["x"] + (6 if (self.frame // 300) % 2 else -6)
            if self.capsules and b["vy"] < 0:
                target = self.capsules[0][0]
        if target < self.px - 3: held.add("left")
        if target > self.px + 3: held.add("right")
        return Controls(held, pressed)


GAMES = [StarSweeper, SignalRun, ChipBreaker]
GAME_BY_ID = {g.id: g for g in GAMES}


# =====================================================================
#  Scenes: menu, play, name entry, high scores
# =====================================================================

class Menu:
    def __init__(self, app, selected=0):
        self.app = app
        self.sel = selected
        self.t = 0
        self.idle = 0
        self.stars = Starfield(90)

    def items(self):
        a = self.app
        return [g.title for g in GAMES] + ["HIGH SCORES", "SCANLINES: %s" % ("ON" if a.scanlines else "OFF"),
                                           "SOUND: %s" % ("ON" if a.sound.on else "OFF"), "QUIT"]

    def update(self, ctl):
        self.t += 1
        self.idle = 0 if ctl.held or ctl.pressed else self.idle + 1
        self.stars.update(0.6)
        n = len(self.items())
        if ctl.hit("up"):
            self.sel = (self.sel - 1) % n
            self.app.sound.play("select")
        if ctl.hit("down"):
            self.sel = (self.sel + 1) % n
            self.app.sound.play("select")
        choose = ctl.hit("fire") or ctl.hit("start")
        toggle = choose or ctl.hit("left") or ctl.hit("right")
        if self.sel < len(GAMES) and choose:
            self.app.sound.play("start")
            self.app.scene = Play(self.app, GAMES[self.sel](self.app))
        elif self.sel == len(GAMES) and choose:
            self.app.scene = Scores(self.app)
        elif self.sel == len(GAMES) + 1 and toggle:
            self.app.scanlines = not self.app.scanlines
            self.app.save_settings()
        elif self.sel == len(GAMES) + 2 and toggle:
            self.app.sound.on = not self.app.sound.on
            self.app.sound.play("select")
            self.app.save_settings()
        elif self.sel == len(GAMES) + 3 and choose:
            self.app.running = False
        elif ctl.hit("back"):
            self.app.running = False
        if self.idle > FPS * 20:  # attract mode
            self.app.scene = Play(self.app, random.choice(GAMES)(self.app), demo=True)

    def draw(self, s):
        s.fill(BLACK)
        self.stars.draw(s)
        title = "PI ARCADE"
        colors = (RED, ORANGE, YELLOW, GREEN, CYAN, BLUE, PURPLE, MAGENTA)
        x0 = W // 2 - text_width(title, 6) // 2
        for i, ch in enumerate(title):
            y = 22 + int(math.sin(self.t * 0.08 + i * 0.6) * 3)
            draw_text(s, ch, x0 + i * 24, y, colors[(i + self.t // 10) % len(colors)], 6)
        draw_text(s, "3 RETRO GAMES FOR RASPBERRY PI", W // 2, 62, GREY, 1, "center")
        for i, item in enumerate(self.items()):
            y = 84 + i * 15 + (6 if i >= len(GAMES) else 0)
            on = i == self.sel
            color = YELLOW if on else (WHITE if i < len(GAMES) else GREY)
            draw_text(s, item, W // 2, y, color, 2 if i < len(GAMES) else 1, "center")
            if on and self.t % 30 < 20:
                w = text_width(item, 2 if i < len(GAMES) else 1)
                draw_text(s, ">", W // 2 - w // 2 - 14, y, YELLOW, 2 if i < len(GAMES) else 1)
        if self.sel < len(GAMES):
            g = GAMES[self.sel]
            draw_text(s, g.blurb, W // 2, 206, CYAN, 1, "center")
            draw_text(s, "HIGH SCORE %d" % self.app.best(g.id), W // 2, 216, YELLOW, 1, "center")
        draw_text(s, "ARROWS MOVE   SPACE FIRE   ENTER PAUSE   ESC BACK   F11 FULL SCREEN", W // 2, 230, DARK, 1, "center")


class Play:
    def __init__(self, app, game, demo=False):
        self.app, self.game, self.demo = app, game, demo
        self.paused = False
        self.t = 0

    def update(self, ctl):
        self.t += 1
        if self.demo:
            if ctl.any_hit() or self.game.finished or self.t > FPS * 40:
                self.app.scene = Menu(self.app)
                return
            mute = self.app.sound.on
            self.app.sound.on = False
            self.game.update(self.game.autopilot())
            self.app.sound.on = mute
            return
        if ctl.hit("start"):
            self.paused = not self.paused
            self.app.sound.play("select")
            return
        if ctl.hit("back"):
            self.app.scene = Menu(self.app, GAMES.index(type(self.game)))
            return
        if self.paused:
            return
        self.game.update(ctl)
        if self.game.finished:
            self.app.sound.play("over")
            score = self.game.score
            if self.app.qualifies(self.game.id, score):
                self.app.scene = NameEntry(self.app, self.game.id, score)
            else:
                self.app.scene = Scores(self.app, self.game.id, last=score)

    def draw(self, s):
        self.game.draw(s)
        if self.demo:
            if self.t % 60 < 40:
                draw_text(s, "DEMO - PRESS ANY BUTTON", W // 2, H - 20, YELLOW, 1, "center")
            draw_text(s, self.game.title, W // 2, 30, WHITE, 2, "center")
        if self.paused:
            s.fill(BLACK, (W // 2 - 70, H // 2 - 24, 140, 48))
            pygame.draw.rect(s, YELLOW, (W // 2 - 70, H // 2 - 24, 140, 48), 1)
            draw_text(s, "PAUSED", W // 2, H // 2 - 14, YELLOW, 3, "center")
            draw_text(s, "ENTER RESUME   ESC MENU", W // 2, H // 2 + 10, WHITE, 1, "center")


class NameEntry:
    LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 "

    def __init__(self, app, game_id, score):
        self.app, self.game_id, self.score = app, game_id, score
        self.name = [0, 0, 0]
        self.pos = 0
        self.t = 0
        self.repeat = 0

    def update(self, ctl):
        self.t += 1
        step = 0
        if ctl.hit("up"): step = 1
        if ctl.hit("down"): step = -1
        if ctl.down("up") or ctl.down("down"):
            self.repeat += 1
            if self.repeat > 20 and self.repeat % 5 == 0:
                step = 1 if ctl.down("up") else -1
        else:
            self.repeat = 0
        if step:
            self.name[self.pos] = (self.name[self.pos] + step) % len(self.LETTERS)
            self.app.sound.play("select")
        if ctl.hit("left"):
            self.pos = max(0, self.pos - 1)
        if ctl.hit("right"):
            self.pos = min(2, self.pos + 1)
        if ctl.hit("fire"):
            if self.pos < 2:
                self.pos += 1
                self.app.sound.play("select")
            else:
                self.done()
        if ctl.hit("start"):
            self.done()

    def done(self):
        name = "".join(self.LETTERS[i] for i in self.name).strip() or "???"
        self.app.add_score(self.game_id, name, self.score)
        self.app.sound.play("level")
        self.app.scene = Scores(self.app, self.game_id, last=self.score, name=name)

    def draw(self, s):
        s.fill(BLACK)
        title = GAME_BY_ID[self.game_id].title
        draw_text(s, "NEW HIGH SCORE!", W // 2, 30, YELLOW if self.t % 20 < 12 else ORANGE, 3, "center")
        draw_text(s, title, W // 2, 64, CYAN, 2, "center")
        draw_text(s, str(self.score), W // 2, 84, WHITE, 3, "center")
        draw_text(s, "ENTER YOUR INITIALS", W // 2, 120, GREY, 1, "center")
        for i in range(3):
            ch = self.LETTERS[self.name[i]]
            x = W // 2 - 36 + i * 28
            color = YELLOW if i == self.pos else WHITE
            draw_text(s, ch if ch != " " else "_", x, 136, color, 5)
            if i == self.pos and self.t % 30 < 20:
                draw_text(s, "-", x + 2, 164, YELLOW, 3)
        draw_text(s, "UP/DOWN LETTER   LEFT/RIGHT MOVE   FIRE NEXT   ENTER DONE", W // 2, 200, GREY, 1, "center")


class Scores:
    def __init__(self, app, game_id=None, last=None, name=None):
        self.app = app
        self.idx = GAMES.index(GAME_BY_ID[game_id]) if game_id else 0
        self.last, self.name = last, name
        self.t = 0
        self.from_game = game_id is not None

    def update(self, ctl):
        self.t += 1
        if ctl.hit("left"):
            self.idx = (self.idx - 1) % len(GAMES)
            self.last = None
        if ctl.hit("right"):
            self.idx = (self.idx + 1) % len(GAMES)
            self.last = None
        if self.t > 20 and (ctl.hit("fire") or ctl.hit("start") or ctl.hit("back")):
            self.app.scene = Menu(self.app, self.idx if self.from_game else len(GAMES))

    def draw(self, s):
        s.fill(BLACK)
        g = GAMES[self.idx]
        if self.last is not None:
            draw_text(s, "GAME OVER", W // 2, 14, RED, 3, "center")
            draw_text(s, "YOUR SCORE %d" % self.last, W // 2, 40, WHITE, 1, "center")
        else:
            draw_text(s, "HIGH SCORES", W // 2, 14, YELLOW, 3, "center")
        draw_text(s, "< %s >" % g.title, W // 2, 64, CYAN, 2, "center")
        table = self.app.scores.get(g.id, [])
        for i in range(5):
            y = 92 + i * 18
            if i < len(table):
                name, score = table[i]
                mine = self.name and name == self.name and score == self.last
                color = YELLOW if mine and self.t % 20 < 14 else WHITE
                draw_text(s, "%d. %-3s" % (i + 1, name), W // 2 - 70, y, color, 2)
                draw_text(s, str(score), W // 2 + 70, y, color, 2, "right")
            else:
                draw_text(s, "%d. ---" % (i + 1), W // 2 - 70, y, DARK, 2)
        draw_text(s, "LEFT/RIGHT OTHER GAMES   FIRE CONTINUE", W // 2, 210, GREY, 1, "center")


# =====================================================================
#  App
# =====================================================================

class App:
    def __init__(self, args):
        pygame.mixer.pre_init(Sounds.RATE, -16, 1, 512)
        pygame.init()
        pygame.display.set_caption("PI ARCADE")
        self.args = args
        self.settings = self.load_json(SCORE_FILE).get("_settings", {})
        self.scanlines = self.settings.get("scanlines", True) and not args.no_scanlines
        info = pygame.display.Info()
        fit = max(1, min((info.current_w or 960) * 9 // 10 // W, (info.current_h or 720) * 9 // 10 // H))
        self.scale = args.scale or min(3, fit)
        self.fullscreen = args.fullscreen
        self.set_mode()
        pygame.mouse.set_visible(not self.fullscreen)
        self.canvas = pygame.Surface((W, H))
        self.clock = pygame.time.Clock()
        self.sound = Sounds(not args.mute)
        self.sound.on = self.settings.get("sound", True) and not args.mute
        self.scores = {k: v for k, v in self.load_json(SCORE_FILE).items() if not k.startswith("_")}
        self.inputs = InputManager(self, gpio_pins(args.pins) if args.gpio else None)
        self.running = True
        self._overlay = {}
        self.scene = Play(self, GAME_BY_ID[args.game](self)) if args.game else Menu(self)

    def set_mode(self):
        if self.fullscreen:
            self.screen = pygame.display.set_mode((0, 0), pygame.FULLSCREEN)
        else:
            self.screen = pygame.display.set_mode((W * self.scale, H * self.scale))

    def toggle_fullscreen(self):
        self.fullscreen = not self.fullscreen
        self.set_mode()
        pygame.mouse.set_visible(not self.fullscreen)

    # ----- scores & settings
    @staticmethod
    def load_json(path):
        try:
            with open(path) as fh:
                data = json.load(fh)
            return data if isinstance(data, dict) else {}
        except (OSError, ValueError):
            return {}

    def save_json(self):
        data = dict(self.scores)
        data["_settings"] = {"scanlines": self.scanlines, "sound": self.sound.on}
        try:
            with open(SCORE_FILE, "w") as fh:
                json.dump(data, fh, indent=1)
        except OSError:
            pass

    save_settings = save_json

    def best(self, game_id):
        table = self.scores.get(game_id) or []
        return table[0][1] if table else 0

    def qualifies(self, game_id, score):
        table = self.scores.get(game_id) or []
        return score > 0 and (len(table) < 5 or score > table[-1][1])

    def add_score(self, game_id, name, score):
        table = self.scores.setdefault(game_id, [])
        table.append([name, score])
        table.sort(key=lambda e: -e[1])
        del table[5:]
        self.save_json()

    # ----- main loop
    def frame(self):
        ctl = self.inputs.poll()
        self.scene.update(ctl)
        self.scene.draw(self.canvas)
        self.present()

    def present(self):
        sw, sh = self.screen.get_size()
        scale = max(1, min(sw // W, sh // H))
        out = pygame.transform.scale(self.canvas, (W * scale, H * scale))
        if self.scanlines and scale >= 2:
            out.blit(self.overlay(scale), (0, 0))
        self.screen.fill((0, 0, 0))
        self.screen.blit(out, ((sw - W * scale) // 2, (sh - H * scale) // 2))
        pygame.display.flip()

    def overlay(self, scale):
        ov = self._overlay.get(scale)
        if ov is None:
            ov = pygame.Surface((W * scale, H * scale), pygame.SRCALPHA)
            for y in range(scale - 1, H * scale, scale):
                ov.fill((0, 0, 0, 80 if scale >= 3 else 50), (0, y, W * scale, 1))
            self._overlay[scale] = ov
        return ov

    def run(self):
        try:
            while self.running:
                self.frame()
                self.clock.tick(FPS)
        finally:
            self.inputs.close()
            pygame.quit()


def gpio_pins(spec):
    pins = dict(DEFAULT_GPIO)
    if spec:
        for part in spec.split(","):
            name, _, num = part.partition("=")
            if name.strip() not in pins:
                raise SystemExit("Unknown button '%s' in --pins (use %s)" % (name, ", ".join(ACTIONS)))
            pins[name.strip()] = int(num)
    return pins


def build_parser():
    p = argparse.ArgumentParser(
        prog="pi_arcade.py", description="PI ARCADE - three original retro games for Raspberry Pi.",
        epilog="GPIO buttons (each button between the pin and GND): " +
               ", ".join("%s=GPIO%d" % kv for kv in DEFAULT_GPIO.items()) +
               ".  Change them with e.g. --pins fire=12,start=16")
    p.add_argument("--fullscreen", action="store_true", help="start in full screen (F11 toggles)")
    p.add_argument("--game", choices=sorted(GAME_BY_ID), help="start a game straight away")
    p.add_argument("--scale", type=int, choices=range(1, 9), metavar="N", help="window size N x 320x240")
    p.add_argument("--no-scanlines", action="store_true", help="turn off the CRT scanline effect")
    p.add_argument("--mute", action="store_true", help="no sound")
    p.add_argument("--gpio", action="store_true", help="read arcade buttons from the GPIO pins")
    p.add_argument("--pins", metavar="NAME=N,...", help="change GPIO pins, e.g. fire=12,start=16")
    p.add_argument("--version", action="version", version="PI ARCADE " + __version__)
    return p


def main(argv=None):
    args = build_parser().parse_args(argv)
    try:
        App(args).run()
    except RuntimeError as e:
        print("Error: %s" % e, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
