// What tools/others.mjs cuts out of each console's model and how the console loads a game. See others.mjs.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The matrix that makes [x], [y], [z] the axes and [o] the origin. */
const frame = (x, y, z, o) => [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * o[0] + x[1] * o[1] + x[2] * o[2]), -(y[0] * o[0] + y[1] * o[1] + y[2] * o[2]), -(z[0] * o[0] + z[1] * o[1] + z[2] * o[2]), 1];

const FLAT = [-0.7071068, 0, 0, 0.7071068], BACK = [0, 1, 0, 0], SIDE = [0, 0, 0.7071068, 0.7071068];
const DARK = [0.01, 0.01, 0.012];
/**
 * A console's loading steps, each a whole state of the scene (Cartouche's launch.json, see its
 * docs/adding-a-launch-animation.md): the first one in full, then for each later one only what changes.
 */
function play(parts, ...list) {
  let now = { console: { pose: 0, bob: 0, sway: 0, px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, scale: 1 }, disc: { dx: 0, dy: 0, inRow: 1, lift: 0, rx: 0, ry: 0, spin: 0, visible: 0 }, parts: Object.fromEntries(parts.map((p) => [p, 0])), fx: { black: 0, fade: 0 } };
  return list.map((s, i) => {
    now = { console: { ...now.console, ...s.console }, disc: { ...now.disc, ...s.disc }, parts: { ...now.parts, ...s.parts }, fx: { ...now.fx, ...s.fx } };
    return { dur: i ? s.dur ?? 0.4 : 0, ease: s.ease || "inOut", hold: s.hold || 0, ...now };
  });
}
const ALIVE = { bob: 0.25, sway: 3.5 };

