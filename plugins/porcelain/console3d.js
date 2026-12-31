// A console, turning: one small three.js view that both of Porcelain's pages use. It is put inside whatever element
// should show the console (the selected folder's tile, the folder window's stand, the second screen) and draws the
// real model of it (models/, see CREDITS.md), lit like a product on a white table. One view, one model at a time.
import * as THREE from "three";
import { GLTFLoader } from "./lib/GLTFLoader.js";
import { MeshoptDecoder } from "./lib/meshopt_decoder.module.js";
import { RoomEnvironment } from "./lib/RoomEnvironment.js";

// A plugin with no internet permission may only fetch its own files. three.js fetches the pictures packed inside a model
// as blob: addresses, which that rule turns away, and the consoles come out blank. Without createImageBitmap it loads
// them as ordinary pictures instead, which the rule allows. (Shelves does the same.)
if (window.createImageBitmap) window.createImageBitmap = undefined;

export const MODELS = window.PORCELAIN_MODELS;
/** The quarter turn each console is first seen at, and photographed at for its tile. */
export const POSE = -0.62;

/** Parts a model comes with that aren't the console: left out, so the console itself fills the picture. */
const EXTRAS = {};      // (the models' loose extras are left out when they are packed)

let renderer, scene, camera, loader, holder, canvas;
const made = new Map();                 // model name -> a promise of its group, sized to fit
let shown = "", host = null, running = 0, last = 0, angle = POSE, still = false, wanted = 0;

function setup() {
  if (renderer) return;
  canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  // Lit from one side more than evenly, so a white console keeps its shape on a white page as it turns.
  const key = new THREE.DirectionalLight(0xfff6ea, 2.3);
  key.position.set(-2.6, 3.2, 2.4);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0x1c2026, 0.3));
  camera = new THREE.PerspectiveCamera(26, 1, 0.5, 12);
  camera.position.set(0, 1.25, 3.5);
  camera.lookAt(0, 0.02, 0);
  holder = new THREE.Group();
  scene.add(holder);
  loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
}

/**
 * Gets [group] ready to be drawn without a pause: its pictures decoded off the page's own thread and handed to the
 * graphics card, its materials' programs built. Without this the first frame of a console does all of it at once.
 */
async function prepare(group) {
  const maps = new Set();
  group.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) for (const k in m) if (m[k] && m[k].isTexture) maps.add(m[k]);
  });
  for (const t of maps) {
    try { if (t.image && t.image.decode) await t.image.decode(); } catch (e) {}
    renderer.initTexture(t);
  }
  try { await renderer.compileAsync(group, camera, scene); } catch (e) {}
  return group;
}

function load(name) {
  if (!made.has(name)) made.set(name, loader.loadAsync("models/" + name + ".glb").then((gltf) => {
    const extras = EXTRAS[name];
    if (extras) gltf.scene.traverse((o) => { if (o.isMesh && extras.test(o.material.name)) o.visible = false; });
    gltf.scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    gltf.scene.traverse((o) => { if (o.isMesh && o.visible) box.expandByObject(o); });
    const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
        // Sized by the widest it gets while turning, so it never leaves the picture.
    const k = Math.min(1.62 / Math.hypot(size.x, size.z), 1.15 / size.y);
    gltf.scene.position.set(-mid.x, -mid.y, -mid.z);
    const group = new THREE.Group();
    group.add(gltf.scene);
    group.scale.setScalar(k);
    group.userData.fit = { k, mid: mid.clone() };
    group.userData.size = size.multiplyScalar(k);
    group.userData.light = gltf.scene.getObjectByName("Light") || null;
    return prepare(group);
  }));
  return made.get(name);
}

