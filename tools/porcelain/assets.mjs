#!/usr/bin/env node
// Makes Porcelain's own pictures and audio from nothing but arithmetic: the wallpaper, the plugin's icon, the menu
// sounds and the music loop. Everything here is original to this theme. Needs Node 18+ and ffmpeg.
//
//     node tools/assets.mjs
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(dirname(fileURLToPath(import.meta.url)));
const PACK = join(HERE, "pack", "porcelain");
const PLUGIN = join(HERE, "plugin", "porcelain");
const TMP = join(HERE, "tools", ".tmp");
for (const d of [PACK, PLUGIN, TMP, join(PACK, "sounds"), join(PACK, "music"), join(PLUGIN, "sounds"), join(PLUGIN, "music")]) mkdirSync(d, { recursive: true });

// ------------------------------------------------------------------ pictures

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc(buf) { let c = 0xFFFFFFFF; for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0); out.write(type, 4, "ascii"); data.copy(out, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
/** A PNG from w × h RGBA bytes. */
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
/** How far inside a rounded rectangle a point is, in pixels (negative outside). */
function inside(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - hw + r, qy = Math.abs(y - cy) - hh + r;
  return -(Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r);
}

function wallpaper() {
  const w = 1920, h = 1080, px = Buffer.alloc(w * h * 4);
  const top = hex("#F7F9FB"), bottom = hex("#DFE5EB");
  let seed = 7;
  const noise = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 - 0.5);
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1), line = y % 9 === 0 ? -5 : y % 9 === 1 ? 3 : 0;   // the faint ruled lines of a console menu
    for (let x = 0; x < w; x++) {
      const glow = Math.exp(-(((x - w / 2) / (w * 0.55)) ** 2 + ((y - h * 0.3) / (h * 0.6)) ** 2)) * 7;
      // a low, wide swell of light along the bottom, where the dock sits in Big Picture
      const swell = clamp(1 - Math.abs(y - (h * 0.9 - Math.cos((x / w - 0.5) * Math.PI) * 60)) / 170) ** 2 * 6;
      const d = noise() * 1.6, i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) px[i + c] = clamp(mix(top[c], bottom[c], t * t * 0.6 + t * 0.4) + glow + swell + line + d, 0, 255);
      px[i + 3] = 255;
    }
  }
  const file = join(TMP, "wallpaper.png");
  writeFileSync(file, png(w, h, px));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-q:v", "3", join(PACK, "wallpaper.jpg")]);
}

/** The plugin's icon: four tiles on a pale square, the first one lit. Drawn at 3× and averaged down for smooth edges. */
function icon() {
  const S = 192, K = 3, big = S * K, acc = new Float64Array(S * S * 4);
  const tiles = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  const cyan = hex("#2FB4F0"), edge = hex("#C3CCD5"), white = [255, 255, 255], lit = hex("#E4F6FE");
  for (let y = 0; y < big; y++) for (let x = 0; x < big; x++) {
    const u = (x + 0.5) / K, v = (y + 0.5) / K;
    let col = [0, 0, 0], a = clamp(inside(u, v, 96, 96, 92, 92, 42) + 0.5);
    const t = v / S;
    col = [mix(248, 219, t), mix(250, 226, t), mix(252, 234, t)];
    if (inside(u, v, 96, 96, 92, 92, 42) < 2.2) col = edge;
    tiles.forEach(([sx, sy], n) => {
      const cx = 96 + sx * 37, cy = 96 + sy * 27, d = inside(u, v, cx, cy, 31, 21, 8);
      const first = n === 0;
      if (first) { const g = clamp(1 + d / 9) * 0.55; if (d < 0) col = col.map((c, i) => mix(c, cyan[i], g * g)); }   // its glow
      if (d > 0) {
        const fill = first ? lit : white, shade = clamp((v - (cy - 21)) / 42);
        let c = fill.map((f) => f - shade * 14);
        if (d < (first ? 3.2 : 1.6)) c = first ? cyan : edge;
        const k = clamp(d + 0.5);
        col = col.map((o, i) => mix(o, c[i], k));
      }
    });
    const i = (Math.floor(y / K) * S + Math.floor(x / K)) * 4;
    acc[i] += col[0] * a; acc[i + 1] += col[1] * a; acc[i + 2] += col[2] * a; acc[i + 3] += a;
  }
  const px = Buffer.alloc(S * S * 4);
  for (let i = 0; i < S * S * 4; i += 4) {
    const a = acc[i + 3];
    for (let c = 0; c < 3; c++) px[i + c] = a ? Math.round(acc[i + c] / a) : 0;
    px[i + 3] = Math.round(a / (K * K) * 255);
  }
  writeFileSync(join(PLUGIN, "icon.png"), png(S, S, px));
}

