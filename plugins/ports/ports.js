"use strict";
/* Shared by the widget and its full-screen page: Mirmire's ports catalog, kept small and kept for offline, and which
   of its ports play games in your library. */

const PORTS = (function () {
  const URL = "https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-plugins/dist/ports.json";
  const FRESH = 12 * 60 * 60 * 1000;   // ask again after twelve hours; the catalog changes about once a week
  const KEPT = 2;                         // what a kept copy holds; an older one (without covers) is fetched again
  const COVERS = "https://moopuu.github.io/droid-recomp/covers/";   // most covers are here, so kept without it

  function cached() { try { return JSON.parse(mirmire.storage.get("catalog") || "null"); } catch (e) { return null; } }

  /** What the plugin keeps of one port: the whole catalog is more than a plugin may store. */
  function trim(p) {
    const c = p.cover || "";
    return { p: p.package, t: p.title, s: p.system || "", r: p.repo || "", u: p.updated || "", f: p.fps || 0,
             c: c.startsWith(COVERS) ? c.slice(COVERS.length) : c };
  }

  /** The address of a port's box art, or "" when it has none. */
  function cover(p) { return !p.c ? "" : p.c.startsWith("https://") ? p.c : COVERS + p.c; }

  /** The catalog, from the web when the kept copy is old (or [force]), else the kept copy. Null when there's neither. */
  async function load(force) {
    const kept = cached();
    if (!force && kept && kept.v === KEPT && Date.now() - kept.at < FRESH) return kept;
    try {
      const r = await fetch(URL, { cache: "no-store" });
      if (!r.ok) return kept;
      const d = await r.json();
      const next = { v: KEPT, at: Date.now(), list: (d.ports || []).filter((p) => p.package && p.title).map(trim) };
      if (!next.list.length) return kept;
      mirmire.storage.set("catalog", JSON.stringify(next));
      return next;
    } catch (e) {
      return kept;
    }
  }

  /** A name reduced to what identifies the game: Mirmire's own rule, so "Legend of Zelda, The - Majora's Mask (USA).z64"
      and "The Legend of Zelda: Majora's Mask" are the same game. */
  function key(name) {
    let t = String(name || "").replace(/\.(?=[A-Za-z0-9]*[A-Za-z])[A-Za-z0-9]{1,4}$/, "").toLowerCase()
      .replace(/é/g, "e").replace(/&/g, "and").replace(/\s*[(\[][^)\]]*[)\]]/g, "").trim();
    t = t.replace(/^the\s+/, "").replace(/,\s*the\b/g, "").replace(/\bversion\b/g, "");
    return t.replace(/[^a-z0-9]/g, "");
  }

  function games() { try { return (mirmire.games && mirmire.games.all()) || []; } catch (e) { return []; } }

  /**
   * The ports that play games in your library: [{ port, game, installed }], newest port first. [installed]: the port
   * is in your Ports console, so its game's page has Play native.
   */
  function forYou(list) {
    const all = games(), byKey = {}, inPorts = {};
    all.forEach((g) => {
      if (g.system === "ports") inPorts[key(g.title)] = true;
      else byKey[g.system + "|" + key(g.title)] = byKey[g.system + "|" + key(g.title)] || g;
    });
    const seen = {};
    return (list || []).filter((p) => p.s).map((p) => ({ port: p, game: byKey[p.s + "|" + key(p.t)], installed: !!inPorts[key(p.t)] }))
      .filter((m) => m.game && !seen[m.game.id] && (seen[m.game.id] = true))
      .sort((a, b) => (b.port.u || "").localeCompare(a.port.u || ""));
  }

  /** The [n] ports changed most recently. */
  function newest(list, n) {
    return (list || []).slice().sort((a, b) => (b.u || "").localeCompare(a.u || "")).slice(0, n);
  }

  let names = null;
  /** A console's name, as Mirmire shows it; "PC and more" for a port of a game from no console Mirmire has. */
  function consoleName(id) {
    if (!id) return "PC and more";
    if (!names) {
      names = {};
      try { (mirmire.systems.all() || []).forEach((s) => { names[s.id] = s.name; }); } catch (e) {}
    }
    return names[id] || CONSOLES[id] || id.toUpperCase();
  }
  // For consoles with no games in the library, which mirmire.systems doesn't list.
  const CONSOLES = { n64: "Nintendo 64", snes: "Super Nintendo", nes: "NES", gb: "Game Boy", gbc: "Game Boy Color", gba: "Game Boy Advance",
    nds: "Nintendo DS", n3ds: "Nintendo 3DS", gc: "GameCube", wii: "Wii", wiiu: "Wii U", switch: "Switch", psx: "PlayStation",
    ps2: "PlayStation 2", ps3: "PlayStation 3", psp: "PSP", psvita: "PS Vita", xbox: "Xbox", xbox360: "Xbox 360",
    megadrive: "Mega Drive", saturn: "Saturn", dreamcast: "Dreamcast" };

  function daysSince(date) {
    const then = new Date(date + "T00:00:00"), now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.round((now - then) / 86400000);
  }

  /** "today", "yesterday", "5 days ago", then the date itself. */
  function age(date) {
    if (!date) return "";
    const d = daysSince(date);
    if (isNaN(d)) return "";
    if (d <= 0) return "today";
    if (d === 1) return "yesterday";
    if (d < 30) return d + " days ago";
    return new Date(date + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  /** One line about a port: its console, its frame rate when it's above 60, and when it changed. */
  function detail(p) {
    return [consoleName(p.s), p.f > 60 ? p.f + " fps" : "", p.u ? "updated " + age(p.u) : ""].filter(Boolean).join(" · ");
  }

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  return { URL, cached, load, cover, key, forYou, newest, consoleName, age, detail, esc };
})();

/** An <img> whose picture didn't load: the console's icon next, then the plugin's own. */
function ports_fallback(img) {
  const alt = img.dataset.alt;
  img.dataset.alt = "";
  if (alt) { img.src = alt; return; }
  img.onerror = null;
  img.src = "icon.png";
}
