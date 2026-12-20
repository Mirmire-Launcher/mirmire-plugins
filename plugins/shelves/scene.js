// The room, drawn with three.js: wooden shelves on a wall, a console at the end of each, and the games standing on them
// in their cases. The page (index.html) keeps what's selected and hears the buttons; this file only draws it.
//
// A game in a plastic case is a real model of one (models/case.glb, see CREDITS.md) with the game's sleeve printed for
// it here: the cover on the front, and on the spine the console's logo and the game's own. Cartridge games get a
// cardboard box and CD games a jewel case, printed the same way.
import * as THREE from "three";
import { GLTFLoader } from "./lib/GLTFLoader.js";
import { MeshoptDecoder } from "./lib/meshopt_decoder.module.js";
import { RoomEnvironment } from "./lib/RoomEnvironment.js";

const App = window.ShelvesApp, m = window.mirmire;
const ROW = 1;                       // from one shelf to the next
const HB = 0.6;                      // a plastic case's height
const ANGLE = 68 * Math.PI / 180;    // how far a box on the shelf is turned
const NEAR = 2;                      // shelves kept either side of yours
// Boxes and consoles stand this far above the board: their undersides would otherwise lie in the board's top and show
// through it on graphics with a coarse depth buffer (the Android emulator's, some handhelds').
const LIFT = 0.004;
const THICK = 0.075;                 // how thick a shelf's board is
// The console's round base, and how it floats over it: height of the base, how high the console hangs above it, how
// far it bobs, and how long one slow turn takes.
const BASE_R = 0.29, BASE_H = 0.13, HOVER = 0.07, BOB = 0.018, TURN_S = 22;
// Where the console stands, and the boxes either side of the selected one: set from the screen's width in resize(), so
// on a wide screen the console goes out to the left edge and the boxes run on to the right one.
let CX = -1.5, LEFT = -1.06, RIGHT = 0.98;
const BACK = 0.466, SPINE = 0.535;   // a sleeve, as the case model wants it: back | spine | front
const TEX_W = 1024, TEX_H = 512;
const WOODS = {
  oak: ["#C49A5E", "#8D6836", "#E3C48E"],
  walnut: ["#5C3B27", "#33200F", "#80593B"],
  makore: ["#8F4A30", "#5A2716", "#B86E4B"],
  maple: ["#E6CFA3", "#C9A66E", "#F5E6C8"]
};

// Mirmire lets a plugin without the internet permission fetch nothing but its own files. three.js fetches the pictures
// packed inside a model as blob: addresses, which that rule turns away, and the consoles come out blank. Without
// createImageBitmap it loads them as ordinary pictures instead, which the rule allows.
if (window.createImageBitmap) window.createImageBitmap = undefined;

const canvas = document.getElementById("gl");
let renderer, scene, camera, loader, clearMat, woodTex, wallTex, casePro = null;
let contactTex, roundTex, baseMat, rimMat, ledTex, topMat, frontMat, edgeMat, edgeTex;          // the soft shadows, and the consoles' round bases
const rows = new Map();              // console id -> what's drawn for it
const plastics = new Map(), images = new Map();
let camY = 0, running = 0, last = 0;
let built = false, loading = 0, shown = false;     // for the splash: shelves made, console models still coming, splash lifted

function theme(name, fallback) { const c = m.theme && m.theme.colors; return (c && c[name]) || fallback; }
/** The wall's color: between the theme's surface and its lighter variant. */
function wallColor() { return new THREE.Color(theme("surface", "#1c1b22")).lerp(new THREE.Color(theme("surfaceVariant", "#2b2a33")), 0.75); }

// ---------------------------------------------------------------- Setting up
function start() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  // Neutral keeps a cover's blacks black and its colours as printed; ACES greyed and faded them.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;
  const key = new THREE.DirectionalLight(0xfff4e6, 1.5);
  key.position.set(-1.5, 3, 4);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0x202028, 0.35));
  camera = new THREE.PerspectiveCamera(30, 1, 1, 12);   // a tight depth range: coarse depth buffers (some handhelds) don't let the wall show through
  loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  // The clear plastic over a sleeve: it's there for what it reflects.
  clearMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.045, roughness: 0.06, metalness: 0, depthWrite: false, envMapIntensity: 0.9 });   // barely there: a glint, not a film
  // Soft shadows: a blurred rectangle for a box standing on the shelf, a blurred disc for a console over its base.
  contactTex = canvasTexture(256, 128, (c, w, h) => { c.filter = "blur(14px)"; c.fillStyle = "rgba(0,0,0,.85)"; c.fillRect(34, 30, w - 68, h - 60); });
  roundTex = canvasTexture(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(0,0,0,.7)"); g.addColorStop(0.6, "rgba(0,0,0,.35)"); g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  baseMat = new THREE.MeshStandardMaterial({ color: 0x17181d, roughness: 0.32, metalness: 0.35 });
  // The ring of light round each base is an RGB LED strip: every colour round it, chasing slowly round (see frame()).
  ledTex = canvasTexture(256, 4, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, "hsl(" + (i * 60) + ", 100%, 55%)");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  ledTex.wrapS = THREE.RepeatWrapping;
  ledTex.repeat.set(2, 1);              // the colours twice round the ring
  rimMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: ledTex, emissiveIntensity: 1.1, roughness: 0.4 });
  // The wall behind a shelf: darkest under the shelf above, lit lower down.
  wallTex = canvasTexture(8, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#6e6e6e"); g.addColorStop(0.14, "#b4b4b4"); g.addColorStop(0.5, "#ffffff"); g.addColorStop(1, "#e6e6e6");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
  wood(App.wood);
  loader.loadAsync("models/case.glb").then(prepareCase).catch(() => {}).then(() => { clearRows(); sync(true); built = true; dirty(); });
  resize();
}

