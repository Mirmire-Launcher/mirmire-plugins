#!/usr/bin/env node
/**
 * Porcelain's moving parts for the nine consoles Mirmire Cartouche has none for.
 *
 * Cartouche ships these models as their authors made them, in one piece each. This cuts out of each model the pieces
 * that move on the real console (a lid, a button, a switch, a screen that lights), by the separate shells the model is
 * built from, puts the model in Cartouche's own place and size (its scene's transform), adds the little a model lacks
 * (a disc well under a lid, a slot's dark mouth), and writes it to .raw/; then tools/consoles.py packs it like the
 * others. It also writes each console's entry of plugin/porcelain/models/parts.json: how each part moves, where the
 * game sits, and the loading steps, written for Porcelain in the form of Cartouche's launch.json.
 *
 *   node tools/others.mjs look saturn      every shell of the model as a node of its own, to .raw/saturn.glb:
 *                                          see them at http://localhost:8799/__parts?m=saturn (tools/preview.py)
 *   node tools/others.mjs [console …]      the models with their parts, to .raw/<console>.parts.glb, and parts.json
 *
 * Needs: npm install --no-save --prefix tools @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { prune } from "@gltf-transform/functions";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SPECS } from "./others.spec.mjs";

const HERE = join(dirname(fileURLToPath(import.meta.url)), "..");
const CARTOUCHE = join(HERE, "..", "..", "mirmire-cartouche", "app", "carousel", "consoles");
const RAW = join(HERE, ".raw"), PARTS = join(HERE, "plugin", "porcelain", "models", "parts.json");
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

// ---------------------------------------------------------------- small maths (matrices column-major, as glTF)
const mmul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const point = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
const turn = (m, v) => { const o = [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]], l = Math.hypot(...o) || 1; return o.map((x) => x / l); };
const det3 = (m) => m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2]);
const quat = (axis, deg) => { const l = Math.hypot(...axis), s = Math.sin(deg * Math.PI / 360) / l; return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(deg * Math.PI / 360)]; };
const qturn = (q, v) => { const [x, y, z, w] = q, ux = y * v[2] - z * v[1], uy = z * v[0] - x * v[2], uz = x * v[1] - y * v[0]; return [v[0] + 2 * (w * ux + y * uz - z * uy), v[1] + 2 * (w * uy + z * ux - x * uz), v[2] + 2 * (w * uz + x * uy - y * ux)]; };

/** Where Cartouche's scene puts the model: the transform of its Model node, as a matrix. */
function placed(name) {
  const m = /\[node name="Model"[^\n]*\n(?:[^\[\n]*\n)*?transform = Transform3D\(([^)]*)\)/.exec(readFileSync(join(CARTOUCHE, name, name + ".tscn"), "utf8"));
  if (!m) return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const v = m[1].split(",").map(Number);      // the basis row by row, then the origin
  return [v[0], v[3], v[6], 0, v[1], v[4], v[7], 0, v[2], v[5], v[8], 0, v[9], v[10], v[11], 1];
}

/** The shells of a primitive: lists of triangles joined by shared corners (welded by place, to [tol]). */
function shells(prim, tol) {
  const pos = prim.getAttribute("POSITION"), idx = prim.getIndices(), n = pos.getCount(), tri = (idx ? idx.getCount() : n) / 3;
  const P = pos.getArray(), es = pos.getElementSize(), key = new Map(), weld = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = Math.round(P[i * es] / tol) + "," + Math.round(P[i * es + 1] / tol) + "," + Math.round(P[i * es + 2] / tol);
    let w = key.get(k); if (w === undefined) { w = key.size; key.set(k, w); } weld[i] = w;
  }
  const parent = new Int32Array(key.size).map((_, i) => i);
  const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
  const I = idx ? idx.getArray() : null, at = (t, c) => (I ? I[t * 3 + c] : t * 3 + c);
  for (let t = 0; t < tri; t++) { const a = find(weld[at(t, 0)]); parent[find(weld[at(t, 1)])] = a; parent[find(weld[at(t, 2)])] = a; }
  const groups = new Map();
  for (let t = 0; t < tri; t++) { const r = find(weld[at(t, 0)]); let g = groups.get(r); if (!g) groups.set(r, g = []); g.push(t); }
  return { list: [...groups.values()], at };
}