function fit() {
  const w = host.clientWidth, h = host.clientHeight;
  if (!w || !h) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // A game's loading has its title over the foot of the picture, so the console stands a little above the middle.
  if (act && act.rise) camera.setViewOffset(w, h, 0, Math.round(h * act.rise), w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

function frame(now) {
  running = 0;
  if (!host || !(shown || act) || document.hidden) return;
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (act) { act.tick(dt, now); renderer.render(scene, camera); running = requestAnimationFrame(frame); return; }
  if (!still) angle += dt * 0.55;
  holder.rotation.y = angle;
  holder.position.y = still ? 0 : Math.sin(now / 900) * 0.03;
  renderer.render(scene, camera);
  if (!still) running = requestAnimationFrame(frame);
}
function go() { if (!running && host && (shown || act)) { last = performance.now(); running = requestAnimationFrame(frame); } }

/**
 * Shows console [id] turning inside [el], or stops and takes the view away with no arguments. Answers whether there is a
 * model of it. [done] is told once it is on screen, so a picture standing in for it can go.
 */
export function show(el, id, opts) {
  const name = id && MODELS[id];
  const turn = ++wanted;
  if (act) act.end();
  if (!el || !name) {
    shown = ""; host = null;
    if (canvas && canvas.parentNode) canvas.remove();
    return false;
  }
  setup();
  still = !!(opts && opts.still);
  load(name).then((group) => {
    if (turn !== wanted) return;
    holder.clear();
    holder.add(group);
    holder.visible = true;
    if (shown !== name) angle = POSE;
    shown = name; host = el;
    el.appendChild(canvas);
    fit();
    // Drawn once straight away, so it is there before the picture standing in for it goes; then it turns.
    holder.rotation.y = angle; holder.position.y = 0;
    renderer.render(scene, camera);
    if (opts && opts.done) opts.done();
    go();
  }).catch(() => {});
  return true;
}

/** One picture of [name] (a model's file name) at [size] pixels, as a PNG address: how the tiles' pictures are made. */
export async function photograph(name, size) {
  setup();
  const group = await load(name);
  holder.clear(); holder.add(group); holder.visible = true;
  holder.rotation.y = POSE; holder.position.y = 0;
  renderer.setPixelRatio(1);
  // Drawn at twice the size and brought down, so edges and fine print come out smooth.
  renderer.setSize(size * 2, size * 2, false);
  camera.aspect = 1; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const small = document.createElement("canvas"); small.width = small.height = size;
  const pen = small.getContext("2d"); pen.imageSmoothingQuality = "high";
  pen.drawImage(canvas, 0, 0, size, size);
  return small.toDataURL("image/png");
}

// ---------------------------------------------------------------- a game going into its console

/**
 * Where each console takes its game, by model: the way in, then how far across (x) and, for a slot in the front or
 * back, how far up (y), or for one in the top how far back (z), each from -1 to 1 across the console. The models are
 * single pieces, so no lid lifts and no tray comes out: a disc goes down through the lid, or in at the front.
 *   top-cart    a cartridge down into the top, left standing in it
 *   front-cart  a cartridge flat into the front
 *   back-cart   a handheld, turned round: a cartridge down into its back
 *   rear-cart   an open handheld, turned round: a card into its back edge
 *   top-disc    a disc down onto the middle of the lid
 *   front-disc  a disc flat into the front; "wall-disc" the same, standing, for a console that stands
 *   none        nothing to put in: the game's picture goes into the screen
 */
const SEATS = {
  atari2600: ["top-cart", 0, -0.2], nes: ["front-cart", 0, 0.1], snes: ["top-cart", 0, 0.1], n64: ["top-cart", 0, -0.15],
  mastersystem: ["top-cart", 0, -0.15], megadrive: ["top-cart", 0, 0], saturn: ["top-disc", 0, 0],
  psx: ["top-disc", 0, 0], dreamcast: ["top-disc", 0, 0.05], gc: ["top-disc", 0, 0],
  gb: ["back-cart", 0, 0], gbc: ["back-cart", 0, 0], gba: ["back-cart", 0, 0], ngpc: ["back-cart", 0, 0], atarilynx: ["back-cart", 0, 0],
  psp: ["back-cart", 0, 0], psvita: ["back-cart", 0.3, 0], switch: ["back-cart", 0.2, 0],
  ds_lite: ["rear-cart", 0, -0.6], "3ds_xl": ["rear-cart", 0, 0],
  ps2_fat: ["front-disc", -0.35, 0.3], ps3: ["front-disc", -0.1, 0.25], xbox: ["front-disc", 0, 0.1], xbox360: ["front-disc", 0, 0.3],
  wiiu: ["front-disc", -0.2, 0.2], wii: ["wall-disc", 0, 0.1], steam_deck: ["none", 0, 0],
};
/** How the console is turned to show the way in: up and down (x), then round (y). */
const SHOWN = { top: [0.3, -0.45], front: [0.1, -0.62], back: [0.22, Math.PI - 0.5], none: [0.05, -0.25] };
// The scene's moments, in seconds: the console is in and the game shown, the game is over its way in, it is in, the
// console has turned to face you, and the scene is over.
const T_SHOWN = 0.85, T_OVER = 1.4, T_IN = 1.78, T_FACING = 2.55, T_END = 3.15;

let act = null;   // the loading scene that is up, if one is
/** Each console's moving parts, seat and launch steps, from Mirmire Cartouche (models/parts.json, by tools/consoles.py). */
const parts = fetch("models/parts.json").then((r) => r.json()).catch(() => null);

const inOut = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const outCubic = (u) => 1 - Math.pow(1 - u, 3);
const inCubic = (u) => u * u * u;
const span = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/** The game's picture on a canvas, filling it ([round]: cut to a disc with its hole). Plain until the picture loads. */
function printed(url, w, h, round) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"), tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const draw = (img) => {
    g.clearRect(0, 0, w, h);
    g.save();
    if (round) { g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, 7); g.arc(w / 2, h / 2, w * 0.14, 0, 7, true); g.clip(); }
    const fill = g.createLinearGradient(0, 0, w, h); fill.addColorStop(0, "#e9eef3"); fill.addColorStop(1, "#b9c4cf");
    g.fillStyle = fill; g.fillRect(0, 0, w, h);
    if (img) { const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * k, ih = img.naturalHeight * k; g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih); }
    g.restore();
    if (round) {   // the clear ring and the hole in the middle
      g.beginPath(); g.arc(w / 2, h / 2, w * 0.14, 0, 7); g.arc(w / 2, h / 2, w * 0.055, 0, 7, true); g.fillStyle = "rgba(225,232,240,.92)"; g.fill();
      g.beginPath(); g.arc(w / 2, h / 2, w * 0.14, 0, 7); g.lineWidth = w * 0.006; g.strokeStyle = "rgba(0,0,0,.25)"; g.stroke();
    }
    tex.needsUpdate = true;
  };
  draw(null);
  if (url) {
    const img = new Image();
    img.onload = () => { try { draw(img); g.getImageData(0, 0, 1, 1); } catch (e) { draw(null); } };
    img.src = url;
  }
  return tex;
}

/** A cartridge [w] wide and [h] tall, standing, with the game's picture as its label, facing +z. */
function cartridge(w, h, t, url, planes) {
  const group = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0x8d949c, roughness: 0.55, metalness: 0.05, clippingPlanes: planes });
  const dark = new THREE.MeshStandardMaterial({ color: 0x5d646c, roughness: 0.7, clippingPlanes: planes });
  group.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, t), shell));
  const grip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, h * 0.1, t * 1.04), dark); grip.position.y = h * 0.4; group.add(grip);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.84, h * 0.62), new THREE.MeshStandardMaterial({ map: printed(url, 256, Math.round(256 * (h * 0.62) / (w * 0.84))), roughness: 0.4, clippingPlanes: planes, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  label.position.set(0, -h * 0.02, t / 2 + 0.002); group.add(label);
  const back = label.clone(); back.rotation.y = Math.PI; back.position.z = -t / 2 - 0.002; group.add(back);
  return group;
}

/** A flat slab [w] by [h] and [t] thick, its corners rounded by [r], the top right one cut off by [cut]. */
function slab(w, h, t, r, cut, material) {
  const x = w / 2, y = h / 2, s = new THREE.Shape();
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  if (cut) { s.lineTo(x, y - cut); s.lineTo(x - cut, y); } else { s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); }
  s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -t / 2);
  return new THREE.Mesh(g, material);
}