function canvasTexture(w, h, paint) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  paint(c.getContext("2d"), w, h);
  const t = canvasTex(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A GPU that says it can't filter textures seen at a slant: the Android emulator's says 0. */
function weakGpu() { return renderer && renderer.capabilities.getMaxAnisotropy() < 2; }
/** Sharper textures seen at a slant, as far as the GPU goes (asked for more than it has, some GPUs misbehave). */
function sharp(n) { return weakGpu() ? 1 : Math.min(n, renderer.capabilities.getMaxAnisotropy()); }

/** A texture painted on a canvas, which is painted again later by setting needsUpdate. On a weak GPU it goes to the GPU
 *  as plain pixels: the web view copies a canvas into a texture by drawing two triangles, and there one of them can
 *  come out black, which shows as a black wedge across a cover, a shelf or a label. */
class PixelTexture extends THREE.Texture {
  constructor(cv) { super(); this.cv = cv; if (cv) this.needsUpdate = true; }
  copy(from) { super.copy(from); this.cv = from.cv; return this; }
  set needsUpdate(v) { if (v && this.cv) this.image = this.cv.getContext("2d").getImageData(0, 0, this.cv.width, this.cv.height); super.needsUpdate = v; }
}
function canvasTex(cv) { return weakGpu() ? new PixelTexture(cv) : new THREE.CanvasTexture(cv); }

/** Wood for the shelves, grown here: long streaks of grain that wander a little, in the colors of [name]. */
function wood(name) {
  const [base, dark, light] = WOODS[name] || WOODS.oak;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const t = canvasTexture(1024, 256, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const y = rnd() * h, amp = 1 + rnd() * 5, len = 0.004 + rnd() * 0.012, phase = rnd() * 6.3;
      c.strokeStyle = rnd() < 0.62 ? dark : light;
      c.globalAlpha = 0.04 + rnd() * 0.2;
      c.lineWidth = 0.6 + rnd() * 2.2;
      c.beginPath();
      // Whole turns of the wave across the picture, so the grain meets itself where the picture repeats.
      const turns = Math.max(1, Math.round(len * w / 6.283));
      for (let x = 0; x <= w; x += 16) { const yy = y + Math.sin(x / w * turns * 6.283 + phase) * amp; x ? c.lineTo(x, yy) : c.moveTo(x, yy); }
      c.stroke();
    }
    c.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 1);
  t.anisotropy = sharp(4);
  if (woodTex) { woodTex.cv = edgeTex.cv = t.cv; woodTex.image = t.image; woodTex.needsUpdate = true; edgeTex.image = t.image; edgeTex.needsUpdate = true; t.dispose(); }
  else {
    woodTex = t;
    // The front edge is a thin strip of the same board: the grain runs along it at its own scale, not squeezed into it.
    edgeTex = t.clone(); edgeTex.repeat.set(5, THICK / 0.62 * 2.2); edgeTex.offset.set(0, 0.37);
    // Matte, with no reflection of the room: the Android emulator's software graphics (and so perhaps some handhelds')
    // draw a reflective board with hard black bands across it.
    topMat = new THREE.MeshLambertMaterial({ map: woodTex });
    // Sawn and sanded, the edge takes the light a little brighter than the top.
    frontMat = new THREE.MeshLambertMaterial({ map: edgeTex, color: 0xf2f2f2, emissive: 0x141210 });
    edgeMat = new THREE.MeshLambertMaterial({ map: edgeTex, color: 0x9a9a9a });
  }
  dirty();
}

/** Turns the case model upright, facing the room, as tall as a box here, and keeps its three parts. */
function prepareCase(gltf) {
  gltf.scene.updateMatrixWorld(true);
  const parts = {};
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (o.material.name === "Plastic") parts.plastic = g;
    else if (o.material.name === "Art.001") parts.art = g;
    else if (o.material.name === "Transparent") parts.clear = g;
  });
  if (!parts.plastic || !parts.art) return;
  // Which way is up, and which side is the front, comes from the sleeve itself: its picture runs bottom to top, and the
  // front cover is the right-hand end of it.
  const pos = parts.art.attributes.position, uv = parts.art.attributes.uv, nor = parts.art.attributes.normal;
  const box = new THREE.Box3().setFromBufferAttribute(pos), size = box.getSize(new THREE.Vector3());
  const axes = ["x", "y", "z"].sort((a, b) => size[b] - size[a]);     // tall, wide, thin
  const up = new THREE.Vector3(), front = new THREE.Vector3(), p = new THREE.Vector3();
  let top = null, bottom = null;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    p.fromBufferAttribute(pos, i);
    if (u > 0.8 && !front.lengthSq()) front.fromBufferAttribute(nor, i);
    if (v > 0.9 && !top) top = p.clone();
    if (v < 0.1 && !bottom) bottom = p.clone();
  }
  up[axes[0]] = Math.sign(top[axes[0]] - bottom[axes[0]]) || 1;
  const f = new THREE.Vector3(); f[axes[2]] = Math.sign(front[axes[2]]) || 1;
  const right = new THREE.Vector3().crossVectors(up, f);
  const turn = new THREE.Matrix4().makeBasis(right, up, f).transpose();
  const scale = HB / size[axes[0]], mid = box.getCenter(new THREE.Vector3()).applyMatrix4(turn);
  const fix = new THREE.Matrix4().makeScale(scale, scale, scale).multiply(new THREE.Matrix4().makeTranslation(-mid.x, -mid.y + size[axes[0]] / 2, -mid.z)).multiply(turn);
  Object.values(parts).forEach((g) => g.applyMatrix4(fix));
  casePro = { parts, w: size[axes[1]] * scale, d: size[axes[2]] * scale };
}

