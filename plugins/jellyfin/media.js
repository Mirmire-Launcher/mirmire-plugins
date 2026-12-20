// What the Jellyfin and Plex plugins share: storage, requests, pictures, words and icons. Each plugin's own file
// (jellyfin.js, plex.js) sets SERVER: how to sign in to that server and read what it's playing and what's new.
// The same file is in both plugins' folders; change one, copy it to the other.
"use strict";
const MEDIA = (() => {
  function read(key, fallback) {
    try { const v = mirmire.storage.get(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  /** { server, token, user, name, version }: the address without a trailing slash, and what signing in gave. */
  function settings() { return read("settings", { server: "", token: "", user: "", name: "", version: "" }); }
  function saveSettings(s) { write("settings", s); }

  function normalize(address, port) {
    let a = String(address || "").trim().replace(/\/+$/, "").replace(/\/web(\/index\.html)?(#.*)?$/, "");
    if (!a) return "";
    if (!/^https?:\/\//i.test(a)) a = "http://" + a;
    // A port that was typed is kept, 80 included (which the URL itself reads back as none).
    const typed = /^https?:\/\/(\[[^\]]+\]|[^\/:]+):\d+/i.test(a);
    try {
      const u = new URL(a);
      if (!typed && !u.port && port && u.protocol === "http:" && !/\.(com|net|org|tv|app|io|dev)$/i.test(u.hostname)) u.port = port;
      return u.origin + u.pathname.replace(/\/+$/, "");
    } catch (e) { return ""; }
  }

  /** A JSON request to the server, signed in the server's own way. Rejects with an Error whose .status is the HTTP status. */
  async function api(path, o) {
    o = o || {};
    const s = o.settings || settings();
    const headers = Object.assign({ Accept: "application/json" }, SERVER.headers(s, o.token), o.headers || {});
    const r = await mirmire.http((o.server || s.server) + path, { method: o.method || "GET", headers, body: o.body, timeout: o.timeout || 12 });
    if (!r.ok) {
      const e = new Error(r.status === 401 || r.status === 403 ? "Sign in again" : r.status ? SERVER.name + " said " + r.status : r.error || "Can't reach " + SERVER.name);
      e.status = r.status;
      throw e;
    }
    return r.body ? r.json() : null;
  }

  /** Everything the widget shows, kept for offline: { at, name, version, streams, latest, counts }. */
  async function load() {
    const s = settings();
    if (!s.server) return null;
    const data = await SERVER.load(s);
    data.at = Date.now();
    write("cache", data);
    return data;
  }
  function cached() { return read("cache", null); }

  // ------------------------------------------------------------------ Pictures. The plugin's page is https and most
  // home servers are plain http, which a web view won't show in an <img>: they come through Mirmire as data instead.
  const pictures = new Map();
  function picture(img, path, width) {
    const fail = () => img.classList.add("none");
    const s = settings();
    if (!path) { fail(); return; }
    const url = SERVER.image(s, path, width || 240);
    if (pictures.has(url)) { img.src = pictures.get(url); return; }
    mirmire.http(url, { as: "dataUrl", headers: SERVER.headers(s), timeout: 15 }).then((r) => {
      if (!r.ok) return fail();
      pictures.set(url, r.body);
      img.src = r.body;
    }, fail);
  }

  // ------------------------------------------------------------------ Words.
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  function count(n) { return Number(n || 0).toLocaleString(); }
  function clock(ms) {
    const s = Math.max(0, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return h ? h + ":" + String(m).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0") : m + ":" + String(s % 60).padStart(2, "0");
  }
  /** "1:12:04 left" or "4 min left". */
  function left(stream) {
    if (!stream.duration) return "";
    const ms = stream.duration - stream.position;
    return ms > 60000 ? Math.round(ms / 60000) + " min left" : clock(ms) + " left";
  }
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    if (!(s >= 0)) return "";
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    if (s < 86400 * 30) return Math.round(s / 86400) + (Math.round(s / 86400) === 1 ? " day ago" : " days ago");
    return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }
  function host(server) { try { return new URL(server).host; } catch (e) { return server || ""; } }

  // ------------------------------------------------------------------ Icons: simple line drawings in the theme's colors.
  const ICON_PATHS = {
    movie: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
    episode: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M10 9l5 2-5 2z" fill="currentColor"/><path d="M8 21h8"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    stream: '<path d="M5 12a7 7 0 0 1 14 0"/><path d="M8.5 12a3.5 3.5 0 0 1 7 0"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><path d="M12 13.5V20"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>',
    transcode: '<path d="M4 7h13l-3-3M20 17H7l3 3"/>',
    direct: '<path d="M4 12h15M14 7l5 5-5 5"/>',
    book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z"/><path d="M20 4h-6a3 3 0 0 0-3 3"/><path d="M20 4v14h-7"/>',
  };
  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[name] || "") + "</svg>";
  }

  return { read, write, settings, saveSettings, normalize, api, load, cached, picture, esc, count, clock, left, ago, host, icon };
})();
