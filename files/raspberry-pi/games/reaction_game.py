#!/usr/bin/env python3
"""Reaction Timer - a tiny GPIO game for Raspberry Pi.

Wiring:
  LED    : GPIO 17 -> 330 ohm resistor -> LED long leg, LED short leg -> GND
  Button : GPIO 2  -> button -> GND

Wait for the LED to light up, then press the button as fast as you can.
Press too early and you lose the round!
"""
from gpiozero import LED, Button
from time import sleep, monotonic
from random import uniform

led = LED(17)
button = Button(2)
best = None

print("REACTION TIMER - press Ctrl+C to quit\n")

try:
    while True:
        input("Press Enter to start a round...")
        print("Get ready...")
        led.off()

        wait = uniform(2, 5)
        start_wait = monotonic()
        too_early = False
        while monotonic() - start_wait < wait:
            if button.is_pressed:
                too_early = True
                break
            sleep(0.005)

        if too_early:
            print("Too early! Wait for the light.\n")
            button.wait_for_release()
            continue

        led.on()
        start = monotonic()
        button.wait_for_press()
        reaction = monotonic() - start
        led.off()

        ms = int(reaction * 1000)
        if best is None or ms < best:
            best = ms
            print(f"{ms} ms - NEW BEST!\n")
        else:
            print(f"{ms} ms  (best: {best} ms)\n")
        button.wait_for_release()
except KeyboardInterrupt:
    led.off()
    print("\nThanks for playing!")