/** A box of cardboard or a jewel case: one unit each way, standing on the ground, printed from the same sleeve. */
let cube = null;
function cubeGeometry() {
  if (cube) return cube;
  cube = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const uv = cube.attributes.uv;                       // faces in order: +x, -x, +y, -y, +z, -z; four corners each
  const span = [[BACK, SPINE], [BACK, SPINE], [0.49, 0.51], [0.49, 0.51], [SPINE, 1], [0, BACK]];
  for (let i = 0; i < uv.count; i++) {
    const s = span[Math.floor(i / 4)];
    uv.setXY(i, s[0] + uv.getX(i) * (s[1] - s[0]), uv.getY(i));
  }
  return cube;
}

// ---------------------------------------------------------------- Printing a sleeve
function image(src) {
  if (!images.has(src)) images.set(src, new Promise((done) => { const i = new Image(); i.onload = () => done(i.naturalWidth > 1 ? i : null); i.onerror = () => done(null); i.src = src; }));
  return images.get(src);
}

/** [img] cut down to what's drawn in it. The console logos sit in a wide frame with room round them (the Switch's emblem
 *  fills a ninth of its), so sized by the frame they come out small. */
const trims = new Map();
function trimmed(img) {
  if (!trims.has(img.src)) {
    const w = img.naturalWidth, h = img.naturalHeight, cv = document.createElement("canvas");
    cv.width = w; cv.height = h;
    const c = cv.getContext("2d"); c.drawImage(img, 0, 0);
    const px = c.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    let out = img;
    if (x1 >= x0) {
      out = document.createElement("canvas"); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
      out.getContext("2d").drawImage(img, -x0, -y0);
      out.naturalWidth = out.width; out.naturalHeight = out.height; out.src = img.src + "#trim";
    }
    trims.set(img.src, out);
  }
  return trims.get(img.src);
}