/**
 * A game card Porcelain has no model of, in the shape of the real thing, standing, the game's picture as its label,
 * facing +z, its contacts at the bottom. [look]: "lynx", a black card with a curved lip along the top to pull it out
 * by; "vita", a small dark card with one corner cut off.
 */
function gameCard(look, w, h, t, url, planes) {
  const group = new THREE.Group(), vita = look === "vita";
  const shell = new THREE.MeshStandardMaterial({ color: vita ? 0x23272f : 0x17181b, roughness: vita ? 0.5 : 0.62, metalness: 0.04, clippingPlanes: planes });
  const gold = new THREE.MeshStandardMaterial({ color: 0xd2a94a, roughness: 0.3, metalness: 0.9, clippingPlanes: planes });
  group.add(slab(w, h, t, Math.min(w, h) * 0.05, vita ? w * 0.16 : 0, shell));
  const lw = w * 0.84, lh = h * (vita ? 0.5 : 0.56), ly = h * (vita ? 0.12 : 0.02);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), new THREE.MeshStandardMaterial({ map: printed(url, 256, Math.round(256 * lh / lw)), roughness: 0.4, clippingPlanes: planes, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  label.position.set(0, ly, t / 2 + 0.0015); group.add(label);
  if (vita) {
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, h * 0.035, t * 1.3), shell); ridge.position.set(-w * 0.12, h * 0.43, 0); group.add(ridge);
  } else {
    // The lip: a rounded bar proud of both faces, right across the top.
    const lip = new THREE.Mesh(new THREE.CylinderGeometry(t * 1.5, t * 1.5, w * 0.94, 20), shell); lip.rotation.z = Math.PI / 2; lip.scale.z = 1; lip.position.y = h / 2 - t * 1.5; group.add(lip);
  }
  // The contacts: a row of gold fingers along the bottom of the back.
  const n = vita ? 9 : 14, fw = w * 0.8 / n;
  for (let i = 0; i < n; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(fw * 0.62, h * 0.13, t * 0.06), gold);
    f.position.set(-w * 0.4 + fw * (i + 0.5), -h / 2 + h * 0.09, -t / 2 - t * 0.02); group.add(f);
  }
  return group;
}

/** The game's picture alone, on a thin white card: for a console nothing goes into. */
function card(w, h, t, url) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, t), new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.5 })));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, h * 0.955), new THREE.MeshStandardMaterial({ map: printed(url, 384, Math.round(384 * (h * 0.955) / (w * 0.94))), roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  face.position.z = t / 2 + Math.max(0.004, t * 0.25); group.add(face);      // well clear of the card under it, or the two fight for the same depth
  return group;
}

/** A disc of radius [r], lying flat, the game's picture printed on top. */
function disc(r, url, planes) {
  const group = new THREE.Group(), t = r * 0.025;
  const under = new THREE.MeshStandardMaterial({ color: 0xd5dcea, roughness: 0.18, metalness: 1, clippingPlanes: planes, side: THREE.DoubleSide });
  const ring = new THREE.RingGeometry(r * 0.11, r, 64);
  const bottom = new THREE.Mesh(ring, under); bottom.rotation.x = Math.PI / 2; bottom.position.y = -t / 2; group.add(bottom);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshStandardMaterial({ map: printed(url, 384, 384, true), transparent: true, alphaTest: 0.5, roughness: 0.3, clippingPlanes: planes, side: THREE.DoubleSide }));
  top.rotation.x = -Math.PI / 2; top.position.y = t / 2; group.add(top);
  return group;
}

/** A soft round shadow, for under the console. */
function shadow() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d"), fill = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  fill.addColorStop(0, "rgba(20,30,45,.34)"); fill.addColorStop(1, "rgba(20,30,45,0)");
  g.fillStyle = fill; g.fillRect(0, 0, 128, 128);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/**
 * The game going into its console, inside [el]: console [id] comes in and the game, with picture [art] on it, is shown
 * over it. It waits like that (a download can finish) until the answer's insert() is called; then the game goes in, the
 * console's light comes on and it turns to face you. [on] is told of each moment: seated(), power(), leaving() as the
 * scene closes in, done(). stop() takes the scene away. Answers null when there is no model of the console.
 */
