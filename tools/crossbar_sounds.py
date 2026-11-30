#!/usr/bin/env python3
"""Makes Crossbar's menu sounds and its background music from nothing but sine waves, so they're ours to share.

    python3 tools/crossbar_sounds.py

Writes plugins/crossbar/sounds/*.wav and plugins/crossbar/music/drift.ogg (the music needs ffmpeg to pack it).
No dependencies beyond Python 3.8.
"""
import math
import struct
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "plugins" / "crossbar"
TAU = math.tau


def write(path, samples, rate, channels=1):
    peak = max(1e-9, max(abs(s) for s in samples))
    scale = min(1.0, 0.89 / peak) * 32767
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(channels); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes(struct.pack("<%dh" % len(samples), *(int(s * scale) for s in samples)))


# ------------------------------------------------------------------ Menu sounds: short, soft, glassy

RATE = 44100


def tone(notes, length, decay, level=1.0, shimmer=0.0):
    """notes: (start seconds, Hz at its start, Hz at its end). Each rings out with [decay] seconds to a third."""
    out = [0.0] * int(length * RATE)
    for start, f0, f1 in notes:
        phase, first = 0.0, int(start * RATE)
        for i in range(first, len(out)):
            t = (i - first) / RATE
            f = f0 + (f1 - f0) * min(1.0, t / max(1e-6, length - start))
            phase += TAU * f / RATE
            attack = min(1.0, t / 0.004)                      # no click at the start
            env = attack * math.exp(-t / decay) * level
            out[i] += env * (math.sin(phase) + 0.22 * math.sin(2 * phase) + shimmer * math.sin(3.01 * phase))
    fade = int(0.008 * RATE)                                   # and none at the end
    for i in range(fade):
        out[-1 - i] *= i / fade
    return out


SOUNDS = {
    "move": tone([(0, 1320, 1180)], 0.07, 0.016, 0.55),
    "tab": tone([(0, 880, 990), (0.03, 1320, 1320)], 0.11, 0.028, 0.6),
    "select": tone([(0, 784, 784), (0.07, 1175, 1175)], 0.26, 0.06, 0.8, 0.08),
    "back": tone([(0, 880, 880), (0.07, 587, 587)], 0.24, 0.055, 0.7),
    "menu": tone([(0, 523, 523), (0.0, 784, 784), (0.05, 1047, 1047)], 0.32, 0.08, 0.6, 0.06),
    "favorite": tone([(0, 880, 880), (0.07, 1109, 1109), (0.14, 1319, 1319)], 0.42, 0.09, 0.7, 0.1),
    "launch": tone([(0, 392, 392), (0.09, 587, 587), (0.18, 784, 784), (0.27, 1175, 1175), (0.27, 1568, 1568)], 0.95, 0.22, 0.75, 0.12),
    "edge": tone([(0, 196, 150)], 0.1, 0.03, 0.7),
}

# ------------------------------------------------------------------ Music: four slow chords that fade through each other

MUSIC_RATE = 22050
BAR = 16.0                     # seconds a chord holds
CHORDS = [                     # D major 9, B minor 7, G major 7, A 6
    [146.83, 220.00, 329.63, 369.99, 554.37],
    [123.47, 185.00, 293.66, 440.00, 493.88],
    [98.00, 146.83, 246.94, 369.99, 587.33],
    [110.00, 164.81, 277.18, 369.99, 659.26],
]
ATTACK, RELEASE = 6.0, 9.0


def music():
    """One loop, stereo. Notes that are still fading when the loop ends carry on at its start, so it repeats without a seam."""
    total = int(len(CHORDS) * BAR * MUSIC_RATE)
    left, right = [0.0] * total, [0.0] * total
    for c, chord in enumerate(CHORDS):
        begin = int(c * BAR * MUSIC_RATE)
        span = int((BAR + RELEASE) * MUSIC_RATE)
        for n, hz in enumerate(chord):
            level = 0.9 / (1 + n * 0.55)                       # the low notes carry it
            wander = 0.08 + 0.05 * n                           # each note swells at its own pace
            pa = pb = 0.0
            da, db = TAU * hz * 0.9985 / MUSIC_RATE, TAU * hz * 1.0015 / MUSIC_RATE
            for i in range(span):
                t = i / MUSIC_RATE
                env = min(1.0, t / ATTACK) ** 2 if t < BAR else max(0.0, 1 - (t - BAR) / RELEASE) ** 2
                env *= level * (0.8 + 0.2 * math.sin(TAU * wander * t + n))
                pa += da; pb += db
                a, b = math.sin(pa), math.sin(pb)
                at = (begin + i) % total
                left[at] += env * (a + 0.35 * b)                # the two detuned halves lean to opposite sides
                right[at] += env * (b + 0.35 * a)
    out = [0.0] * (2 * total)
    out[0::2], out[1::2] = left, right
    return out


def main():
    for name, samples in SOUNDS.items():
        write(OUT / "sounds" / f"{name}.wav", samples, RATE)
        print(f"sounds/{name}.wav")
    with tempfile.TemporaryDirectory() as tmp:
        raw = Path(tmp) / "drift.wav"
        write(raw, music(), MUSIC_RATE, channels=2)
        target = OUT / "music" / "drift.ogg"
        target.parent.mkdir(parents=True, exist_ok=True)
        done = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(raw), "-ar", "48000", "-c:a", "libopus", "-b:a", "56k", str(target)])
        if done.returncode:
            sys.exit("ffmpeg couldn't pack the music")
        print(f"music/drift.ogg ({target.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