/** [img] in one flat color, its shape kept: a logo printed in a single ink, as on a real spine, reads at any size. */
const inks = new Map();
function inked(img, color) {
  const key = img.src + color;
  if (!inks.has(key)) {
    const cv = document.createElement("canvas"); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const c = cv.getContext("2d");
    c.drawImage(img, 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = color; c.fillRect(0, 0, cv.width, cv.height);
    cv.naturalWidth = cv.width; cv.naturalHeight = cv.height;
    inks.set(key, cv);
  }
  return inks.get(key);
}

/** Draws [img] into a rectangle, turned a quarter so it reads down a spine, no bigger than [long] by [thick]. */
function down(c, img, x, y, long, thick) {
  const k = Math.min(long / img.naturalWidth, thick / img.naturalHeight);
  c.save(); c.translate(x, y); c.rotate(Math.PI / 2);
  c.drawImage(img, -img.naturalWidth * k / 2, -img.naturalHeight * k / 2, img.naturalWidth * k, img.naturalHeight * k);
  c.restore();
}

/** An app with no cover of its own: its "cover" is just the app's icon. */
function appIcon(g) { return !!g && (g.appIcon === true || /\/stream-icons\//.test(g.cover || "")); }

/** The sleeve of [g]: back, spine and front in one picture. [shape] is the front's width ÷ height on the box it's for. */
function sleeve(g, row, box) {
  const cv = document.createElement("canvas"); cv.width = TEX_W; cv.height = TEX_H;
  const c = cv.getContext("2d"), tex = canvasTex(cv);
  tex.flipY = false; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = sharp(8);
  const W = TEX_W, H = TEX_H, sx = BACK * W, sw = (SPINE - BACK) * W, fx = SPINE * W, fw = W - fx;
  const color = row.info.color || "#3a3944", light = row.info.ink === "#1b1b20";
  let cover = null, mark = null, logo = null, spine = null, back = null;
  function paint() {
    const jewel = row.info.kind === "jewel", shape = box.shape;
    c.setTransform(1, 0, 0, -1, 0, H);                 // the case model reads its sleeve bottom up
    c.fillStyle = color; c.fillRect(0, 0, W, H);
    // The front: the cover, cut to the shape of the box's front. A jewel case shows its dark hinge down the left.
    const hinge = jewel ? fw * 0.09 : 0;
    if (cover && appIcon(g)) {
      // An app with no cover of its own (an Android game, a port, Moonlight): its icon whole on a box in the console's
      // colour, with its name under it, rather than the icon stretched over the box.
      const s = (fw - hinge) * 0.46, cx = fx + hinge + (fw - hinge) / 2;
      c.drawImage(cover, cx - s / 2, H * 0.26, s, s);
      c.fillStyle = light ? "#1b1b20" : "#f2f2f5"; c.font = "700 " + Math.round(H * 0.06) + "px system-ui, sans-serif"; c.textAlign = "center";
      wrap(c, g.title, cx, H * 0.26 + s + H * 0.1, (fw - hinge) * 0.84, H * 0.075);
    } else if (cover) {
      const a = cover.naturalWidth / cover.naturalHeight, want = shape * (fw - hinge) / fw;
      if (a > want * 1.3) {
        // A cover much wider than the box (an American SNES or N64 box on an upright case): printed whole across the
        // lower part, under a band in the console's colour with its logo, the way European boxes were printed.
        const ph = H * want / a, py = H - ph;
        const grad = c.createLinearGradient(0, 0, 0, py); grad.addColorStop(0, color); grad.addColorStop(1, "rgba(0,0,0,.55)");
        c.fillStyle = color; c.fillRect(fx + hinge, 0, fw - hinge, py); c.fillStyle = grad; c.fillRect(fx + hinge, 0, fw - hinge, py);
        c.drawImage(cover, fx + hinge, py, fw - hinge, ph);
        if (logo) {
          const lw = (fw - hinge) * 0.8, lh = Math.min(py * 0.5, lw / (logo.width / logo.height)), lw2 = lh * logo.width / logo.height;
          c.drawImage(logo, fx + hinge + (fw - hinge - lw2) / 2, (py - lh) / 2, lw2, lh);
        }
      } else {
        let sw2 = cover.naturalWidth, sh2 = cover.naturalHeight;
        if (a > want) sw2 = sh2 * want; else sh2 = sw2 / want;
        c.drawImage(cover, (cover.naturalWidth - sw2) / 2, (cover.naturalHeight - sh2) / 2, sw2, sh2, fx + hinge, 0, fw - hinge, H);
      }
      c.globalAlpha = 0.45; c.drawImage(cover, 0, 0, cover.naturalWidth, cover.naturalHeight, 0, 0, sx, H);
      c.globalAlpha = 1; c.fillStyle = "rgba(0,0,0,.45)"; c.fillRect(0, 0, sx, H);
      // The spine carries on from the cover's own edge.
      c.drawImage(cover, 0, 0, Math.max(1, cover.naturalWidth * 0.03), cover.naturalHeight, sx, 0, sw, H);
      c.fillStyle = "rgba(0,0,0,.22)"; c.fillRect(sx, 0, sw, H);
    } else {
      c.fillStyle = light ? "#1b1b20" : "#f2f2f5"; c.font = "700 " + Math.round(H * 0.07) + "px system-ui, sans-serif"; c.textAlign = "center";
      wrap(c, g.title, fx + hinge + (fw - hinge) / 2, H * 0.45, (fw - hinge) * 0.84, H * 0.09);
    }
    if (jewel) { const hg = c.createLinearGradient(fx, 0, fx + hinge, 0); hg.addColorStop(0, "#0b0b0d"); hg.addColorStop(0.75, "#2a2a30"); hg.addColorStop(1, "#6a6a72"); c.fillStyle = hg; c.fillRect(fx, 0, hinge, H); }
    // A scan of the real back, and of the real spine, when the library has them: nothing printed here is as good.
    if (back) c.drawImage(back, 0, 0, sx, H);
    if (spine) { c.drawImage(spine, sx, 0, sw, H); tex.needsUpdate = true; dirty(); return; }
    // Otherwise the spine is made up: the console's logo at its head, the game's logo (or its name) down its length. The logo fills the
    // spine's width, so how much of the length it takes depends on its shape: a long wordmark runs a third of the way
    // down, a compact badge needs far less.
    const thick = sw * 0.9;
    const long = logo ? Math.max(H * 0.1, Math.min(H * 0.4, thick * logo.naturalWidth / logo.naturalHeight)) : H * 0.12;
    const band = logo ? long + H * 0.05 : H * 0.12;
    c.fillStyle = color; c.fillRect(sx, 0, sw, band);
    c.fillStyle = "rgba(255,255,255,.16)"; c.fillRect(sx, band, sw, 1);
    if (logo) down(c, inked(logo, light ? "#16161a" : "#ffffff"), sx + sw / 2, band / 2, long, thick);
    const room = H - band - H * 0.06, mid = band + H * 0.03 + room / 2;
    if (mark) { c.shadowColor = "rgba(0,0,0,.7)"; c.shadowBlur = 3; down(c, mark, sx + sw / 2, mid, room, sw * 0.86); c.shadowBlur = 0; }
    else {
      c.save(); c.translate(sx + sw / 2, mid); c.rotate(Math.PI / 2);
      c.font = "800 " + Math.round(sw * 0.46) + "px system-ui, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.shadowColor = "rgba(0,0,0,.85)"; c.shadowBlur = 4; c.fillStyle = "#fff";
      let t = g.title; while (t.length > 4 && c.measureText(t).width > room) t = t.slice(0, -2);
      c.fillText(t === g.title ? t : t.trim() + "…", 0, 1); c.restore();
    }
    tex.needsUpdate = true; dirty();
  }
  paint();
  image(m.games.art(g.id, "box", 512)).then((i) => {
    if (!i) return;
    cover = i;
    // Every box of a kind keeps that kind's real shape, whatever the shape of its scan: a wide cover is fitted onto it (see paint).
    paint();
  });
  if (!appIcon(g)) image(m.games.art(g.id, "marquee", 320)).then((i) => { if (i) { mark = i; paint(); } });   // an app's is its icon again
  // Mirmire answers these two only for games whose box was scanned that way (and not at all before API 8).
  image(m.games.art(g.id, "spine", 512)).then((i) => { if (i) { spine = i; paint(); } });
  image(m.games.art(g.id, "back", 512)).then((i) => { if (i) { back = i; paint(); } });
  if (row.info.logo) image(row.info.logo).then((i) => { if (i) { logo = trimmed(i); paint(); } });
  return tex;
}

function wrap(c, text, x, y, width, line) {
  const words = text.split(" "), lines = [""];
  words.forEach((w) => { const l = lines[lines.length - 1]; if (l && c.measureText(l + " " + w).width > width) lines.push(w); else lines[lines.length - 1] = l ? l + " " + w : w; });
  lines.slice(0, 5).forEach((l, i) => c.fillText(l, x, y + (i - (Math.min(5, lines.length) - 1) / 2) * line));
}

function plastic(color) {
  if (!plastics.has(color)) plastics.set(color, new THREE.MeshPhysicalMaterial({ color, roughness: 0.42, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.3 }));
  return plastics.get(color);
}

// ---------------------------------------------------------------- A shelf
/** Sizes for the boxes of one kind: width, height, thickness, and how far apart they stand. */
function shapeOf(kind) {
  const s = kind === "dvd" && casePro ? { w: casePro.w, h: HB, d: casePro.d, real: true }
    : kind === "jewel" ? { w: HB * 0.8, h: HB * 0.72, d: 0.034 }
    : kind === "dvd" ? { w: HB * 0.71, h: HB, d: 0.044 }
    : { w: HB * 0.66, h: HB * 0.92, d: 0.085 };
  s.step = s.d * Math.sin(ANGLE) + s.w * Math.cos(ANGLE) * 0.62 + 0.012;
  s.gap = s.w * 0.56 + (s.d * Math.sin(ANGLE) + s.w * Math.cos(ANGLE)) / 2 + 0.07;
  s.left = Math.max(0, Math.floor((-LEFT - s.gap) / s.step) + 1);
  s.right = Math.ceil((RIGHT - s.gap) / s.step) + 1;
  return s;
}

function makeRow(r, i) {
  const group = new THREE.Group(), row = { id: r.id, group, boxes: new Map(), info: r.c, sel: r.sel, s: shapeOf(r.c.kind), textures: [] };
  row.info.ink = App.inkOn(r.c.color || "#3a3944");
  row.info.logo = App.logoOf(r.id, row.info.ink !== "#1b1b20");
  group.position.y = -i * ROW;
  const board = new THREE.Mesh(new THREE.BoxGeometry(14, THICK, 0.62), [edgeMat, edgeMat, topMat, edgeMat, frontMat, edgeMat]);
  board.position.set(0, -THICK / 2, -0.08);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(14, ROW), new THREE.MeshBasicMaterial({ map: wallTex, color: wallColor(), toneMapped: false }));
  wall.position.set(0, ROW / 2 - 0.06, -0.39);
  row.wall = wall;
  group.add(wall, board);
  consoleFor(r, row);
  plate(r, row);
  row.holder = new THREE.Group();
  group.add(row.holder);
  scene.add(group);
  rows.set(r.id, row);
  return row;
}

/** The console at the left end, on its round base: Cartouche's model, or a styled console made here. */
function consoleFor(r, row) {
  const at = new THREE.Group();
  at.position.set(CX, LIFT, -0.08);   // the middle of the board, so the base sits on it
  row.group.add(at); row.at = at;
  // The round base: a low dark turntable with a thin lit rim in the theme's color.
  const base = new THREE.Mesh(new THREE.CylinderGeometry(BASE_R, BASE_R * 1.04, BASE_H, 64), baseMat);
  base.position.y = BASE_H / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(BASE_R * 1.005, 0.008, 8, 128), rimMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = BASE_H;
  // Under the base on the shelf, and under the console on the base: soft shadows right beneath them.
  const foot = new THREE.Mesh(new THREE.PlaneGeometry(BASE_R * 2.5, BASE_R * 2.2), new THREE.MeshBasicMaterial({ map: roundTex, transparent: true, depthWrite: false, opacity: 0.7 }));
  foot.rotation.x = -Math.PI / 2; foot.position.set(0, 0.001, -0.03);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(BASE_R * 1.7, BASE_R * 1.7), new THREE.MeshBasicMaterial({ map: roundTex, transparent: true, depthWrite: false, opacity: 0.6 }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = BASE_H + 0.001;
  const float = new THREE.Group();
  float.position.y = BASE_H + HOVER;
  at.add(base, rim, foot, shade, float);
  row.float = float; row.shade = shade; row.phase = (r.id.length * 1.7) % 6.28; row.spins = false;
  let made;
  if (r.c.model) {
    loading++;
    made = loader.loadAsync("models/" + r.c.model + ".glb").then((gltf) => {
      const box = new THREE.Box3().setFromObject(gltf.scene), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
      const k = Math.min(0.6 / Math.max(size.x, size.z), 0.42 / size.y);
      gltf.scene.position.set(-mid.x, -box.min.y, -mid.z);
      const turn = new THREE.Group();
      turn.add(gltf.scene); turn.scale.setScalar(k);
      return turn;
    }).catch(() => styled(r, row)).finally(() => { loading--; dirty(); });
  } else made = Promise.resolve(styled(r, row));
  made.then((obj) => { if (!rows.has(r.id) || !obj) return; float.add(obj); row.model = obj; row.spins = true; dirty(); });
}

/**
 * A console with no model of its own, made as Mirmire Cartouche makes one: a body and a lid in the console's colours,
 * its name printed on the lid. Sizes are the real console's, in millimetres (width, height, depth).
 */
const STYLES = {
  pcengine: [140, 38, 140, "#DBD9D1", "#EDEBE6", "PC Engine", "#4D5260"],
  pcenginecd: [260, 56, 150, "#DBD9D1", "#EDEBE6", "CD-ROM²", "#4D5260"],
  segacd: [300, 78, 220, "#17171A", "#212124", "SEGA CD", "#EDEDF2", "#BF1419"],
  sega32x: [190, 105, 125, "#141417", "#1F1F21", "32X", "#F2F2F5", "#CC1217"],
  atari7800: [320, 70, 235, "#121212", "#B3B5BA", "ATARI 7800", "#0F0F12"],
  wonderswan: [121, 24, 74, "#BDBFC2", "#CCCFD1", "WonderSwan", "#33384A"],
  wonderswancolor: [128, 24, 75, "#8CADD6", "#A8C4E6", "WonderSwan Color", "#1F294D"]
};
function styled(r, row) {
  const st = STYLES[r.id] || [200, 72, 150, "#2A2B31", "#36373E", r.name, "#E9E9EE"];
  const [w, h, d, body, lid, name, ink, outline] = st, LID = 6;
  const group = new THREE.Group();
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0.05 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h - LID, d), mat(body)); b.position.y = (h - LID) / 2;
  const l = new THREE.Mesh(new THREE.BoxGeometry(w * 0.97, LID, d * 0.97), mat(lid)); l.position.y = h - LID / 2;
  group.add(b, l);
  // The name, or for a console Cartouche has no look for the theme's icon of it, printed on the lid and on the front
  // and back. The shelf is seen from nearly level, so the lid alone would hardly show; turning, the front and back do.
  const prints = [];
  function label(pw, ph, place) {
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = Math.max(32, Math.round(512 * ph / pw));
    const tex = canvasTex(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = sharp(4); row.textures.push(tex);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
    place(mesh); group.add(mesh);
    prints.push({ cv, tex });
  }
  label(w * 0.9, d * 0.9, (p) => { p.rotation.x = -Math.PI / 2; p.position.y = h + 0.3; });
  label(w * 0.9, (h - LID) * 0.8, (p) => { p.position.set(0, (h - LID) / 2, d / 2 + 0.3); });
  label(w * 0.9, (h - LID) * 0.8, (p) => { p.rotation.y = Math.PI; p.position.set(0, (h - LID) / 2, -d / 2 - 0.3); });
  function paint(icon) {
    prints.forEach(({ cv, tex }) => {
      const c = cv.getContext("2d");
      c.clearRect(0, 0, cv.width, cv.height);
      if (icon) { const k = Math.min(cv.width * 0.5 / icon.naturalWidth, cv.height * 0.78 / icon.naturalHeight); c.drawImage(icon, (cv.width - icon.naturalWidth * k) / 2, (cv.height - icon.naturalHeight * k) / 2, icon.naturalWidth * k, icon.naturalHeight * k); }
      else {
        let size = Math.min(cv.height * 0.5, cv.width * 0.12); c.font = "800 " + size + "px system-ui, sans-serif";
        while (c.measureText(name).width > cv.width * 0.8 && size > 10) { size -= 2; c.font = "800 " + size + "px system-ui, sans-serif"; }
        c.textAlign = "center"; c.textBaseline = "middle";
        if (outline) { c.lineWidth = size * 0.14; c.strokeStyle = outline; c.strokeText(name, cv.width / 2, cv.height / 2); }
        c.fillStyle = ink; c.fillText(name, cv.width / 2, cv.height / 2);
      }
      tex.needsUpdate = true;
    });
    dirty();
  }
  paint(null);
  if (!STYLES[r.id]) image(m.systems.icon(r.id, 300)).then((i) => { if (i) paint(i); });
  const k = Math.min(0.6 / Math.max(w, d), 0.42 / h);
  group.scale.setScalar(k);
  return group;
}

/** The small plate on the shelf's edge: the console's logo, or its name, and the year it came out. */
function plate(r, row) {
  // Less wide than a shelf's plate was: on the base it can be tall, so the logo and year read on a small screen.
  const w = 512, h = 168, logo = App.logoOf(r.id, true);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const c = cv.getContext("2d"), t = canvasTex(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = sharp(4);
  row.textures.push(t);
  function paint(img) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#15161a"); g.addColorStop(1, "#08090b");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 4; c.strokeRect(4, 4, w - 8, h - 8);
    c.textBaseline = "middle"; c.fillStyle = "#e9e9ee";
    const year = r.c.year ? String(r.c.year) : "";
    c.font = "700 " + Math.round(h * 0.3) + "px system-ui, sans-serif"; c.textAlign = "right";
    c.globalAlpha = 0.8; c.fillText(year, w - 22, h / 2 + 3); c.globalAlpha = 1;
    const room = w - 56 - (year ? c.measureText(year).width + 18 : 0);
    const compact = img && img.naturalWidth / img.naturalHeight < 2.2;
    if (img) {
      // A wide wordmark fills the label. A compact emblem (Switch, PlayStation, Dreamcast, Xbox) says little on its own:
      // it gets the console's name beside it.
      const k = Math.min((compact ? room * 0.36 : room) / img.naturalWidth, (h * 0.84) / img.naturalHeight)   // the label's full height, inside its border;
      c.drawImage(img, 24, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
      if (compact) {
        const x = 24 + img.naturalWidth * k + 16, space = room - (x - 24);
        const short = r.name.replace(/^(Nintendo|Sony|Sega|Microsoft) /, "");
        let size = Math.round(h * 0.34); c.font = "800 " + size + "px system-ui, sans-serif"; c.textAlign = "left";
        while (size > h * 0.2 && c.measureText(short).width > space) { size -= 2; c.font = "800 " + size + "px system-ui, sans-serif"; }
        c.fillText(short, x, h / 2 + 3);
      }
    }
    else { let size = Math.round(h * 0.4); c.font = "800 " + size + "px system-ui, sans-serif"; c.textAlign = "left"; while (size > h * 0.24 && c.measureText(r.name).width > room) { size -= 2; c.font = "800 " + size + "px system-ui, sans-serif"; } let n = r.name; while (n.length > 3 && c.measureText(n).width > room) n = n.slice(0, -2); c.fillText(n === r.name ? n : n.trim() + "…", 24, h / 2 + 3); }
    t.needsUpdate = true; dirty();
  }
  paint(null);
  if (logo) image(logo).then((img) => { if (img) paint(trimmed(img)); });
  // Wrapped round the front of the console's base, in the middle of it, like a badge on a turntable.
  const ph = BASE_H * 0.78, pw = ph * w / h, R = BASE_R * 1.035 + 0.002, arc = pw / R;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(R, R, ph, 24, 1, true, -arc / 2, arc), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
  mesh.position.set(CX, LIFT + BASE_H * 0.47, -0.08);
  row.group.add(mesh); row.badge = mesh;
}

function dropRow(row) {
  row.boxes.forEach((b) => dropBox(b));
  row.textures.forEach((t) => t.dispose());
  if (row.model) row.model.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    [].concat(o.material || []).forEach((mat) => { Object.values(mat).forEach((v) => v && v.isTexture && v.dispose()); mat.dispose(); });
  });
  row.group.traverse((o) => { if (o.isMesh && o.geometry && o.geometry !== cube && !(casePro && Object.values(casePro.parts).includes(o.geometry))) o.geometry.dispose(); });
  scene.remove(row.group);
  rows.delete(row.id);
}
function clearRows() { [...rows.values()].forEach(dropRow); }

// ---------------------------------------------------------------- A box
function makeBox(r, row, i) {
  const g = r.games[i], s = row.s, group = new THREE.Group();
  const box = { group, i, gid: g.id, shape: s.w / s.h, cur: null, grow: 0.3, hidden: false };
  let contact = null;
  const tex = sleeve(g, row, box);
  box.tex = tex;
  // Printed paper: matt, and lit mostly by the lamps, so the room's reflection doesn't lay a grey sheen over the cover.
  const art = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0, envMapIntensity: 0.55 });
  box.art = art;
  if (s.real) {
    group.add(new THREE.Mesh(casePro.parts.plastic, plastic(row.info.color || "#111114")), new THREE.Mesh(casePro.parts.art, art));
    if (casePro.parts.clear) group.add(new THREE.Mesh(casePro.parts.clear, clearMat));
    box.fit = () => {};
  } else {
    const body = new THREE.Mesh(cubeGeometry(), art);
    group.add(body);
    let shine = null;
    if (row.info.kind !== "card") { shine = new THREE.Mesh(cubeGeometry(), clearMat); group.add(shine); }
    box.fit = () => {
      const w = row.info.kind === "card" ? s.h * box.shape : s.w;
      body.scale.set(w, s.h, s.d);
      if (shine) shine.scale.set(w + 0.006, s.h + 0.006, s.d + 0.006);
      contact.scale.x = w / s.w;
    };
  }
  // Its shadow, right under it and a little behind, where light from the front would put it.
  contact = new THREE.Mesh(new THREE.PlaneGeometry(s.w * 1.25, s.d * 2.2 + 0.05), new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, depthWrite: false, opacity: 0.75 }));
  contact.rotation.x = -Math.PI / 2; contact.position.set(0, -LIFT + 0.001, -s.d * 0.45);
  group.add(contact);
  box.contact = contact;
  box.fit();
  group.traverse((o) => { if (o !== contact) o.userData.box = box; });
  box.row = row;
  row.holder.add(group);
  row.boxes.set(i, box);
  return box;
}