export const SPECS = {
  // Top loader. The lid and the two buttons are shells of their own; the well and spindle under the lid, and the
  // power light, are Porcelain's (the model has a flat deck there).
  saturn: {
    nodes: { Lid: ["m0c1", "m1c445"], PowerButton: ["m2"] },
    add: [
      { node: "Well", shape: "cylinder", at: [0, 0.6465, 0.11], r: 0.61, h: 0.004, color: [0.012, 0.012, 0.014], rough: 0.9 },
      { node: "Well", shape: "cylinder", at: [0, 0.659, 0.11], r: 0.075, h: 0.026, color: [0.42, 0.43, 0.45], rough: 0.35, metal: 0.6 },
      { node: "Light", shape: "cylinder", at: [-0.5, 0.638, 0.974], r: 0.022, h: 0.006, color: [0.03, 0.14, 0.05], rough: 0.3 },
    ],
    medium: "ps1_cd", seat: { at: [0, 0.664, 0.11], turn: FLAT, way: [0, 0, 1] },
    parts: [
      { property: "lid_degrees", role: "OPENING", open: 64, moves: [{ node: "Lid", hinge: [0, 0.64, -0.61], axis: [-1, 0, 0] }] },
      { property: "power_mm", role: "POWER", open: 1.2, moves: [{ node: "PowerButton", slide: [0, -0.012, 0] }] },
      { property: "light_energy", role: "LIGHT", open: 3, glows: [{ node: "Light", color: [0.15, 1, 0.3] }] },
    ],
    choice: 3,
    steps: play(["lid_degrees", "power_mm", "light_energy"],
      { hold: 0.15, console: { py: -1.5, rx: 30, ry: -50, scale: 0.46 }, disc: { lift: 9 } },
      { dur: 0.7, console: { ...ALIVE, py: -2.2, rx: 36, ry: -22, scale: 0.56 } },
      { dur: 0.5, ease: "outBack", parts: { lid_degrees: 64 } },
      { dur: 0.5, ease: "out", disc: { visible: 1 } },
      { dur: 0.45, disc: { inRow: 0, lift: 5.5, dy: -3.5, rx: -28 } },
      { dur: 0.3, ease: "in", hold: 0.08, disc: { lift: 0, dy: 0, rx: 0 } },
      { dur: 0.4, ease: "in", disc: { spin: 15 } },
      { dur: 0.45, hold: 0.15, parts: { lid_degrees: 0, power_mm: 1.2, light_energy: 3 } },
      { dur: 0.3, ease: "in", hold: 0.3, fx: { black: 1 } }),
  },

  // Slot loader: nothing opens. The disc goes into the slot, the icons by it light, the power light comes on.
  ps3: {
    nodes: { Light: ["m6c0"], DiscLight: ["m0c6", "m0c7", "m0c8", "m0c9"] },
    medium: "ps2_dvd", seat: { at: [0.809, 0.772, 0.28], turn: FLAT, way: [0, -1, 0] },
    parts: [
      { property: "disc_energy", open: 2.5, glows: [{ node: "DiscLight", color: [0.25, 0.55, 1] }] },
      { property: "light_energy", role: "LIGHT", open: 2.5, glows: [{ node: "Light", color: [0.2, 1, 0.35] }] },
    ],
    choice: 2,
    steps: play(["disc_energy", "light_energy"],
      { hold: 0.15, console: { py: -1, rx: 10, ry: -55, scale: 0.4 }, disc: { lift: 13 } },
      { dur: 0.7, console: { ...ALIVE, py: -2, rx: 16, ry: -26, scale: 0.5 } },
      { dur: 0.5, ease: "out", disc: { visible: 1 } },
      { dur: 0.45, disc: { inRow: 0 } },
      { dur: 0.3, ease: "out", hold: 0.15, disc: { lift: 8 }, parts: { disc_energy: 2.5 } },
      { dur: 0.4, ease: "in", hold: 0.1, disc: { lift: 0, spin: 6 } },
      { dur: 0.3, hold: 0.25, parts: { light_energy: 2.5 } },
      { dur: 0.35, ease: "in", hold: 0.3, fx: { black: 1 } }),
  },

  // Slot loader: the strip over the slot lights as the disc goes in, then the power button is pressed.
  wiiu: {
    nodes: { Light: ["m1"], PowerButton: ["m5"] },
    medium: "wii_dvd", seat: { at: [0.053, 0.337, 0.65], turn: FLAT, way: [0, -1, 0] },
    parts: [
      { property: "power_mm", role: "POWER_PRESS", open: 1.2, moves: [{ node: "PowerButton", slide: [0, 0, -0.012] }] },
      { property: "light_energy", role: "LIGHT", open: 2.2, glows: [{ node: "Light", color: [0.5, 0.8, 1] }] },
    ],
    choice: 2,
    steps: play(["power_mm", "light_energy"],
      { hold: 0.15, console: { py: -1, rx: 10, ry: -60, scale: 0.5 }, disc: { lift: 13 } },
      { dur: 0.7, console: { ...ALIVE, py: -1.5, rx: 16, ry: -30, scale: 0.62 } },
      { dur: 0.5, ease: "out", disc: { visible: 1 } },
      { dur: 0.45, disc: { inRow: 0 } },
      { dur: 0.3, ease: "out", hold: 0.15, disc: { lift: 8 }, parts: { light_energy: 2.2 } },
      { dur: 0.4, ease: "in", hold: 0.1, disc: { lift: 0, spin: 6 } },
      { dur: 0.16, ease: "in", parts: { power_mm: 1.2 } },
      { dur: 0.2, ease: "out", hold: 0.25, parts: { power_mm: 0 } },
      { dur: 0.35, ease: "in", hold: 0.3, fx: { black: 1 } }),
  },

  // The cartridge goes down into the slot and the power lever is thrown.
  atari2600: {
    // Of the three cartridges the model came with, one is the game's medium; none stays beside the console.
    drop: /cable|joystick/i,
    nodes: { PowerSwitch: ["m7c9"], "-": ["m0", "m1", "m2"] },
    cart: { file: "atari2600_cart", body: ["m1c0", "m1c1", "m1c2", "m1c3", "m1c4", "m1c5"], label: "m1c6", centre: "m1c0", turn: 41.15, area: [0.1, 0.14, 0.9, 0.9] },
    medium: "atari2600_cart", media: { media: "cartridge", title_area: [0.06, 0.08, 0.88, 0.6], shown: 1 },
    seat: { at: [0, 0.98, -0.36], way: [0, 1, 0] },
    parts: [{ property: "switch_degrees", role: "POWER", open: 56, moves: [{ node: "PowerSwitch", hinge: [-1.225, 0.75, -0.36], axis: [-1, 0, 0] }] }],      // it leans forward: thrown, back
    choice: 2,
    steps: play(["switch_degrees"],
      { hold: 0.15, console: { py: -1, rx: 18, ry: -50, scale: 0.38 }, disc: { lift: 10 } },
      { dur: 0.7, console: { ...ALIVE, py: -2.4, rx: 26, ry: -16, scale: 0.46 } },
      { dur: 0.5, ease: "out", disc: { visible: 1 } },
      { dur: 0.5, disc: { inRow: 0 } },
      { dur: 0.32, ease: "in", disc: { lift: 0.6 } },
      { dur: 0.1, ease: "in", hold: 0.12, console: { py: -2.6 }, disc: { lift: 0 } },
      { dur: 0.5, hold: 0.12, console: { px: 4.6, py: -3.6, ry: -8, scale: 0.68 } },      // in close on the power lever
      { dur: 0.22, ease: "outBack", hold: 0.35, parts: { switch_degrees: 56 } },
      { dur: 0.35, ease: "in", hold: 0.3, fx: { black: 1 } }),
  },

  // The card goes in sideways at the left end; a button is pressed and the screen lights.
  atarilynx: {
    nodes: { Screen: ["m4"], PowerButton: ["m3c3"] },
    add: [
      { node: "Slot", shape: "box", at: [-1.36, -0.02, -0.02], size: [0.02, 0.6, 0.05], color: DARK },
      // Its screen is a scuffed lens with the name printed round it: the picture area inside is a sheet that lights.
      { node: "Display", shape: "box", at: [0.053, -0.021, 0.2235], size: [0.72, 0.54, 0.002], color: [0.02, 0.03, 0.025], rough: 0.3 },
    ],
    medium: "lynx_card", media: { media: "cartridge", title_area: [0.06, 0.08, 0.88, 0.6], shown: 1, plain: [0.54, 0.86, 0.022], look: "lynx" },
    seat: { at: [-0.95, -0.02, -0.02], turn: SIDE, way: [0, 1, 0] },
    parts: [
      { property: "power_mm", role: "POWER_PRESS", open: 0.8, moves: [{ node: "PowerButton", slide: [0, 0, -0.008] }] },
      { property: "light_energy", role: "LIGHT", open: 0.55, glows: [{ node: "Display", color: [0.3, 0.72, 0.5], sheen: true }] },
    ],
    choice: 2,
    steps: play(["power_mm", "light_energy"],
      { hold: 0.15, console: { py: 0.5, rx: 0, ry: 70, scale: 0.46 }, disc: { lift: 9 } },
      { dur: 0.7, console: { ...ALIVE, px: 3, py: 0, rx: 4, ry: 40, scale: 0.6 } },
      { dur: 0.5, ease: "out", disc: { visible: 1 } },
      { dur: 0.45, disc: { inRow: 0 } },
      { dur: 0.35, ease: "out", hold: 0.2, disc: { lift: 3 } },
      { dur: 0.14, ease: "in", hold: 0.25, disc: { lift: 0 } },
      { dur: 0.55, hold: 0.05, console: { px: 0, ry: 0, rx: 0, scale: 0.62 }, parts: { power_mm: 0.8 } },
      { dur: 0.2, hold: 0.1, parts: { power_mm: 0, light_energy: 0.55 } },
      { dur: 0.45, console: { scale: 1.7 }, fx: { fade: 0.55 } },
      { dur: 0.25, ease: "out", hold: 0.3, fx: { fade: 1 } }),
  },

  // The model comes with its cartridge twice, in and beside it: the one beside is the game's medium (its back
  // sticker the label), the one inside is left out so the bay is empty until the game goes in.
  ngpc: {
    drop: /In$/,
    nodes: { Screen: ["m5"], PowerButton: ["m1c1"], "-": ["m12", "m13c0", "m13c1", "m13c2", "m14c0", "m14c1"] },
    cart: { file: "ngpc_cart", body: ["m12", "m14c0", "m14c1"], label: "m13c2", centre: "m12", area: [0.1, 0.16, 0.9, 0.74] },      // (its other stickers name a game)
    medium: "ngpc_cart", media: { media: "cartridge", title_area: [0.06, 0.08, 0.88, 0.6], shown: 1 },
    seat: { at: [0, 0.143, 0.009], turn: BACK, way: [0, 1, 0] },
    parts: [
      { property: "power_mm", role: "POWER_PRESS", open: 0.6, moves: [{ node: "PowerButton", slide: [0, 0, -0.006] }] },
      { property: "light_energy", role: "LIGHT", open: 1.4, glows: [{ node: "Screen", own: true, dim: 0.06 }] },
    ],
    choice: 2,
    steps: play(["power_mm", "light_energy"],
      { hold: 0.15, console: { py: 0.5, rx: -10, ry: 110, scale: 0.9 }, disc: { lift: 7 } },
      { dur: 0.8, console: { ...ALIVE, py: -0.6, rx: -2, ry: 180, scale: 1.15 } },
      { dur: 0.5, ease: "out", disc: { visible: 1 } },
      { dur: 0.45, console: { rx: 6 }, disc: { inRow: 0 } },
      { dur: 0.3, ease: "out", hold: 0.2, disc: { lift: 1.8 } },
      { dur: 0.1, ease: "in", hold: 0.3, console: { py: -0.75 }, disc: { lift: 0 } },
      { dur: 0.55, hold: 0.05, console: { py: 0, rx: 0, ry: 0, scale: 1.25 }, parts: { power_mm: 0.6 } },
      { dur: 0.2, hold: 0.1, parts: { power_mm: 0, light_energy: 1.4 } },
      { dur: 0.45, console: { scale: 3.2 }, fx: { fade: 0.55 } },
      { dur: 0.25, ease: "out", hold: 0.3, fx: { fade: 1 } }),
  },

  // Nothing goes in: the power button is pressed, the screen wakes, and the game's picture goes into it.
  steam_deck: {
    nodes: { Screen: ["m3"], PowerButton: ["m0c8"] },
    medium: "cover", media: { media: "cartridge", title_area: [0, 0, 1, 1], shown: 1, plain: [0.75, 1, 0.012], picture: true },
    seat: { at: [0, -0.004, 0.17], way: [0, 0, 1] },
    parts: [
      { property: "power_mm", role: "POWER_PRESS", open: 0.6, moves: [{ node: "PowerButton", slide: [0, -0.006, 0] }] },
      { property: "light_energy", role: "LIGHT", open: 0.3, glows: [{ node: "Screen", dim: 0.04, level: 0.3 }] },      // a screen with a lit picture of its own: how much of it
    ],
    choice: 2,
    steps: play(["power_mm", "light_energy"],
      { hold: 0.15, console: { py: 0.5, rx: 4, ry: -50, scale: 0.42 }, disc: { lift: 9 } },
      { dur: 0.7, console: { ...ALIVE, py: 0, rx: 10, ry: -14, scale: 0.54 } },
      { dur: 0.5, ease: "out", disc: { visible: 1 } },
      { dur: 0.16, ease: "in", parts: { power_mm: 0.6 } },
      { dur: 0.3, ease: "out", parts: { power_mm: 0, light_energy: 0.3 } },
      { dur: 0.45, console: { rx: 0, ry: 0 }, disc: { inRow: 0 } },
      { dur: 0.4, ease: "in", hold: 0.15, disc: { lift: 0, visible: 0.02 } },
      { dur: 0.45, console: { scale: 1.4 }, fx: { fade: 0.55 } },
      { dur: 0.25, ease: "out", hold: 0.3, fx: { fade: 1 } }),
  },

  // The card goes down into the top edge; the power button is pressed, the PS button and the screen light.
  psvita: {
    fix: () => [10, 0, 0, 0, 0, 10, 0, 0, 0, 0, 10, 0, 0, 0, 0, 1],      // its file is in metres
    nodes: { PowerButton: ["m0c17"], Light: ["m0c4"] },
    add: [
      { node: "Slot", shape: "box", at: [-0.24, 0.402, 0.005], size: [0.27, 0.006, 0.03], color: DARK },
      // The screen is part of the body's one shell: a sheet just over it is what lights.
      { node: "Screen", shape: "box", at: [0, -0.007, 0.0492], size: [1.09, 0.615, 0.002], color: [0.004, 0.004, 0.006], rough: 0.25 },
    ],
    medium: "vita_card", media: { media: "cartridge", title_area: [0.06, 0.08, 0.88, 0.6], shown: 1, plain: [0.22, 0.3, 0.016], look: "vita" },
    seat: { at: [-0.24, 0.26, 0.005], turn: BACK, way: [0, 1, 0] },
    parts: [
      { property: "power_mm", role: "POWER_PRESS", open: 0.4, moves: [{ node: "PowerButton", slide: [0, -0.004, 0] }] },
      { property: "light_energy", role: "LIGHT", open: 2.5, glows: [{ node: "Light", color: [0.25, 0.55, 1] }] },
      { property: "screen_energy", open: 0.42, glows: [{ node: "Screen", color: [0.3, 0.47, 1], sheen: true }] },
    ],
    choice: 2,
    steps: play(["power_mm", "light_energy", "screen_energy"],
      { hold: 0.15, console: { py: 0.5, rx: 10, ry: -50, scale: 0.66 }, disc: { lift: 5 } },
      { dur: 0.7, console: { ...ALIVE, py: -1.6, rx: 30, ry: 0, scale: 0.88 } },
      { dur: 0.5, ease: "out", disc: { visible: 1 } },
      { dur: 0.45, disc: { inRow: 0 } },
      { dur: 0.3, ease: "out", hold: 0.2, disc: { lift: 1.2 } },
      { dur: 0.1, ease: "in", hold: 0.3, console: { py: -1.7 }, disc: { lift: 0 } },
      { dur: 0.16, ease: "in", console: { py: -1.6 }, parts: { power_mm: 0.4 } },
      { dur: 0.5, hold: 0.1, console: { py: 0, rx: 0 }, parts: { power_mm: 0, light_energy: 2.5, screen_energy: 0.42 } },
      { dur: 0.45, console: { scale: 2.2 }, fx: { fade: 0.55 } },
      { dur: 0.25, ease: "out", hold: 0.3, fx: { fade: 1 } }),
  },

  "3ds_xl": {
    // Its author left it turned in space, open. Set upright as Cartouche has a handheld: the lower half facing you (Z),
    // its hinge along X at the top, the middle of the lower half at the origin.
    fix(p) {
      const x = unit(sub(p.m0c57.c, p.m0c58.c)), y = unit(cross(p.m1c3.faces, x)), z = cross(x, y);
      return frame(x, y, z, p.m0c0.c);
    },
    // The upper half is every shell past the hinge, along the way the lid stands; its screen and the lower one light.
    nodes: { TopScreen: ["m1c4"], LowScreen: ["m1c3"] },
    where: (p) => (0.866 * (p.c[1] - 0.332) + 0.5 * (p.c[2] + 0.059) > 0.1 ? "Lid" : null),
    add: [{ node: "Slot", shape: "box", at: [0.3, 0.356, -0.055], size: [0.37, 0.006, 0.034], color: DARK }],
    medium: "nds_card", seat: { at: [0.3, 0.2, -0.055], turn: BACK, way: [0, 1, 0] },
    parts: [
      { property: "lid_degrees", open: 150, moves: [{ node: "Lid", hinge: [0, 0.332, -0.059], axis: [1, 0, 0] }, { node: "TopScreen", hinge: [0, 0.332, -0.059], axis: [1, 0, 0] }] },
      { property: "light_energy", role: "LIGHT", open: 1.3, glows: [{ node: "TopScreen", own: true, dim: 0.06 }, { node: "LowScreen", own: true, dim: 0.06 }] },
    ],
    choice: 3,
    steps: play(["lid_degrees", "light_energy"],
      { hold: 0.3, console: { py: -2, rx: -30, ry: -30, scale: 0.8 }, disc: { lift: 6 } },
      { dur: 0.4, hold: 0.05, parts: { lid_degrees: 150 } },
      { dur: 0.8, console: { ...ALIVE, py: -0.5, rx: -2, ry: 180, scale: 1.1 } },
      { dur: 0.5, ease: "out", disc: { visible: 1 } },
      { dur: 0.45, console: { rx: 6 }, disc: { inRow: 0 } },
      { dur: 0.35, ease: "out", hold: 0.25, disc: { lift: 0.9 } },
      { dur: 0.12, ease: "in", hold: 0.08, console: { py: -0.62 }, disc: { lift: -0.25 } },
      { dur: 0.14, ease: "outBack", hold: 0.3, console: { py: -0.5 }, disc: { lift: 0 } },
      { dur: 0.65, hold: 0.15, console: { py: -3.4, rx: -5, ry: 0, scale: 0.95 }, parts: { lid_degrees: 0, light_energy: 1.3 } },
      { dur: 0.55, console: { py: -9, scale: 2.2 }, fx: { fade: 0.3 } },
      { dur: 0.3, ease: "out", hold: 0.3, fx: { fade: 1 } }),
  },
};