// ------------------------------------------------------------------ audio

const SR = 44100;
function wav(file, left, right = left) {
  const n = left.length, out = Buffer.alloc(44 + n * 4);
  out.write("RIFF", 0); out.writeUInt32LE(36 + n * 4, 4); out.write("WAVEfmt ", 8); out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20); out.writeUInt16LE(2, 22); out.writeUInt32LE(SR, 24); out.writeUInt32LE(SR * 4, 28);
  out.writeUInt16LE(4, 32); out.writeUInt16LE(16, 34); out.write("data", 36); out.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    out.writeInt16LE(Math.round(clamp(left[i], -1, 1) * 32767), 44 + i * 4);
    out.writeInt16LE(Math.round(clamp(right[i], -1, 1) * 32767), 46 + i * 4);
  }
  writeFileSync(file, out);
}
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** A soft mallet: a sine with a quick bright partial on top, dying away. Added into [buf] at [at] seconds, wrapping round. */
function mallet(buf, at, midi, vol, len = 1.1, bright = 0.35) {
  const f = hz(midi), n = Math.floor(len * SR), start = Math.floor(at * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, env = Math.min(1, t / 0.004) * Math.exp(-t * 4.2 / len) * Math.min(1, (n - i) / 400);
    const s = Math.sin(2 * Math.PI * f * t) + bright * Math.exp(-t * 18) * Math.sin(2 * Math.PI * f * 4 * t) + 0.12 * Math.exp(-t * 7) * Math.sin(2 * Math.PI * f * 2 * t);
    buf[(start + i) % buf.length] += s * env * vol;
  }
}
/** A slow, breathy pad note. */
function pad(buf, at, midi, vol, len) {
  const f = hz(midi), n = Math.floor(len * SR), start = Math.floor(at * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, env = Math.min(1, t / 0.7) * Math.min(1, (len - t) / 0.9);
    const wob = 1 + 0.0025 * Math.sin(2 * Math.PI * 4.3 * t);
    const s = Math.sin(2 * Math.PI * f * wob * t) + 0.22 * Math.sin(2 * Math.PI * f * 2 * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.003 * t);
    buf[(start + i) % buf.length] += s * env * env * vol;
  }
}
function bass(buf, at, midi, vol, len) {
  const f = hz(midi), n = Math.floor(len * SR), start = Math.floor(at * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, env = Math.min(1, t / 0.02) * Math.exp(-t * 1.6) * Math.min(1, (len - t) / 0.05);
    buf[(start + i) % buf.length] += (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * t)) * env * vol;
  }
}
function brush(buf, at, vol, rand) {
  const n = Math.floor(0.07 * SR), start = Math.floor(at * SR);
  let last = 0;
  for (let i = 0; i < n; i++) {
    const white = rand() * 2 - 1, high = white - last; last = white;   // a crude high-pass: only the hiss
    buf[(start + i) % buf.length] += high * Math.exp(-i / SR * 60) * vol;
  }
}

/** A soft kick: a low sine falling in pitch. */
function kick(buf, at, vol) {
  const n = Math.floor(0.22 * SR), start = Math.floor(at * SR);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR; ph += 2 * Math.PI * (48 + 70 * Math.exp(-t * 38)) / SR;
    buf[(start + i) % buf.length] += Math.sin(ph) * Math.exp(-t * 15) * Math.min(1, t / 0.002) * vol;
  }
}
/** A rim click: a short woody tick. */
function rim(buf, at, vol, rand) {
  const n = Math.floor(0.05 * SR), start = Math.floor(at * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    buf[(start + i) % buf.length] += (Math.sin(2 * Math.PI * 1760 * t) * 0.6 + Math.sin(2 * Math.PI * 820 * t) * 0.5 + (rand() * 2 - 1) * 0.25) * Math.exp(-t * 95) * vol;
  }
}
/** An electric-piano stab: a warm tone with a bell on its attack. */
function keys(buf, at, midi, vol, len) {
  const f = hz(midi), n = Math.floor(len * SR), start = Math.floor(at * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, env = Math.min(1, t / 0.006) * Math.exp(-t * 3.2 / len) * Math.min(1, (n - i) / 600);
    const s = Math.sin(2 * Math.PI * f * t + 0.9 * Math.exp(-t * 9) * Math.sin(2 * Math.PI * f * 3 * t)) + 0.18 * Math.sin(2 * Math.PI * f * 2 * t);
    buf[(start + i) % buf.length] += s * env * vol;
  }
}