/** A new primitive of triangles [tris] of [prim] alone, moved by matrix [W] into the model's own space. */
function cut(doc, prim, tris, at, W) {
  const out = doc.createPrimitive().setMaterial(prim.getMaterial()), buffer = doc.getRoot().listBuffers()[0];
  const map = new Map(), order = [], flip = det3(W) < 0, idx = new Uint32Array(tris.length * 3);
  tris.forEach((t, k) => { for (let c = 0; c < 3; c++) { const v = at(t, flip ? 2 - c : c); let n = map.get(v); if (n === undefined) { n = order.length; map.set(v, n); order.push(v); } idx[k * 3 + c] = n; } });
  for (const sem of prim.listSemantics()) {
    const a = prim.getAttribute(sem), es = a.getElementSize(), el = [];
    const moved = sem === "POSITION" || sem === "NORMAL" || sem === "TANGENT";
    const dst = moved ? new Float32Array(order.length * es) : new (a.getArray().constructor)(order.length * es), src = a.getArray();
    order.forEach((v, n) => {
      if (!moved) { for (let e = 0; e < es; e++) dst[n * es + e] = src[v * es + e]; return; }
      a.getElement(v, el);
      const o = sem === "POSITION" ? point(W, el) : turn(W, el);
      dst[n * es] = o[0]; dst[n * es + 1] = o[1]; dst[n * es + 2] = o[2]; if (es === 4) dst[n * es + 3] = el[3] * (flip ? -1 : 1);
    });
    out.setAttribute(sem, doc.createAccessor().setType(a.getType()).setNormalized(moved ? false : a.getNormalized()).setArray(dst).setBuffer(buffer));
  }
  return out.setIndices(doc.createAccessor().setType("SCALAR").setArray(order.length > 65535 ? idx : new Uint16Array(idx)).setBuffer(buffer));
}

/** A plain shape Porcelain adds: a cylinder (along y, [sides] round) or a box, of one colour. */
function shape(doc, s) {
  const P = [], N = [], I = [], push = (p, n) => { P.push(...p); N.push(...n); return P.length / 3 - 1; };
  if (s.shape === "cylinder") {
    const n = s.sides || 48, [cx, cy, cz] = s.at, h = s.h / 2, r0 = s.r, r1 = s.hole || 0;
    for (const side of [1, -1]) {      // the two faces, each a ring if it has a hole
      const base = P.length / 3;
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), z = Math.sin(a); push([cx + c * r0, cy + side * h, cz + z * r0], [0, side, 0]); push([cx + c * r1, cy + side * h, cz + z * r1], [0, side, 0]); }
      for (let i = 0; i < n; i++) { const a = base + i * 2; if (side > 0) I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); else I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const base = P.length / 3;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), z = Math.sin(a); push([cx + c * r0, cy + h, cz + z * r0], [c, 0, z]); push([cx + c * r0, cy - h, cz + z * r0], [c, 0, z]); }
    for (let i = 0; i < n; i++) { const a = base + i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  } else {
    const [cx, cy, cz] = s.at, [w, h, d] = s.size.map((v) => v / 2);
    for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
      const e = [w, h, d], c = (a, b) => [cx + (n[0] + a * u[0] + b * v[0]) * e[0], cy + (n[1] + a * u[1] + b * v[1]) * e[1], cz + (n[2] + a * u[2] + b * v[2]) * e[2]];
      const a = push(c(-1, -1), n); push(c(1, -1), n); push(c(1, 1), n); push(c(-1, 1), n);
      I.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
  }
  if (s.turn) { const q = quat(s.turn[0], s.turn[1]); for (let i = 0; i < P.length; i += 3) { const p = qturn(q, [P[i] - s.at[0], P[i + 1] - s.at[1], P[i + 2] - s.at[2]]), nn = qturn(q, [N[i], N[i + 1], N[i + 2]]); P[i] = p[0] + s.at[0]; P[i + 1] = p[1] + s.at[1]; P[i + 2] = p[2] + s.at[2]; N[i] = nn[0]; N[i + 1] = nn[1]; N[i + 2] = nn[2]; } }
  const buffer = doc.getRoot().listBuffers()[0];
  const mat = doc.createMaterial(s.name || "added").setBaseColorFactor([...s.color, 1]).setRoughnessFactor(s.rough ?? 0.6).setMetallicFactor(s.metal ?? 0);
  return doc.createPrimitive().setMaterial(mat)
    .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(new Float32Array(P)).setBuffer(buffer))
    .setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(new Float32Array(N)).setBuffer(buffer))
    .setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint16Array(I)).setBuffer(buffer));
}