function dropBox(b) {
  b.row.holder.remove(b.group);
  b.tex.dispose(); b.art.dispose(); b.contact.geometry.dispose(); b.contact.material.dispose();
  b.row.boxes.delete(b.i);
}

/** Where the box [d] places from the selected one stands: across, forward, and turned. [d] is a fraction mid-drag. */
function pose(s, d, lit) {
  const ad = Math.abs(d), t = Math.min(1, ad), sg = d < 0 ? -1 : 1;
  // The selected box turns to face you and stands a touch forward of the others, still well on the board.
  return { x: sg * (t * s.gap + Math.max(0, ad - 1) * s.step), z: (1 - t) * (lit ? 0.07 : 0.03), r: -sg * t * ANGLE };
}

// ---------------------------------------------------------------- Keeping up with the page
/** Draws what the page has: its shelves, the one you're on, and each shelf's selected game. [jump] skips the sliding. */
function sync(jump) {
  if (!renderer) return;
  const list = App.rows, active = App.active;
  const keep = new Set();
  list.forEach((r, i) => {
    if (Math.abs(i - active) > NEAR) return;
    keep.add(r.id);
    const row = rows.get(r.id) || makeRow(r, i);
    row.group.position.y = -i * ROW;
    const lit = i === active, sel = r.sel + (lit ? App.frac : 0), from = row.sel, s = row.s;
    const lo = Math.max(0, Math.floor(sel) - s.left), hi = Math.min(r.games.length - 1, Math.ceil(sel) + s.right);
    row.boxes.forEach((b) => { if (b.i < lo || b.i > hi) dropBox(b); });
    const far = Math.abs(sel - from) > s.left + s.right;
    for (let k = lo; k <= hi; k++) {
      // A game added, hidden or renamed moves the rest along: a box made for another game is made again.
      const had = row.boxes.get(k);
      if (had && had.gid !== r.games[k].id) dropBox(had);
      const b = row.boxes.get(k) || makeBox(r, row, k);
      b.goal = pose(s, k - sel, lit);
      if (jump || far) b.cur = { ...b.goal };
      else if (!b.cur) b.cur = pose(s, k - from, lit);     // a new box slides in from where it would have stood
      if (jump) b.grow = 1;
      b.group.visible = !b.hidden;
    }
    row.sel = r.sel;
  });
  [...rows.values()].forEach((row) => { if (!keep.has(row.id)) dropRow(row); });
  if (jump) camY = -active * ROW;
  dirty();
}