export function stage(el, id, art, on) {
  const name = id && MODELS[id];
  if (!el || !name) return null;
  on = on || {};
  const turn = ++wanted;
  if (act) act.end();
  setup();
  renderer.localClippingEnabled = true;
  shown = ""; holder.visible = false;
  let over = false, t = 0, armed = false, told = {}, rig = null, lit = null;
  const me = {
    tick() {}, insert() { armed = true; me.armed = true; }, armed: false, undo: null,
    end() {
      over = true;
      if (act === me) act = null;
      if (rig) { scene.remove(rig); rig = null; }
      if (me.undo) me.undo();
      if (lit) { lit.material = lit.userData.plain; lit = null; }
      holder.visible = true;
      if (host === el) host = null;
      if (canvas.parentNode === el) canvas.remove();
    },
    stop() { me.end(); },
  };
  act = me;
  Promise.all([load(name), parts]).then(([group, known]) => {
    if (over || turn !== wanted) return;
    if (known && known.consoles[name]) { real(me, el, group, known, name, art, on, () => over, (r) => { rig = r; }); return; }
    const seat = SEATS[name] || ["none", 0, 0], kind = seat[0], S = group.userData.size;
    const way = kind === "none" ? "none" : kind.indexOf("top") === 0 ? "top" : kind.indexOf("front") === 0 || kind === "wall-disc" ? "front" : "back";
    const isDisc = kind.indexOf("disc") > 0, plane = new THREE.Plane(), planes = kind === "back-cart" || kind === "none" ? [] : [plane];
    rig = new THREE.Group();
    holder.clear();
    rig.add(group);
    scene.add(rig);
    const blob = shadow(); blob.scale.set(S.x * 1.5, S.z * 1.5 + 0.3, 1); blob.position.y = -S.y / 2 - 0.004; rig.add(blob);

    // The game: a disc, a cartridge, or just its picture.
    let game, len, thick;
    if (isDisc) { const r = kind === "wall-disc" ? Math.min(S.y, S.z) * 0.36 : Math.min(0.3, Math.min(S.x, S.z) * 0.4); game = disc(r, art, planes); len = r * 2; thick = r * 0.025; }
    else {
      const small = kind === "rear-cart" || name === "psvita" || name === "switch";
      const w = small ? Math.min(0.16, S.x * 0.22) : Math.max(0.24, Math.min(0.46, S.x * 0.46));
      len = kind === "none" ? w * 1.35 : w * (small ? 1 : 0.9); thick = small ? w * 0.1 : w * 0.16;
      game = cartridge(w, len, thick, art, planes);
    }
    rig.add(game);

    // Its three places, all from the console's middle: shown over it, over the way in, and in.
    const X = seat[1] * S.x / 2, q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, "YXZ"));
    const big = Math.min(1.7, 0.5 / len), up = S.y / 2 + (isDisc ? len * big * 0.5 : len * big * 0.6) + 0.1;
    let from, to, turnIn, dir;
    if (kind === "top-cart") { dir = new THREE.Vector3(0, -1, 0); const z = seat[2] * S.z / 2, y = S.y / 2; from = new THREE.Vector3(X, y + len / 2 + 0.07, z); to = new THREE.Vector3(X, y + len / 2 - len * 0.5, z); turnIn = q(0, 0, 0); plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, y - 0.004, 0)); }
    else if (kind === "front-cart") { dir = new THREE.Vector3(0, 0, -1); const y = seat[2] * S.y / 2, z = S.z / 2; from = new THREE.Vector3(X, y, z + len / 2 + 0.07); to = new THREE.Vector3(X, y, z - len / 2 - 0.01); turnIn = q(-Math.PI / 2, 0, 0); plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, z - 0.004)); }
    else if (kind === "back-cart") { dir = new THREE.Vector3(0, -1, 0); const z = -S.z / 2 + thick * 0.1, y = S.y / 2; from = new THREE.Vector3(X, y + len / 2 + 0.07, z); to = new THREE.Vector3(X, y - len * 0.42, z); turnIn = q(0, Math.PI, 0); }
    else if (kind === "rear-cart") { dir = new THREE.Vector3(0, 0, 1); const y = seat[2] * S.y / 2, z = -S.z / 2; from = new THREE.Vector3(X, y, z - len / 2 - 0.07); to = new THREE.Vector3(X, y, z + len / 2 + 0.01); turnIn = q(-Math.PI / 2, Math.PI, 0); plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, z + 0.004)); }
    else if (kind === "top-disc") { dir = new THREE.Vector3(0, -1, 0); const z = seat[2] * S.z / 2, y = S.y / 2; from = new THREE.Vector3(X, y + 0.3, z); to = new THREE.Vector3(X, y - thick * 2, z); turnIn = q(0, 0, 0); plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, y - 0.006, 0)); }
    else if (kind === "front-disc" || kind === "wall-disc") { dir = new THREE.Vector3(0, 0, -1); const y = seat[2] * S.y / 2, z = S.z / 2; from = new THREE.Vector3(X, y, z + len / 2 + 0.07); to = new THREE.Vector3(X, y, z - len / 2 - 0.01); turnIn = q(0, 0, kind === "wall-disc" ? -Math.PI / 2 : 0); plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, z - 0.004)); }
    else { from = new THREE.Vector3(0, S.y * 0.1, S.z / 2 + 0.25); to = new THREE.Vector3(0, 0, S.z / 2 + 0.01); turnIn = q(0, 0, 0); }
    // Shown over the console, but never out of the top of the picture (a handheld stands tall).
    const top = (0.74 - (-0.36 + 0.76 * S.y / 2)) / 0.76 - len * big / 2;
    const local = plane.clone(), pose = SHOWN[way], home = new THREE.Vector3(0, Math.min(up, top), way === "back" && up > top ? -S.z / 2 - 0.12 : 0);
    // Shown facing you whichever way the console is turned: a disc on edge, a cartridge upright.
    const facing = () => q(isDisc ? Math.PI / 2 - 0.25 : -0.12, -rig.rotation.y + (way === "back" ? 0 : 0), 0);

    lit = group.userData.light;
    if (lit) { lit.userData.plain = lit.userData.plain || lit.material; lit.material = lit.userData.plain.clone(); }

    host = el;
    el.appendChild(canvas);
    fit();
    const say = (what) => { if (!told[what]) { told[what] = 1; if (on[what]) on[what](); } };
    me.tick = (dt, now) => {
      t += dt;
      if (!armed) t = Math.min(t, T_SHOWN);            // waits, shown, until it may go in
      const sway = Math.sin(now / 700) * 0.04, bob = Math.sin(now / 900) * 0.02;
      // The console: in from the right, turned to show its way in; after the game is in, round to face you and close.
      const a = outCubic(span(t, 0, 0.7)), f = inOut(span(t, T_IN + 0.12, T_FACING)), near = inCubic(span(t, T_FACING - 0.15, T_END));
      const facingY = way === "back" ? Math.PI * 2 - 0.3 : -0.3;
      rig.rotation.x = pose[0] * (1 - f) + 0.06 * f;
      rig.rotation.y = (POSE + (pose[1] - POSE) * a) * (1 - f) + facingY * f + sway * (1 - f);
      const bump = t > T_IN ? Math.sin(Math.min(1, (t - T_IN) / 0.22) * Math.PI) * 0.035 : 0;
      const k = 0.76 + 0.28 * f + 1.7 * near;
      rig.scale.setScalar(k);
      rig.position.set((1 - a) * 2.6, (-0.36 + 0.76 * S.y / 2) * (1 - f) + bob * (1 - f) - bump - 0.02 * f, 0);   // standing on one line, whatever its height
      // The game: comes up, is shown, turns over its way in, goes in.
      const b = inOut(span(t, T_SHOWN, T_OVER)), c = inCubic(span(t, T_OVER, T_IN));
      const shownAt = outCubic(span(t, 0.25, 0.75));
      game.visible = t > 0.25 && !(kind === "none" && c >= 1);
      game.position.copy(home).lerp(from, b).lerp(to, c);
      game.position.y += (1 - shownAt) * 0.5 + bob * 1.5 * (1 - b);
      game.quaternion.copy(facing()).slerp(turnIn, b);
      if (isDisc && b > 0) game.rotateY(t * (2 + 10 * c));
      const size = (big + (1 - big) * b) * shownAt * (kind === "none" ? 1 - 0.75 * c : 1);
      game.scale.setScalar(Math.max(0.001, size));
      rig.updateMatrixWorld(true);
      if (planes.length) { plane.copy(local).applyMatrix4(rig.matrixWorld); if (c <= 0) plane.constant = 1e3; }   // cut only while it goes in
      if (lit && t > T_IN + 0.15) { const m = lit.material; m.emissive = m.emissive || new THREE.Color(); m.emissive.set(0xff2a1f); m.emissiveIntensity = 3 * span(t, T_IN + 0.15, T_IN + 0.4); m.color.set(0xff5a4a); }
      if (t >= T_IN) say("seated");
      if (t >= T_IN + 0.2) say("power");
      if (t >= T_FACING - 0.1) say("leaving");
      if (t >= T_END) say("done");
    };
    // For tools/loads.html: the scene as it stands at [at] seconds, as a picture.
    me.snap = (at) => { armed = true; t = at; me.tick(0, 0); renderer.render(scene, camera); return canvas.toDataURL("image/png"); };
    if (on.ready) on.ready();
    go();
  }).catch(() => { me.end(); if (on.done) on.done(); });
  return me;
}