/** The model of [name], every shell a piece: [{ key, material, tris, prim, at, W }], keys m<mesh> or m<mesh>c<shell>. */
async function pieces(name, spec) {
  const doc = await io.read(join(CARTOUCHE, name, name + ".glb")), T = placed(name), out = [];
  let m = 0;
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const W = mmul(T, node.getWorldMatrix()), prims = mesh.listPrimitives();
    prims.forEach((prim, pi) => {
      const key = "m" + m + (prims.length > 1 ? "p" + pi : ""), material = prim.getMaterial() ? prim.getMaterial().getName() : "";
      const { list, at } = shells(prim, spec.tol || 1e-5);
      const pos = prim.getAttribute("POSITION"), el = [];
      list.forEach((tris, ci) => {
        const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
        for (const t of tris) for (let c = 0; c < 3; c++) { const v = point(W, pos.getElement(at(t, c), el)); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); } }
        // Which way an open, flat piece faces (a screen); nothing for a closed shell.
        const n = [0, 0, 0]; let area = 0;
        for (const t of tris) {
          const a = point(W, pos.getElement(at(t, 0), el)), b = point(W, pos.getElement(at(t, 1), el)), c = point(W, pos.getElement(at(t, 2), el));
          const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          for (let k = 0; k < 3; k++) n[k] += x[k] * (det3(W) < 0 ? -1 : 1); area += Math.hypot(...x);
        }
        const flat = Math.hypot(...n) / (area || 1);
        out.push({ key: list.length > 1 ? key + "c" + ci : key, mesh: key, material, tris, prim, at, W, alone: list.length === 1, lo, hi, c: lo.map((v, k) => (v + hi[k]) / 2), faces: flat > 0.9 ? n.map((v) => v / Math.hypot(...n)) : null });
      });
    });
    m++;
  }
  // A model its author left turned or small is set straight: the spec's fix() gives the matrix, from the pieces.
  if (spec.fix) {
    const F = spec.fix(Object.fromEntries(out.map((p) => [p.key, p])));
    for (const p of out) {
      p.W = mmul(F, p.W);
      const pos = p.prim.getAttribute("POSITION"), el = [];
      p.lo = [1e9, 1e9, 1e9]; p.hi = [-1e9, -1e9, -1e9];
      for (const t of p.tris) for (let c = 0; c < 3; c++) { const v = point(p.W, pos.getElement(p.at(t, c), el)); for (let k = 0; k < 3; k++) { p.lo[k] = Math.min(p.lo[k], v[k]); p.hi[k] = Math.max(p.hi[k], v[k]); } }
      p.c = p.lo.map((v, k) => (v + p.hi[k]) / 2); if (p.faces) p.faces = turn(F, p.faces);
    }
  }
  return { doc, list: out };
}

function fresh(doc, name) {
  const scene = doc.getRoot().listScenes()[0];
  for (const n of doc.getRoot().listNodes()) n.dispose();
  const root = doc.createNode(name); scene.addChild(root);
  return root;
}

/** look: every shell of at least [min] triangles a node of its own, the small ones of a mesh together. */
async function look(name, min) {
  const spec = SPECS[name] || {}, { doc, list } = await pieces(name, spec), prims = [];
  const rest = new Map();
  for (const p of list) {
    if (spec.drop && spec.drop.test(p.material)) continue;
    if (p.alone || p.tris.length >= min) prims.push([p.key, cut(doc, p.prim, p.tris, p.at, p.W)]);
    else { let r = rest.get(p.mesh); if (!r) rest.set(p.mesh, r = { p, tris: [] }); r.tris.push(...p.tris); }
  }
  for (const [mesh, r] of rest) prims.push([mesh + "rest", cut(doc, r.p.prim, r.tris, r.p.at, r.p.W)]);
  const f = (a) => a.map((v) => v.toFixed(3).padStart(7)).join(" ");
  if (process.env.LIST) for (const p of list) if ((p.alone || p.tris.length >= +process.env.LIST) && !(spec.drop && spec.drop.test(p.material))) console.log(p.key.padEnd(9), String(p.tris.length).padStart(6), p.material.slice(0, 12).padEnd(12), "at", f(p.c), " size", f(p.hi.map((v, k) => v - p.lo[k])), p.faces ? " faces " + f(p.faces) : "");
  if (process.env.PROBE) {      // PROBE=key,x0,x1,y0,y1: where the piece's corners inside that box are
    const [key, x0, x1, y0, y1] = process.env.PROBE.split(","), p = list.find((q) => q.key === key), pos = p.prim.getAttribute("POSITION"), el = [];
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], sum = [0, 0, 0]; let n = 0;
    for (const t of p.tris) for (let c = 0; c < 3; c++) { const v = point(p.W, pos.getElement(p.at(t, c), el)); if (v[0] < +x0 || v[0] > +x1 || v[1] < +y0 || v[1] > +y1) continue; n++; for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[k]); hi[k] = Math.max(hi[k], v[k]); sum[k] += v[k]; } }
    console.log("probe", key, n, "lo", f(lo), "hi", f(hi), "mean", f(sum.map((v) => v / n)));
  }
  const root = fresh(doc, name);
  for (const [key, prim] of prims) root.addChild(doc.createNode(key).setMesh(doc.createMesh().addPrimitive(prim)));
  await doc.transform(prune());
  await io.write(join(RAW, name + ".glb"), doc);
  console.log(name, prims.length, "pieces");
}