let wanted = true, lastDraw = 0;
function dirty() { wanted = true; if (!running && renderer) running = requestAnimationFrame(frame); }

function frame(now) {
  running = 0;
  // While only the consoles drift, 30 frames a second is plenty, and kinder to a handheld's battery.
  if (!wanted && now - lastDraw < 32) { running = requestAnimationFrame(frame); return; }
  wanted = false; lastDraw = now;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016), k = 1 - Math.exp(-dt * 13);
  last = now;
  let moving = false;
  const goalY = -App.active * ROW;
  if (Math.abs(goalY - camY) > 0.0008) { camY += (goalY - camY) * (1 - Math.exp(-dt * 10)); moving = true; } else camY = goalY;
  rows.forEach((row) => row.boxes.forEach((b) => {
    const c = b.cur, g = b.goal;
    if (!c || !g) return;
    if (App.dragging) { c.x = g.x; c.z = g.z; c.r = g.r; }
    else if (Math.abs(g.x - c.x) + Math.abs(g.z - c.z) + Math.abs(g.r - c.r) > 0.0015) { c.x += (g.x - c.x) * k; c.z += (g.z - c.z) * k; c.r += (g.r - c.r) * k; moving = true; }
    else { c.x = g.x; c.z = g.z; c.r = g.r; }
    if (b.grow < 1) { b.grow = Math.min(1, b.grow + dt * 6); moving = true; }
    b.group.position.set(c.x, LIFT, c.z);
    b.group.rotation.y = c.r;
    b.group.scale.setScalar(b.grow);
  }));
  // The LEDs round the bases chase round, one lap of the colours every 8 seconds.
  if (ledTex) ledTex.offset.x = (now / 8000) % 1;
  // The consoles float over their bases and turn slowly.
  let idle = false;
  const s = now / 1000;
  rows.forEach((row) => {
    if (!row.float) return;
    const up = Math.sin(s * 1.15 + row.phase) * BOB;
    row.float.position.y = BASE_H + HOVER + up;
    if (row.spins) row.float.rotation.y = 0.5 + (s / TURN_S) * Math.PI * 2 + row.phase;
    const k2 = 1 - up / (BOB * 6);
    row.shade.scale.setScalar(k2); row.shade.material.opacity = 0.6 * k2;
    idle = true;
  });
  aim(camY);
  renderer.render(scene, camera);
  // The room is ready to be seen once its shelves are built and the consoles on screen have come: the page lifts its splash.
  if (built && !loading && !shown) { shown = true; window.dispatchEvent(new Event("shelves:ready")); }
  if (moving) wanted = true;
  if (moving || (idle && !document.hidden)) running = requestAnimationFrame(frame);
}