// ---------------------------------------------------------------- the launch as Mirmire Cartouche plays it

const CM = 0.1;                                       // a centimetre, in the models' units
const V = (a) => new THREE.Vector3(a[0], a[1], a[2]), Q = (a) => new THREE.Quaternion(a[0], a[1], a[2], a[3]);
const EASE = {
  linear: (u) => u, in: (u) => u * u * u, out: (u) => 1 - Math.pow(1 - u, 3),
  inOut: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
  outBack: (u) => 1 + 2.70158 * Math.pow(u - 1, 3) + 1.70158 * Math.pow(u - 1, 2),
};
/** A step's value, or what Cartouche takes when the step leaves it out. */
const val = (step, group, key, otherwise) => { const g = step[group]; return g && typeof g[key] === "number" ? g[key] : otherwise; };

/**
 * The launch of console [name] with its real parts: the steps of its launch.json, each a whole state of the scene
 * reached from the one before (see Mirmire Cartouche's docs/adding-a-launch-animation.md). The console comes forward
 * and opens; the game waits in front until insert(); then it goes to the seat along the way in, the console closes
 * and comes on, and the scene ends. Seen by Cartouche's camera, so the steps look as they were tuned.
 */
// A lit screen with no picture of its own: brighter towards the top with a soft band of light across it, so it
// reads as a screen that is on and not as a flat sheet of colour.
function sheen(o) {
  o.geometry.computeBoundingBox();
  const b = o.geometry.boundingBox, lo = { value: b.min.clone() }, size = { value: b.getSize(new THREE.Vector3()) };
  o.material.customProgramCacheKey = () => "sheen";
  o.material.onBeforeCompile = (sh) => {
    sh.uniforms.sheenLo = lo; sh.uniforms.sheenSize = size;
    sh.vertexShader = "uniform vec3 sheenLo; uniform vec3 sheenSize; varying vec2 vSheen;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvSheen = (position.xy - sheenLo.xy) / sheenSize.xy;");
    sh.fragmentShader = "varying vec2 vSheen;\n" + sh.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{ float band = smoothstep(0.34, 0.0, abs(vSheen.y - 0.42 - 0.22 * sin(vSheen.x * 3.1))); totalEmissiveRadiance *= mix(0.5, 1.25, vSheen.y) + 0.55 * band; totalEmissiveRadiance += totalEmissiveRadiance.b * vec3(0.0, 0.22, 0.05) * band; }");
  };
}