/** A hand clap: three quick bursts of mid noise, then a short tail. */
function clap(buf, at, vol, rand) {
  const n = Math.floor(0.16 * SR), start = Math.floor(at * SR);
  let lp = 0, last = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, white = rand() * 2 - 1;
    lp += (white - lp) * 0.55; const band = lp - last * 0.6; last = lp;      // crude band-pass
    const bursts = Math.exp(-((t % 0.011) * 260)) * (t < 0.033 ? 1 : 0) + (t >= 0.033 ? Math.exp(-(t - 0.033) * 34) : 0);
    buf[(start + i) % buf.length] += band * bursts * vol;
  }
}
/** A bright plucked synth for the tune: a few harmonics that close down fast, a little vibrato on held notes. */
function pluck(buf, at, midi, vol, len) {
  const f = hz(midi), n = Math.floor(len * SR), start = Math.floor(at * SR);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR, env = Math.min(1, t / 0.003) * (0.35 + 0.65 * Math.exp(-t * 9)) * Math.min(1, (n - i) / 900);
    ph += 2 * Math.PI * f * (1 + (t > 0.18 ? 0.004 * Math.sin(2 * Math.PI * 5.5 * t) : 0)) / SR;
    const open = Math.exp(-t * 7);
    const s = Math.sin(ph) + 0.5 * open * Math.sin(2 * ph) + 0.33 * open * Math.sin(3 * ph) + 0.2 * open * open * Math.sin(4 * ph) + 0.12 * Math.sin(2 * ph);
    buf[(start + i) % buf.length] += s * env * vol;
  }
}
/** A round, punchy synth bass note. */
function sbass(buf, at, midi, vol, len) {
  const f = hz(midi), n = Math.floor(len * SR), start = Math.floor(at * SR);
  for (let i = 0; i < n; i++) {
    const t = i / SR, env = Math.min(1, t / 0.004) * Math.exp(-t * 5.5) * Math.min(1, (n - i) / 300), open = Math.exp(-t * 14);
    buf[(start + i) % buf.length] += (Math.sin(2 * Math.PI * f * t) + 0.5 * open * Math.sin(4 * Math.PI * f * t) + 0.3 * open * Math.sin(6 * Math.PI * f * t)) * env * vol;
  }
}

/**
 * The menu's tune: bright and quick, 126 to the minute, in F, written out rather than left to chance. Thirty-two bars,
 * A A B A: a plucked tune over chords that stab on the off-beats, a bass bouncing in octaves, a running arpeggio, a
 * kick on every beat, claps on two and four and hats between. The second A is doubled an octave up; the B lifts.
 */
