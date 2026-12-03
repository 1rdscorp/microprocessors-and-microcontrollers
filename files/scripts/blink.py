#!/usr/bin/env python3
"""Blink an LED connected to GPIO 17 (physical pin 11).

Wiring: GPIO 17 -> 330 ohm resistor -> LED long leg; LED short leg -> GND.
Run:    python3 blink.py      (press Ctrl+C to stop)
"""
from gpiozero import LED
from signal import pause

led = LED(17)
led.blink(on_time=0.5, off_time=0.5)  # blinks in the background

print("Blinking LED on GPIO 17 - press Ctrl+C to stop")
pause()