function aim(y) { camera.position.set(0, y + 0.66, 4.05); camera.lookAt(0, y + 0.34, 0); camera.updateMatrixWorld(); }

/** Across the board, where a point at height [y] and depth [z] shows at screen fraction [f] (0 the left edge, 1 the right). */
function across(f, y, z) {
  const a = new THREE.Vector3(0, y, z).project(camera).x, b = new THREE.Vector3(1, y, z).project(camera).x;
  return (f * 2 - 1 - a) / (b - a);
}

/** The console just in from the screen's left edge (never further right than it always stood), and boxes out to the right. */
function place(w) {
  const safe = parseFloat(getComputedStyle(document.body).getPropertyValue("--safe-left")) || 0;
  CX = Math.min(-1.5, across(0.03 + safe / w, BASE_H, -0.08 + BASE_R) + BASE_R * 1.04);
  LEFT = CX + 0.44;
  RIGHT = Math.max(0.98, across(1, HB, 0) + 0.2);
  rows.forEach((row) => {
    if (row.at) row.at.position.x = CX;
    if (row.badge) row.badge.position.x = CX;
    const s = shapeOf(row.info.kind); row.s.left = s.left; row.s.right = s.right;
  });
}

function resize() {
  if (!renderer) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  // Where the shelf you're on has its front edge, for the page's "3 / 12" under it.
  aim(0);
  place(w);
  const edge = new THREE.Vector3(0, -THICK, 0.235).project(camera);
  document.body.style.setProperty("--edge", ((1 - edge.y) / 2 * h).toFixed(1) + "px");
  aim(camY);
  dirty();
}