const REST = { position: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1], visible: true };

/** build: the model with its parts as nodes, and its entry of parts.json. */
async function build(name) {
  const spec = SPECS[name], { doc, list } = await pieces(name, spec);
  const owner = new Map();        // piece key → the node it goes to
  for (const [node, keys] of Object.entries(spec.nodes || {})) for (const k of keys) owner.set(k, node);
  const byNode = new Map(), body = new Map(), used = new Set();
  for (const p of list) {
    if (spec.drop && spec.drop.test(p.material)) continue;
    const node = owner.get(p.key) || owner.get(p.mesh) || (spec.where && spec.where(p));
    if (owner.has(p.key)) used.add(p.key); if (owner.has(p.mesh)) used.add(p.mesh);
    if (node === "-") continue;                                       // left out of the model
    const into = node ? byNode : body, k = (node || "Body") + "|" + p.mesh;
    let g = into.get(k); if (!g) into.set(k, g = { node: node || "Body", p, tris: [] });
    g.tris.push(...p.tris);
  }
  for (const k of owner.keys()) if (!used.has(k)) throw new Error(`${name}: no piece ${k}`);
  const made = [...body.values(), ...byNode.values()].map((g) => [g.node, cut(doc, g.p.prim, g.tris, g.p.at, g.p.W)]);
  for (const s of spec.add || []) made.push([s.node, shape(doc, s)]);
  const root = fresh(doc, name), nodes = new Map();
  for (const [node, prim] of made) {
    let n = nodes.get(node); if (!n) { n = doc.createNode(node).setMesh(doc.createMesh()); nodes.set(node, n); root.addChild(n); }
    n.getMesh().addPrimitive(prim);
  }
  await doc.transform(prune());
  await io.write(join(RAW, name + ".parts.glb"), doc);
  if (spec.cart) await cart(name, spec);

  const seat = { position: spec.seat.at, rotation: spec.seat.turn || [0, 0, 0, 1], scale: [1, 1, 1] };
  const parts = (spec.parts || []).map((p) => {
    const part = { materials: [], nodes: [], open: p.open, property: p.property, rest: 0, role: p.role || "POSE", seat, unit: p.property.split("_").pop() };
    for (const mv of p.moves || []) {
      if (!nodes.has(mv.node)) throw new Error(`${name}: no node ${mv.node}`);
      let moved;
      if (mv.hinge) { const q = quat(mv.axis, mv.degrees ?? p.open), r = qturn(q, mv.hinge); moved = { ...REST, position: [mv.hinge[0] - r[0], mv.hinge[1] - r[1], mv.hinge[2] - r[2]], rotation: q }; }
      else moved = { ...REST, position: mv.slide };
      part.nodes.push({ node: mv.node, at_rest: REST, moved });
    }
    for (const g of p.glows || []) {
      if (!nodes.has(g.node) || nodes.get(g.node).getMesh().listPrimitives().length !== 1) throw new Error(`${name}: ${g.node} must be one piece of one material to glow`);
      part.materials.push({ node: g.node, parameter: "emission_energy", surface: 0, at_rest: 0, moved: p.open, ...(g.color ? { color: g.color } : {}), ...(g.own ? { own: true } : {}), ...(g.dim != null ? { dim: g.dim } : {}), ...(g.level != null ? { level: g.level } : {}), ...(g.sheen ? { sheen: true } : {}) });
    }
    return part;
  });
  const all = JSON.parse(readFileSync(PARTS, "utf8"));
  all.consoles[name] = { medium: spec.medium, presented: [0, 0, 0, 1], seat, approach: spec.seat.way, parts, choice: spec.choice, steps: spec.steps, ours: true };
  if (spec.media) all.media[spec.medium] = spec.media;
  writeFileSync(PARTS, JSON.stringify(all) + "\n");
  console.log(name, [...nodes.keys()].join(" "));
}

