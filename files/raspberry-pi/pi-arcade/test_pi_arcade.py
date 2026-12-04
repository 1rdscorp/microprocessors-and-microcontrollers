#!/usr/bin/env python3
"""Tests for PI ARCADE. They run without a screen or sound card:  python3 test_pi_arcade.py"""
import os
import sys
import tempfile
import unittest

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("SDL_AUDIODRIVER", "dummy")
os.environ["HOME"] = tempfile.mkdtemp()  # keep test high scores out of the real home folder
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pi_arcade as A  # noqa: E402

A.SCORE_FILE = os.path.join(os.environ["HOME"], "scores.json")


class ArcadeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = A.App(A.build_parser().parse_args(["--scale", "2", "--mute"]))

    @classmethod
    def tearDownClass(cls):
        A.pygame.quit()

    def play(self, game, frames):
        for _ in range(frames):
            if game.finished:
                break
            game.update(game.autopilot())
            game.draw(self.app.canvas)
        return game

    def test_star_sweeper_autopilot(self):
        g = self.play(A.StarSweeper(self.app), 3000)
        self.assertGreater(g.score, 0)
        self.assertGreaterEqual(g.wave, 2)

    def test_star_sweeper_boss_and_powerups(self):
        g = A.StarSweeper(self.app)
        g.wave = 4
        g.wave_gap = 1
        self.play(g, 5)
        self.assertIsNotNone(g.boss)
        g.boss["hp"] = 1
        g.boss["y"] = 40
        g.shots.append([g.boss["x"], g.boss["y"], 0, -1])
        g.collisions()
        self.assertIsNone(g.boss)
        self.assertTrue(g.pickups)
        g.pickups[0][:2] = [g.px, g.py]
        g.collisions()
        self.assertTrue(g.double or g.rapid or g.shield)

    def test_signal_run_autopilot_clears_boards(self):
        g = self.play(A.SignalRun(self.app), 6000)
        self.assertGreaterEqual(g.level, 2)
        self.assertGreater(g.score, 0)

    def test_signal_run_crash(self):
        g = A.SignalRun(self.app)
        g.ready = 0
        g.dir = (-1, 0)
        g.body = [(0, 5), (1, 5), (2, 5)]
        for _ in range(g.speed + 1):
            g.update(A.Controls())
        self.assertEqual(g.lives, 2)

    def test_signal_run_boards_leave_start_free(self):
        g = A.SignalRun(self.app)
        for level in range(1, 11):
            _, _, walls = g.board(level)
            for cell in [(3, 11), (4, 11), (5, 11), (6, 11), (7, 11)]:
                self.assertNotIn(cell, walls, "board %d" % level)

    def test_chip_breaker_autopilot(self):
        g = A.ChipBreaker(self.app)
        before = len(g.bricks)
        self.play(g, 3000)
        self.assertLess(len(g.bricks), before)

    def test_chip_breaker_levels(self):
        self.assertEqual(len(A.BREAKER_LEVELS), 5)
        for rows in A.BREAKER_LEVELS:
            for row in rows:
                self.assertEqual(len(row), A.BRICK_COLS, row)
                self.assertTrue(set(row) <= set(".123456HM"), row)

    def test_chip_breaker_level_clear(self):
        g = A.ChipBreaker(self.app)
        g.bricks = [b for b in g.bricks if b["c"] == "M"]
        g.update(A.Controls())
        self.assertEqual(g.level, 2)

    def test_chip_breaker_power_ups(self):
        g = A.ChipBreaker(self.app)
        g.launch(g.balls[0])
        g.apply("M")
        self.assertEqual(len(g.balls), 3)
        lives = g.lives
        g.apply("L")
        self.assertEqual(g.lives, lives + 1)

    def test_font_covers_all_text(self):
        texts = [g.title + g.blurb for g in A.GAMES] + [v[0] for v in A.POWERUPS.values()] + \
                [v[0] for v in A.CAPSULES.values()] + [A.NameEntry.LETTERS]
        for t in texts:
            for ch in t.upper():
                self.assertIn(ch, A.FONT, repr(ch))

    def test_high_scores(self):
        app = self.app
        app.scores = {}
        self.assertFalse(app.qualifies("star", 0))
        for i, score in enumerate((500, 100, 900, 300, 700, 50)):
            if app.qualifies("star", score):
                app.add_score("star", "P%d" % i, score)
        self.assertEqual([s for _, s in app.scores["star"]], [900, 700, 500, 300, 100])
        self.assertFalse(app.qualifies("star", 99))
        self.assertTrue(app.qualifies("star", 101))
        self.assertEqual(A.App.load_json(A.SCORE_FILE)["star"][0], ["P2", 900])

    def test_scene_flow(self):
        app = self.app
        app.scene = A.Menu(app)
        app.scene.update(A.Controls(pressed=["fire"]))
        self.assertIsInstance(app.scene, A.Play)
        app.scene.update(A.Controls(pressed=["start"]))
        self.assertTrue(app.scene.paused)
        app.scene.update(A.Controls(pressed=["back"]))
        self.assertIsInstance(app.scene, A.Menu)
        for _ in range(A.FPS * 20 + 2):
            app.scene.update(A.Controls())
        self.assertTrue(isinstance(app.scene, A.Play) and app.scene.demo)
        app.frame()  # one real frame through input, draw and scaling

    def test_name_entry(self):
        app = self.app
        app.scores = {}
        ne = A.NameEntry(app, "signal", 1234)
        for key in ("up", "fire", "up", "up", "fire", "down", "start"):
            ne.update(A.Controls(pressed=[key]))
        self.assertEqual(app.scores["signal"][0][1], 1234)
        self.assertEqual(app.scores["signal"][0][0], "BC")

    def test_gpio_buttons(self):
        try:
            from gpiozero import Device
            from gpiozero.pins.mock import MockFactory
        except ImportError:
            self.skipTest("gpiozero not installed")
        Device.pin_factory = MockFactory()
        try:
            im = A.InputManager(self.app, A.gpio_pins(None))
            Device.pin_factory.pin(A.DEFAULT_GPIO["fire"]).drive_low()   # button pressed (to GND)
            Device.pin_factory.pin(A.DEFAULT_GPIO["left"]).drive_low()
            ctl = im.poll()
            self.assertTrue(ctl.down("fire") and ctl.hit("fire") and ctl.down("left"))
            self.assertFalse(im.poll().hit("fire"))                      # held, not pressed again
            Device.pin_factory.pin(A.DEFAULT_GPIO["fire"]).drive_high()
            self.assertFalse(im.poll().down("fire"))
            im.close()
        finally:
            Device.pin_factory.reset()

    def test_gpio_pins_option(self):
        pins = A.gpio_pins("fire=12,start=16")
        self.assertEqual((pins["fire"], pins["start"], pins["up"]), (12, 16, 17))
        with self.assertRaises(SystemExit):
            A.gpio_pins("jump=3")


if __name__ == "__main__":
    unittest.main(verbosity=1)