function real(me, el, group, known, name, art, on, gone, keep) {
  const spec = known.consoles[name], steps = spec.steps, choice = Math.min(steps.length - 1, Math.max(1, spec.choice));
  const rig = new THREE.Group();          // the console, as Cartouche has it: its own origin and size
  const undo = group.userData.fit, inner = new THREE.Group();
  inner.scale.setScalar(1 / undo.k); inner.position.copy(undo.mid);
  holder.clear(); inner.add(group); rig.add(inner); scene.add(rig); keep(rig);
  const game = new THREE.Group(); scene.add(game);
  // When each step is reached and how long it is held.
  const times = []; let at = 0;
  steps.forEach((s, i) => { if (i) at += Math.max(0.01, s.dur || 0); const reached = at; at += Math.max(0, s.hold || 0); times.push([reached, at]); });
  const T_CHOICE = times[choice][0], T_GO = times[choice][1], T_END = at;
  let T_SEATED = T_END, T_DARK = T_END;
  for (let i = steps.length - 1; i > choice; i--) {
    if (val(steps[i], "disc", "inRow", 1) < 0.5 && Math.abs(val(steps[i], "disc", "lift", 0)) < 0.001) T_SEATED = times[i][0];
    if (val(steps[i], "fx", "black", 0) >= 1 || val(steps[i], "fx", "fade", 0) >= 1) T_DARK = times[i - 1][1];
  }
  /** [read] of the scene at [t] seconds: between the two steps around it, along the later one's ease. */
  const blend = (t, read) => {
    let i = 0; while (i < steps.length - 1 && t >= times[i + 1][0]) i++;
    if (i >= steps.length - 1 || t <= times[i][1]) return read(steps[i]);
    const u = (t - times[i][1]) / (times[i + 1][0] - times[i][1]), a = read(steps[i]), b = read(steps[i + 1]);
    return a + (b - a) * (EASE[steps[i + 1].ease] || EASE.inOut)(u);
  };

  // The parts, by the node each moves; a material's glow.
  const node = (path) => group.getObjectByName(path.split("/").pop().replace(/[^\w-]/g, ""));
  const moving = spec.parts.map((p) => ({
    // Packing the model may have put a scale of its own on a node: what it added to the rest place stays on.
    p, nodes: p.nodes.map((n) => ({ o: node(n.node), a: n.at_rest, b: n.moved })).filter((n) => n.o).map((n) => {
      n.o.updateMatrix();
      n.kept = new THREE.Matrix4().compose(V(n.a.position), Q(n.a.rotation), V(n.a.scale)).invert().multiply(n.o.matrix);
      n.o.matrixAutoUpdate = false;
      return n;
    }),
    glows: p.materials.map((m) => { const o = node(m.node); if (!o || !o.isMesh) return null; o.userData.plain = o.userData.plain || o.material; o.material = o.userData.plain.clone(); if (m.color) o.material.emissive.setRGB(m.color[0], m.color[1], m.color[2]); else if (o.material.emissiveMap) { /* its own lit picture, as its author made it */ } else if (m.own && o.material.map) { o.material.emissive.set(0xffffff); o.material.emissiveMap = o.material.map; } else if (o.material.emissive.getHex() === 0) o.material.emissive.copy(o.material.color); if (m.sheen) sheen(o); return { o, a: m.at_rest, b: o.material.emissiveMap && o.userData.plain.emissiveMap ? o.userData.plain.emissiveIntensity * (m.level == null ? 1 : m.level) : m.moved, dim: m.dim }; }).filter(Boolean),
    carries: JSON.stringify(p.seat) !== JSON.stringify(spec.seat),
  }));
  const rest = moving.map((m) => m.nodes.map((n) => ({ o: n.o, p: n.o.position.clone(), q: n.o.quaternion.clone(), s: n.o.scale.clone() })));
  me.undo = () => {
    scene.remove(game);
    rest.forEach((list) => list.forEach((r) => { r.o.position.copy(r.p); r.o.quaternion.copy(r.q); r.o.scale.copy(r.s); r.o.matrixAutoUpdate = true; r.o.updateMatrix(); }));
    moving.forEach((m) => m.glows.forEach((g) => { g.o.material = g.o.userData.plain; }));
    camera.fov = 26; camera.position.set(0, 1.25, 3.5); camera.lookAt(0, 0.02, 0);
  };
  camera.fov = 32; camera.position.set(0, 0.1, 3.7); camera.rotation.set(0, 0, 0);

  // The game's own model, its picture printed on its label; where it waits, in front of the console.
  const seat0 = { p: V(spec.seat.position), q: Q(spec.seat.rotation) }, way = V(spec.approach).normalize();
  const across = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), way), presented = Q(spec.presented);
  const waiting = { p: new THREE.Vector3(-0.92, 0.16, 0.9), q: new THREE.Quaternion(), s: 1 };
  let spin = 0, t = 0, told = {}, ready = false;
  const medium = new THREE.Group(); game.add(medium); game.visible = false;
  const about = known.media[spec.medium];
  // A cartridge Porcelain has no model of is a plain one of the same size, the picture on its front.
  (about.plain ? Promise.resolve({ scene: about.picture ? card(about.plain[0], about.plain[1], about.plain[2], art) : about.look ? gameCard(about.look, about.plain[0], about.plain[1], about.plain[2], art, []) : cartridge(about.plain[0], about.plain[1], about.plain[2], art, []) }) : loader.loadAsync("models/media/" + spec.medium + ".glb").then((g) => prepare(g.scene).then(() => g))).then((gltf) => {
    if (gone()) return;
    const size = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());   // before it takes the game's size
    const larger = about.plain ? 1 : about.shown || 1;
    gltf.scene.scale.setScalar(1 / larger);                // its real size
    size.divideScalar(larger);
    medium.add(gltf.scene);
    waiting.s = 0.5 / Math.max(size.x, size.y);
    const label = gltf.scene.getObjectByName("Label"), round = known.media[spec.medium].media !== "cartridge" && Math.abs(size.x - size.y) < size.x * 0.1;
    if (label && label.isMesh) {
      const tex = printed(art, 512, round ? 512 : Math.max(64, Math.round(512 * size.y / size.x)), false);
      tex.flipY = false;
      label.material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0 });
    }
  }).catch(() => {});

  if (on.real) on.real();                                   // before the picture takes the stage's size
  me.rise = 0.075;
  host = el; el.appendChild(canvas); fit();
  const say = (what) => { if (!told[what]) { told[what] = 1; if (on[what]) on[what](); } };
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), v1 = new THREE.Vector3();
  me.tick = (dt, now) => {
    t += dt;
    if (!me.armed) t = Math.min(t, T_GO);                      // the game waits in front until it may go in
    const clock = now / 1000, N = (group, key, otherwise) => blend(t, (s) => val(s, group, key, otherwise));
    // The console: its own pose, as much of it as the step takes, then the step's turn, size and place.
    const pose = N("console", "pose", 1), sway = N("console", "sway", 7) * Math.PI / 180, bob = N("console", "bob", 0.5) * CM;
    e.set(N("console", "rx", 0) * Math.PI / 180, N("console", "ry", 0) * Math.PI / 180, N("console", "rz", 0) * Math.PI / 180, "XYZ");
    rig.quaternion.setFromAxisAngle(v1.set(0, 1, 0), Math.sin(clock * 0.9) * sway * 0.5 * pose).multiply(q1.identity().slerp(presented, pose)).multiply(q2.setFromEuler(e));
    rig.scale.setScalar(N("console", "scale", 1));
    // Once seated, a console that comes right up to the screen has the screen to itself: the words under it step back.
    if (t > T_SEATED && N("console", "scale", 1) > 1.45) say("close");
    rig.position.set(N("console", "px", 0) * CM, N("console", "py", 0) * CM + Math.sin(clock * 1.3) * bob * pose, N("console", "pz", 0) * CM);
    // Its parts, each between its rest and fully moved; the seat goes with the part that carries it (a tray).
    const sp = seat0.p.clone(), sq = seat0.q.clone();
    moving.forEach((m) => {
      const v = N("parts", m.p.property, m.p.rest), f = m.p.open === m.p.rest ? 0 : (v - m.p.rest) / (m.p.open - m.p.rest);
      m.nodes.forEach((n) => {
        n.o.matrix.compose(V(n.a.position).lerp(V(n.b.position), f), Q(n.a.rotation).slerp(Q(n.b.rotation), f), V(n.a.scale).lerp(V(n.b.scale), f)).multiply(n.kept);
        n.o.matrixWorldNeedsUpdate = true;
      });
      // A glow; a screen is also dark until it lights ("dim": how much of its picture shows while off).
      m.glows.forEach((g) => { g.o.material.emissiveIntensity = g.a + (g.b - g.a) * f; if (g.dim != null) g.o.material.color.copy(g.o.userData.plain.color).multiplyScalar(g.dim + (1 - g.dim) * Math.min(1, Math.max(0, f))); });
      if (m.carries) { sp.lerp(V(m.p.seat.position), f); sq.slerp(Q(m.p.seat.rotation), f); }
    });
    // The game: over the seat by its lift along the way in, moved across it and tilted; or waiting in front.
    spin += N("disc", "spin", 0) * Math.PI * 2 * dt;
    rig.updateMatrixWorld(true);
    e.set(N("disc", "rx", 0) * Math.PI / 180, N("disc", "ry", 0) * Math.PI / 180, 0, "XYZ");
    const above = v1.set(N("disc", "dx", 0) * CM, N("disc", "dy", 0) * CM, 0).applyQuaternion(across).addScaledVector(way, N("disc", "lift", 0) * CM);
    m4.compose(sp.add(above.applyQuaternion(sq)), sq.multiply(q1.setFromEuler(e)), v1.set(1, 1, 1)).premultiply(rig.matrixWorld);
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    m4.decompose(p, q, s);
    const away = 1 - N("disc", "inRow", 1), shown = N("disc", "visible", 1);
    const hover = Math.sin(clock * 1.6) * 0.012 * (1 - away);
    game.position.copy(waiting.p).lerp(p, away); game.position.y += hover;
    game.quaternion.copy(q1.setFromAxisAngle(v1.set(0, 1, 0), Math.sin(clock * 0.8) * 0.22 * (1 - away))).slerp(q, away);
    game.scale.setScalar(Math.max(0.0001, (waiting.s + (s.x - waiting.s) * away) * shown));
    game.visible = shown > 0.01;
    medium.rotation.z = spin;
    if (t >= T_SEATED) say("seated");
    if (moving.some((m) => m.glows.length && N("parts", m.p.property, m.p.rest) > (m.p.rest + m.p.open) / 2) || t >= T_END - 0.4) { if (t > T_SEATED) say("power"); }
    if (t >= T_DARK) say("leaving");
    if (t >= T_END) say("done");
  };
  me.snap = (when) => { me.armed = true; t = when; me.tick(0, 0); renderer.render(scene, camera); return canvas.toDataURL("image/png"); };
  me.length = T_END; me.moments = { choice: T_CHOICE, go: T_GO, seated: T_SEATED, dark: T_DARK };
  if (on.ready) on.ready();
  go();
}