function music() {
  const beat = 60 / 126, e = beat / 2, x16 = beat / 4, bars = 32, total = Math.round(bars * 4 * beat * SR);
  const L = new Float64Array(total), R = new Float64Array(total), mel = new Float64Array(total), arp = new Float64Array(total);
  let seed = 20261228;
  const rand = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  // Chords: [bass root, the voicing]
  const F = [41, [53, 57, 60, 65]], C = [36, [52, 55, 60, 64]], Dm = [38, [53, 57, 62, 65]], Bb = [34, [53, 58, 62, 65]], Am = [33, [52, 57, 60, 64]];
  const partA = [F, C, Dm, Bb, F, C, Dm, Bb], partB = [Bb, C, Am, Dm, Bb, C, F, C];
  // The tune, bar by bar: [eighth it starts on, note, eighths it lasts]
  const hook = [[0, 81, 1], [1, 84, 1], [2, 81, 1], [3, 77, 2], [5, 79, 1], [6, 81, 2]];
  const tuneA = [
    hook,
    [[0, 79, 3], [3, 76, 1], [4, 79, 2], [6, 84, 2]],
    [[0, 86, 1], [1, 84, 1], [2, 81, 1], [3, 77, 2], [5, 81, 1], [6, 84, 2]],
    [[0, 82, 3], [3, 81, 1], [4, 77, 2], [6, 74, 2]],
    hook,
    [[0, 79, 2], [2, 84, 2], [4, 88, 3], [7, 86, 1]],
    [[0, 84, 1], [1, 81, 1], [2, 77, 1], [3, 81, 2], [5, 84, 1], [6, 86, 2]],
    [[0, 84, 2], [2, 82, 1], [3, 81, 3], [6, 79, 2]],
  ];
  const tuneB = [
    [[0, 74, 1], [1, 77, 1], [2, 82, 2], [4, 86, 2], [6, 82, 2]],
    [[0, 76, 1], [1, 79, 1], [2, 84, 2], [4, 88, 2], [6, 84, 2]],
    [[0, 81, 3], [3, 84, 1], [4, 88, 2], [6, 84, 2]],
    [[0, 86, 3], [3, 84, 1], [4, 81, 4]],
    [[0, 74, 1], [1, 77, 1], [2, 82, 2], [4, 86, 2], [6, 89, 2]],
    [[0, 88, 2], [2, 84, 2], [4, 79, 2], [6, 84, 2]],
    [[0, 81, 1], [1, 84, 1], [2, 89, 4], [6, 84, 2]],
    [[0, 79, 1], [1, 81, 1], [2, 82, 1], [3, 84, 1], [4, 86, 1], [5, 88, 1], [6, 84, 2]],
  ];
  const form = [[partA, tuneA, "a"], [partA, tuneA, "a2"], [partB, tuneB, "b"], [partA, tuneA, "a3"]];
  form.forEach(([chords, tune, part], section) => {
    for (let b = 0; b < 8; b++) {
      const bar = section * 8 + b, t0 = bar * 4 * beat, [root, voicing] = chords[b], lift = part === "b";
      // Chords stab on the off-beats, short and bright.
      [1, 3, 4.5, 7].forEach((x, k) => voicing.forEach((n, i) => keys(i % 2 ? L : R, t0 + x * e, n + 12, k === 2 ? 0.03 : 0.036, 0.55 * beat)));
      // The bass bounces in octaves on every eighth, with a walk up at the end of the bar.
      for (let x = 0; x < 8; x++) {
        const note = x === 7 ? root + 12 + (lift ? 7 : 5) : root + (x % 2 ? 24 : 12);
        const v = x % 2 ? 0.12 : 0.2;
        sbass(L, t0 + x * e, note, v, 0.9 * e); sbass(R, t0 + x * e, note, v, 0.9 * e);
      }
      // A running arpeggio in sixteenths, up through the chord and back.
      const run = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 2, 1, 3];
      run.forEach((step, x) => pluck(arp, t0 + x * x16, voicing[step] + 24, x % 4 === 0 ? 0.03 : 0.02, 0.9 * x16 + 0.05));
      // Drums: kick on every beat, clap on two and four, hats between and a quiet sixteenth shuffle.
      for (let q = 0; q < 4; q++) { kick(L, t0 + q * beat, 0.34); kick(R, t0 + q * beat, 0.34); }
      [1, 3].forEach((q) => { clap(L, t0 + q * beat, 0.16, rand); clap(R, t0 + q * beat, 0.19, rand); });
      for (let x = 0; x < 16; x++) {
        const loud = x % 4 === 2 ? 0.05 : x % 2 ? 0.014 : 0.008;
        brush(x % 2 ? R : L, t0 + x * x16, loud, rand); brush(x % 2 ? L : R, t0 + x * x16, loud * 0.6, rand);
      }
      if (b === 7) [4, 5, 6, 6.5, 7, 7.5].forEach((x, k) => { clap(k % 2 ? L : R, t0 + x * e, 0.05 + k * 0.016, rand); });   // a fill into the next part
      if (b === 0 && section > 0) { for (let x = 0; x < 6; x++) { brush(L, t0 + x * 0.012, 0.05, rand); brush(R, t0 + x * 0.015, 0.05, rand); } }   // a splash on the way in
      // The tune.
      let notes = tune[b];
      if (b === 7 && part === "a3") notes = [[0, 84, 2], [2, 81, 2], [4, 77, 4]];
      notes.forEach(([x, n, len]) => {
        pluck(mel, t0 + x * e, n, len >= 3 ? 0.17 : 0.15, Math.max(0.28, len * e * 1.05));
        if (part === "a2" || part === "a3") mallet(mel, t0 + x * e, n + 12, 0.05, Math.max(0.5, len * e), 0.6);   // doubled an octave up, like a bell
        if (lift) pluck(mel, t0 + x * e, n - 12, 0.05, Math.max(0.25, len * e));
      });
      // A warm pad under the B, where the tune lifts.
      if (lift) voicing.forEach((n, i) => pad(i % 2 ? L : R, t0, n + 12, 0.012, 4 * beat + 0.4));
    }
  });
  // The tune sits in the middle with a short echo to the right; the arpeggio is wide, echoing from side to side.
  const d1 = Math.round(1.5 * e * SR), d2 = Math.round(3 * x16 * SR);
  for (let i = 0; i < total; i++) {
    const dry = mel[i], echo = mel[(i - d1 + total) % total] * 0.2;
    L[i] += dry * 0.56 + echo * 0.4 + arp[i] * 0.9 + arp[(i - d2 + total) % total] * 0.3;
    R[i] += dry * 0.5 + echo + arp[i] * 0.4 + arp[(i - d2 + total) % total] * 0.8;
  }
  // A gentle limit so the kick doesn't set the level for everything else, then the level.
  let peak = 0;
  for (let i = 0; i < total; i++) { L[i] = Math.tanh(L[i] * 1.6); R[i] = Math.tanh(R[i] * 1.6); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); }
  const gain = 0.7 / peak;
  for (let i = 0; i < total; i++) { L[i] *= gain; R[i] *= gain; }
  const file = join(TMP, "afternoon.wav");
  wav(file, L, R);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-c:a", "libopus", "-b:a", "112k", join(PACK, "music", "afternoon.ogg")]);
  copyFileSync(join(PACK, "music", "afternoon.ogg"), join(PLUGIN, "music", "afternoon.ogg"));
}