/**
 * A cartridge the model itself holds, as the game's medium: about its own middle and turned round, so its label (on
 * its back in the console) faces you as Cartouche's media do; the label's picture area is 0 to 1 across and down.
 */
async function cart(name, spec) {
  const { doc, list } = await pieces(name, spec), by = Object.fromEntries(list.map((p) => [p.key, p])), c = by[spec.cart.centre].c;
  // Turned about its own middle so its label faces you: right round, or by cart.turn degrees where it stands askew.
  const a = (spec.cart.turn ?? 180) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
  const round = [co, 0, -si, 0, 0, 1, 0, 0, si, 0, co, 0, -(co * c[0] + si * c[2]), -c[1], si * c[0] - co * c[2], 1], move = (p) => mmul(round, p.W);
  const made = spec.cart.body.map((k) => ["Body", cut(doc, by[k].prim, by[k].tris, by[k].at, move(by[k]))]);
  const l = by[spec.cart.label], label = cut(doc, l.prim, l.tris, l.at, move(l));
  const pos = label.getAttribute("POSITION"), uv = new Float32Array(pos.getCount() * 2), el = [];
  for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, el); uv[i * 2] = (el[0] + l.hi[0] - c[0]) / (l.hi[0] - l.lo[0]); uv[i * 2 + 1] = (l.hi[1] - c[1] - el[1]) / (l.hi[1] - l.lo[1]); }
  label.setAttribute("TEXCOORD_0", doc.createAccessor().setType("VEC2").setArray(uv).setBuffer(doc.getRoot().listBuffers()[0]));
  label.setMaterial(doc.createMaterial("label").setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.45));
  if (spec.cart.area) {
    // The sticker it came with is a thin strip: the label is a sheet in the same plane instead, over this much of the
    // cartridge's face ([left, top, right, bottom] as parts of its width and height), so a cover can be read on it.
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let z = 0, zd = 0;
    for (const [, prim] of made) { const a = prim.getAttribute("POSITION"); for (let i = 0; i < a.getCount(); i++) { a.getElement(i, el); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], el[k]); hi[k] = Math.max(hi[k], el[k]); } } }
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, el); z += el[2] / pos.getCount(); }
    const side = z > (lo[2] + hi[2]) / 2 ? 1 : -1, [fx0, fy0, fx1, fy1] = spec.cart.area, w = hi[0] - lo[0], h = hi[1] - lo[1];
    const x0 = lo[0] + fx0 * w, x1 = lo[0] + fx1 * w, y1 = hi[1] - fy0 * h, y0 = hi[1] - fy1 * h; zd = z + side * 0.0012;
    const buffer = doc.getRoot().listBuffers()[0], acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
    const sheet = doc.createPrimitive().setMaterial(label.getMaterial())
      .setAttribute("POSITION", acc("VEC3", new Float32Array([x0, y0, zd, x1, y0, zd, x1, y1, zd, x0, y1, zd])))
      .setAttribute("NORMAL", acc("VEC3", new Float32Array([0, 0, side, 0, 0, side, 0, 0, side, 0, 0, side])))
      .setAttribute("TEXCOORD_0", acc("VEC2", new Float32Array(side > 0 ? [0, 1, 1, 1, 1, 0, 0, 0] : [1, 1, 0, 1, 0, 0, 1, 0])))
      .setIndices(acc("SCALAR", new Uint16Array(side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2])));
    made.push(["Label", sheet]);
    console.log(spec.cart.file, "face", w.toFixed(3), "x", h.toFixed(3), "label side", side, "at z", zd.toFixed(4), "of", lo[2].toFixed(3), hi[2].toFixed(3));
  } else made.push(["Label", label]);
  const root = fresh(doc, spec.cart.file), nodes = new Map();
  for (const [node, prim] of made) { let n = nodes.get(node); if (!n) { n = doc.createNode(node).setMesh(doc.createMesh()); nodes.set(node, n); root.addChild(n); } n.getMesh().addPrimitive(prim); }
  await doc.transform(prune({ keepAttributes: true }));      // (the label has no picture yet: its coordinates are still wanted)
  await io.write(join(RAW, spec.cart.file + ".glb"), doc);
}

mkdirSync(RAW, { recursive: true });
const args = process.argv.slice(2);
if (args[0] === "look") await look(args[1], +(args[2] || 60));
else for (const name of args.length ? args : Object.keys(SPECS)) if (SPECS[name].steps) await build(name);
