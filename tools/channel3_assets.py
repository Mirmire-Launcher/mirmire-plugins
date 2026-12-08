#!/usr/bin/env python3
"""Makes Channel 3's menu sounds and its icon from nothing but arithmetic, so they're ours to share.

    python3 tools/channel3_assets.py

Writes plugins/channel-3/sounds/*.wav (square and noise waves, as an old console's sound chip made them) and
plugins/channel-3/icon.png. No dependencies beyond Python 3.8.
"""
import math
import random
import struct
import wave
import zlib
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "plugins" / "channel-3"
RATE = 22050


def write(path, samples):
    peak = max(1e-9, max(abs(s) for s in samples))
    scale = min(1.0, 0.8 / peak) * 32767
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes(struct.pack("<%dh" % len(samples), *(int(s * scale) for s in samples)))


def chip(notes, length, level=1.0, duty=0.5, decay=None):
    """notes: (start seconds, Hz, seconds it sounds). A pulse wave at [duty], each note held flat and cut, as a chip does;
    with [decay] it dies away instead."""
    out = [0.0] * int(length * RATE)
    for start, hz, held in notes:
        first, n = int(start * RATE), int(held * RATE)
        for i in range(n):
            if first + i >= len(out):
                break
            t = i / RATE
            env = math.exp(-t / decay) if decay else 1.0
            edge = min(1.0, i / 40, (n - i) / 60)                      # no click going in or out
            out[first + i] += level * env * edge * (1.0 if (t * hz) % 1.0 < duty else -1.0)
    return out


def hiss(length, level=1.0, decay=0.05, step=3, seed=3):
    """Noise held for [step] samples at a time, the way a chip's noise channel sounds, dying away."""
    rnd, out, v = random.Random(seed), [], 0.0
    for i in range(int(length * RATE)):
        if i % step == 0:
            v = rnd.uniform(-1, 1)
        out.append(level * v * math.exp(-(i / RATE) / decay) * min(1.0, i / 30))
    return out


def mixed(*parts):
    out = [0.0] * max(len(p) for p in parts)
    for p in parts:
        for i, v in enumerate(p):
            out[i] += v
    return out


SOUNDS = {
    "move": chip([(0, 1568, 0.028)], 0.045, 0.5, 0.25),
    "edge": chip([(0, 196, 0.05)], 0.07, 0.5, 0.5),
    "select": chip([(0, 988, 0.05), (0.05, 1319, 0.11)], 0.2, 0.6, 0.25, decay=0.12),
    "back": chip([(0, 784, 0.05), (0.05, 523, 0.09)], 0.17, 0.55, 0.25, decay=0.1),
    # Changing channel: the clunk of the dial and a breath of static.
    "tab": mixed(chip([(0, 131, 0.03)], 0.16, 0.7, 0.5), hiss(0.16, 0.5, 0.045)),
    "menu": chip([(0, 659, 0.05), (0.05, 880, 0.05), (0.1, 1319, 0.1)], 0.24, 0.55, 0.125, decay=0.14),
    "favorite": chip([(0, 1047, 0.06), (0.06, 1319, 0.06), (0.12, 1568, 0.06), (0.18, 2093, 0.16)], 0.4, 0.55, 0.25, decay=0.16),
    # A game starting: a rising run, then the set switching off.
    "launch": mixed(chip([(i * 0.045, hz, 0.05) for i, hz in enumerate([523, 659, 784, 1047, 1319, 1568])] + [(0.27, 2093, 0.3)], 0.75, 0.55, 0.25, decay=0.2),
                    hiss(0.75, 0.0)),
}


def png(path, size, pixel):
    """A PNG of [size] square; pixel(x, y) gives (r, g, b, a), each 0 to 255."""
    rows = b"".join(b"\x00" + bytes(v for x in range(size) for v in pixel(x, y)) for y in range(size))
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(rows, 9)) + chunk(b"IEND", b""))


def box(x, y, x0, y0, x1, y1, r):
    """Whether (x, y) is inside the rounded rectangle."""
    if not (x0 <= x <= x1 and y0 <= y <= y1):
        return False
    cx, cy = min(max(x, x0 + r), x1 - r), min(max(y, y0 + r), y1 - r)
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r


# The "3" on the screen, in the plugin's own five-by-seven dots.
THREE = ["01110", "10001", "00001", "00110", "00001", "10001", "01110"]


def icon_at(x, y):
    """The icon, on a 192 grid: the catalog's dark tile, a television, a blue screen with scanlines and an amber 3."""
    if not box(x, y, 0, 0, 191, 191, 42):
        return None
    # The aerials.
    for (ax, ay, bx, by) in ((70, 18, 92, 46), (122, 18, 100, 46)):
        t = max(0.0, min(1.0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
        if (x - (ax + t * (bx - ax))) ** 2 + (y - (ay + t * (by - ay))) ** 2 <= 9:
            return (124, 120, 134)
    if box(x, y, 28, 44, 164, 156, 18):                                           # the set
        if box(x, y, 40, 56, 128, 144, 14):                                       # the tube
            gx, gy = (x - 62) // 7, (y - 76) // 7
            if 0 <= gx < 5 and 0 <= gy < 7 and THREE[int(gy)][int(gx)] == "1":
                return (255, 198, 74)
            shade = 0.72 if int(y) % 6 >= 4 else 1.0                              # scanlines
            return (int(52 * shade), int(92 * shade), int(214 * shade))
        if (x - 146) ** 2 + (y - 74) ** 2 <= 49 or (x - 146) ** 2 + (y - 98) ** 2 <= 49:   # two knobs
            return (124, 120, 134)
        if 138 <= x <= 154 and 116 <= y <= 142 and int(y) % 6 < 3:                # the speaker
            return (32, 30, 38)
        return (62, 59, 70)
    if (box(x, y, 50, 156, 66, 168, 3) or box(x, y, 126, 156, 142, 168, 3)):      # its feet
        return (62, 59, 70)
    return (22, 21, 27)


def icon_pixel(x, y):
    """Four samples to a pixel, so curves come out smooth."""
    r = g = b = a = 0
    for dx in (0.25, 0.75):
        for dy in (0.25, 0.75):
            c = icon_at(x + dx, y + dy)
            if c:
                r += c[0]; g += c[1]; b += c[2]; a += 255
    n = max(1, a // 255)
    return (r // n, g // n, b // n, a // 4)


if __name__ == "__main__":
    for name, samples in SOUNDS.items():
        fade = int(0.006 * RATE)
        for i in range(min(fade, len(samples))):
            samples[-1 - i] *= i / fade
        write(OUT / "sounds" / f"{name}.wav", samples)
    png(OUT / "icon.png", 192, icon_pixel)
    print("wrote", ", ".join(sorted(SOUNDS)), "and icon.png")