/**
 * Loads the models of the library's consoles ahead, one after another once the page has settled, so the console of a
 * folder turns the moment it is selected instead of after its model has been read. Waits while a game is loading.
 */
function ahead() {
  let ids = [];
  try { ids = window.mirmire.systems.all().map((s) => s.id); } catch (e) {}
  const names = [...new Set(ids.map((id) => MODELS[id]).filter(Boolean))];
  const next = () => {
    if (!names.length) return;
    if (act || document.hidden) { setTimeout(next, 1000); return; }
    setup();
    // One at a time, in the page's idle moments, so getting a console ready never lands in the middle of a movement.
    const when = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1500 }) : (f) => setTimeout(f, 300);
    load(names.shift()).catch(() => {}).then(() => when(next));
  };
  setTimeout(next, 2800);        // after the opening has played
}
ahead();

document.addEventListener("visibilitychange", () => { if (!document.hidden) go(); });
window.addEventListener("resize", () => { if (host) { fit(); go(); } });
// ---------------------------------------------------------------- a game's disc or cartridge, while it loads

/**
 * What the second screen shows while a game starts, inside [el]: the game's own disc turning, or its cartridge going
 * down into a slot, again and again, with picture [art] on it. Console [id] says which: its real disc or cartridge
 * where Porcelain has the model, a plain one otherwise. stop() takes it away.
 */