/** A menu sound: notes as [start seconds, midi, volume, length, brightness]. */
function sound(name, len, notes, where = "both") {
  const buf = new Float64Array(Math.round(len * SR));
  for (const [at, midi, vol, l, bright] of notes) mallet(buf, at, midi, vol, Math.min(l, len - at), bright ?? 0.3);
  for (let i = 0; i < 300; i++) buf[buf.length - 1 - i] *= i / 300;   // no click at the cut
  if (where !== "plugin") wav(join(PACK, "sounds", name + ".wav"), buf);
  if (where !== "theme") wav(join(PLUGIN, "sounds", name + ".wav"), buf);
}

/** A short knock: filtered noise over a low thump, for something going into place. */
function knock(buf, at, vol, low = 110) {
  let seed = 7, last = 0;
  const start = Math.round(at * SR);
  for (let i = 0; i < SR * 0.12 && start + i < buf.length; i++) {
    const t = i / SR;
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    last += ((seed / 0x3fffffff - 1) - last) * 0.35;   // noise with the hiss taken off
    buf[start + i] += vol * (last * Math.exp(-t * 90) * 0.7 + Math.sin(2 * Math.PI * low * t * (1 - t * 2)) * Math.exp(-t * 34));
  }
}

function sounds() {
  {  // a game going in: a slide, then two knocks as it seats
    const buf = new Float64Array(Math.round(0.34 * SR));
    knock(buf, 0.0, 0.22, 180); knock(buf, 0.1, 0.5, 120); knock(buf, 0.17, 0.26, 90);
    wav(join(PLUGIN, "sounds", "insert.wav"), buf);
  }
  sound("power", 0.8, [[0, 60, 0.2, 0.7, 0.1], [0.1, 72, 0.26, 0.65, 0.3], [0.22, 79, 0.3, 0.55, 0.5]], "plugin");
  sound("move", 0.11, [[0, 84, 0.34, 0.1, 0.5]]);
  sound("select", 0.3, [[0, 79, 0.36, 0.2], [0.07, 86, 0.4, 0.23]]);
  sound("back", 0.28, [[0, 81, 0.34, 0.18], [0.07, 74, 0.36, 0.21]]);
  sound("tab", 0.2, [[0, 77, 0.26, 0.14, 0.2], [0.045, 81, 0.26, 0.15, 0.2]]);
  sound("menu", 0.3, [[0, 72, 0.3, 0.2], [0.06, 76, 0.3, 0.2], [0.12, 79, 0.32, 0.18]]);
  sound("favorite", 0.38, [[0, 81, 0.3, 0.2], [0.08, 84, 0.3, 0.2], [0.16, 88, 0.36, 0.22, 0.5]]);
  sound("edge", 0.14, [[0, 57, 0.4, 0.13, 0.05]]);
  sound("launch", 0.95, [[0, 65, 0.24, 0.9], [0.09, 69, 0.24, 0.8], [0.18, 72, 0.26, 0.75], [0.27, 76, 0.28, 0.65], [0.38, 81, 0.32, 0.55, 0.5]]);
  sound("opening", 0.95, [[0, 60, 0.22, 0.9], [0.12, 67, 0.24, 0.8], [0.24, 72, 0.26, 0.7], [0.36, 76, 0.3, 0.58, 0.45]], "plugin");
}

if (process.env.ONLY === "music") music(); else { wallpaper(); icon(); sounds(); music(); }   // ONLY=music: just the tune
rmSync(TMP, { recursive: true, force: true });
console.log("Porcelain's wallpaper, icon, sounds and music are made.");