const ray = new THREE.Raycaster(), point = new THREE.Vector2();
window.ShelfScene = {
  sync,
  resize,
  wood,
  /** The theme changed: the wall takes its color. */
  theme() { rows.forEach((row) => row.wall.material.color.copy(wallColor())); if (renderer) renderer.setClearColor(theme("background", "#121117")); dirty(); },
  /** What's under a point of the page: { row, index } (index -1 when it's a shelf but no box). */
  pick(x, y) {
    if (!renderer) return null;
    point.set(x / canvas.clientWidth * 2 - 1, -(y / canvas.clientHeight) * 2 + 1);
    ray.setFromCamera(point, camera);
    const groups = [...rows.values()].map((r) => r.holder), hit = ray.intersectObjects(groups, true).find((h) => h.object.userData.box);
    if (hit) { const b = hit.object.userData.box; return { row: App.rows.findIndex((r) => r.id === b.row.id), index: b.i }; }
    const at = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), at)) return null;
    const i = Math.floor((0.9 - at.y) / ROW);
    return i >= 0 && i < App.rows.length ? { row: i, index: -1 } : null;
  },
  /** Where a box's front is on the page, so the opening case can start from there. */
  rect(rowId, index) {
    const row = rows.get(rowId), b = row && row.boxes.get(index);
    if (!b) return null;
    const s = row.s, w = (row.info.kind === "card" ? s.h * b.shape : s.w) / 2, pts = [[-w, 0], [w, 0], [-w, s.h], [w, s.h]];
    b.group.updateMatrixWorld(true);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    pts.forEach((p) => {
      const v = new THREE.Vector3(p[0], p[1], s.d / 2).applyMatrix4(b.group.matrixWorld).project(camera);
      const x = (v.x + 1) / 2 * canvas.clientWidth, y = (1 - v.y) / 2 * canvas.clientHeight;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    });
    return { left: x0, top: y0, width: x1 - x0, height: y1 - y0, shape: w * 2 / s.h };
  },
  /** Takes a box off the shelf while its case is open, and puts it back. */
  hide(rowId, index, hidden) { const row = rows.get(rowId), b = row && row.boxes.get(index); if (b) { b.hidden = hidden; b.group.visible = !hidden; dirty(); } },
  /** How many pixels one place along the selected shelf is, for a finger dragging it. */
  stepPx() { const r = App.rows[App.active], row = r && rows.get(r.id); return row ? row.s.step * canvas.clientHeight / 2.17 : 60; }
};
try { start(); window.ShelfScene.theme(); } catch (e) { console.log("Shelves: no WebGL here: " + e.message); document.body.classList.add("flat"); window.dispatchEvent(new Event("shelves:ready")); }
window.addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => { if (!document.hidden) dirty(); });