export function loading(el, id, art, opts) {
  if (!el) return null;
  const name = id && MODELS[id];
  ++wanted;
  if (act) act.end();
  setup();
  shown = ""; holder.visible = false;
  const rig = new THREE.Group(), tilt = new THREE.Group(), turn = new THREE.Group();
  rig.add(tilt); tilt.add(turn); scene.add(rig);
  const slotAt = -0.5, plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -slotAt);
  let over = false, round = true, there = false, t = 0;   // round: true a disc, false a cartridge, "case" a disc in its case, "card" a picture
  const me = {
    end() {
      over = true;
      if (act === me) act = null;
      scene.remove(rig);
      holder.visible = true;
      if (host === el) host = null;
      if (canvas.parentNode === el) canvas.remove();
    },
    stop() { me.end(); },
    tick(dt) {
      if (!there) return;
      t += dt;
      if (round === "case") {            // a disc in its case, as a UMD is: it turns right round, slowly, and floats
        tilt.rotation.set(-0.12, t * 1.5, 0);
        tilt.position.y = Math.sin(t * 2.1) * 0.04;
        return;
      }
      if (round === "card") {            // the game's picture alone: it faces you, swaying, and floats
        tilt.rotation.set(-0.06 + Math.sin(t * 0.8) * 0.04, Math.sin(t * 1.1) * (opts && opts.still ? 0 : 0.5), 0);
        tilt.position.y = Math.sin(t * 2.1) * 0.04;
        return;
      }
      if (round) {                       // a disc: leaning back, turning fast, with a slow sway so its light moves
        turn.rotation.z -= dt * (opts && opts.still ? 0 : 7.5);
        tilt.rotation.set(-0.5 + Math.sin(t * 0.9) * 0.05, Math.sin(t * 0.6) * 0.22, 0);
        return;
      }
      // A cartridge: held over its slot, pushed down into it, a small bounce as it seats, and out again.
      const c = opts && opts.still ? 0.62 : (t % 2.6) / 2.6;
      const down = c < 0.18 ? 0 : c < 0.42 ? inCubic((c - 0.18) / 0.24) : c < 0.8 ? 1 - Math.sin(Math.min(1, (c - 0.42) / 0.12) * Math.PI) * 0.06 : 1 - outCubic((c - 0.8) / 0.2);
      tilt.position.y = 0.3 - down * 0.55;
      tilt.rotation.set(-0.08, Math.sin(t * 0.8) * 0.16 * (1 - down), 0);
    },
  };
  act = me;
  /** [thing] in the middle of the picture, its largest side [to] across; the thin way is taken to face you. */
  const place = (thing, isRound, to) => {
    if (over) return;
    const box = new THREE.Box3().setFromObject(thing), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const inner = new THREE.Group();
    thing.position.sub(mid); inner.add(thing);
    if (size.y < size.x * 0.5 && size.y < size.z * 0.5) inner.rotation.x = Math.PI / 2;      // lying flat: stood up
    if (isRound === false && size.y > size.x * 1.1) to *= 0.84;      // a tall cartridge: all of it in the picture as it comes down
    inner.scale.setScalar(to / Math.max(size.x, size.y, size.z));
    turn.add(inner);
    round = isRound; there = true;
    if (round === false) {
      // The slot it goes into: a dark bar, and nothing of the cartridge is drawn below its top.
      renderer.localClippingEnabled = true;
      inner.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.clippingPlanes = [plane]; } });
      // A console's top, in the page's own pale plastic, with the dark mouth of the slot and a raised rim round it.
      const w = new THREE.Box3().setFromObject(inner).getSize(new THREE.Vector3());
      const plastic = new THREE.MeshStandardMaterial({ color: 0xe6eaee, roughness: 0.42, metalness: 0.02 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(Math.max(1.9, w.x + 0.7), 0.22, Math.max(0.8, w.z + 0.6)), plastic);
      deck.position.y = slotAt - 0.11; rig.add(deck);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(w.x + 0.2, 0.03, w.z + 0.2), new THREE.MeshStandardMaterial({ color: 0xcfd5db, roughness: 0.5 }));
      rim.position.y = slotAt + 0.012; rig.add(rim);
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(w.x + 0.06, 0.004, w.z + 0.06), new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.95 }));
      mouth.position.y = slotAt + 0.03; rig.add(mouth);
      plane.constant = -(slotAt + 0.03);
    }
    if (opts && opts.done) opts.done();
  };
  parts.then((known) => {
    if (over) return;
    const c = known && name && known.consoles[name]; let about = c && known.media[c.medium];
    const seat = (name && SEATS[name]) || ["top-disc"], plainDisc = seat[0].indexOf("disc") > 0 || seat[0] === "none";
    if (about && about.picture) place(card(about.plain[0], about.plain[1], about.plain[2], art), "card", 1.45);      // nothing goes into this console
    else if (about && about.plain) place(about.look ? gameCard(about.look, about.plain[0], about.plain[1], about.plain[2], art, []) : cartridge(about.plain[0], about.plain[1], about.plain[2], art, []), false, 1.15);
    else if (about) loader.loadAsync("models/media/" + c.medium + ".glb").then((g) => prepare(g.scene).then(() => g)).then((gltf) => {
      if (over) return;
      const size = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
      const isRound = about.media !== "cartridge" && !/umd/.test(c.medium) && Math.abs(size.x - size.y) < size.x * 0.1;
      const label = gltf.scene.getObjectByName("Label");
      if (label && label.isMesh) {
        const tex = printed(art, 512, isRound ? 512 : Math.max(64, Math.round(512 * size.y / size.x)), false);
        tex.flipY = false;
        label.material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0 });
      }
      place(gltf.scene, isRound ? true : about.media === "cartridge" ? false : "case", isRound ? 1.5 : about.media === "cartridge" ? 1.15 : 1.3);
    }).catch(() => place(disc(0.5, art, []), true, 1.5));
    else if (plainDisc) { const d = disc(0.5, art, []); d.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(d); place(g, true, 1.5); }
    else place(cartridge(0.8, 0.9, 0.14, art, []), false, 1.15);
  });
  host = el; el.appendChild(canvas); fit(); go();
  return me;
}

window.Console3D = { show, stage, loading, MODELS, SEATS };
window.dispatchEvent(new Event("console3d"));
