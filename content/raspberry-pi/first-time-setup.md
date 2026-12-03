This tutorial takes you from an empty microSD card to a working, up-to-date Raspberry Pi.

## What you need

| Item | Notes |
|---|---|
| Raspberry Pi | Pi 5, Pi 4, Pi 3 or Pi Zero 2 W |
| microSD card | 16 GB or larger, Class 10 / A1 or better |
| Power supply | Use the official one. Pi 5 needs a 5 V / 5 A USB-C supply, Pi 4 a 5 V / 3 A USB-C supply |
| Screen, keyboard and mouse | Optional if you set up SSH (headless) |
| Another computer | To write the SD card |

## Step 1 — Install Raspberry Pi Imager

Download and install [Raspberry Pi Imager](#/i/raspberry-pi-imager) on your Windows, macOS or Linux computer.

## Step 2 — Write the operating system

1. Insert the microSD card into your computer.
2. Open Imager and choose your **Raspberry Pi device**.
3. Choose **Raspberry Pi OS (64-bit)** as the operating system.
4. Choose your microSD card as the **storage**.
5. When Imager offers to **customise settings**, set:
   - a hostname (e.g. `mypi`)
   - your username and password
   - your Wi-Fi name, password and country
   - **Enable SSH** if you want to log in from another computer
6. Click **Write** and wait for it to finish and verify.

> **Warning:** Writing erases everything on the card. Double-check you picked the right drive.

## Step 3 — First boot

1. Put the card in the Pi.
2. Connect the screen, keyboard and mouse (or just the network for headless use).
3. Plug in the power supply **last**.

The first boot takes a little longer while the file system expands.

## Step 4 — Update everything

Open a **Terminal** and run:

```bash
sudo apt update
sudo apt full-upgrade -y
sudo reboot
```

## Step 5 — Log in remotely (optional)

From another computer on the same network:

```bash
ssh yourusername@mypi.local
```

If `.local` names don't work on your network, find the IP address on the Pi with `hostname -I`.

## Step 6 — Useful settings

Run the configuration tool to change interfaces (I²C, SPI, VNC), localisation and more:

```bash
sudo raspi-config
```

---

**Next:** try [Blink an LED with Python](#/i/blink-an-led) or keep the [Linux command cheat sheet](#/i/linux-command-cheat-sheet) handy.
