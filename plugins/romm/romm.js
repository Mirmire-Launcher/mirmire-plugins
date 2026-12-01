// RomM: what the widget, its options page and its library page share. Every request goes through mirmire.http(),
// made by Mirmire itself, so a server on your own network (http://192.168.…) works without any CORS setup in RomM.
"use strict";
const ROMM = (() => {
  // Read-only: the widget never changes anything on the server.
  const SCOPES = ["roms.read", "platforms.read", "assets.read", "me.read", "roms.user.read", "collections.read"];

  function read(key, fallback) {
    try { const v = mirmire.storage.get(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  /**
   * { server, token, user, version, library }: the server's address without a trailing slash and the token it gave this
   * device, or with [library] set, one of the RomM libraries Mirmire is connected to (Settings › Library): Mirmire signs
   * those requests in itself, so this plugin never has a token for them and needs no sign-in of its own.
   */
  function settings() {
    const s = read("settings", null);
    if (s && (s.server || s.manual)) return s;   // manual: the player chose to type a server instead
    // Nothing chosen yet: when Mirmire already has a RomM library, use it.
    const lib = libraries()[0];
    if (!lib) return s || { server: "", token: "", user: "", version: "", library: "" };
    const picked = useLibrary(lib);
    return picked;
  }
  function saveSettings(s) { write("settings", s); }

  /** The RomM libraries Mirmire is connected to: [{ id, name, url }]. Needs the "romm" permission and Mirmire with API 6. */
  function libraries() {
    try { return mirmire.servers ? mirmire.servers.list("romm") : []; } catch (e) { return []; }
  }
  function useLibrary(lib) {
    const s = { server: lib.url, token: "", user: "", version: "", library: lib.id, name: lib.name };
    saveSettings(s);
    return s;
  }

  /** "192.168.1.5:8080" → "http://192.168.1.5:8080": an address as people type it, made into one Mirmire can open. */
  function normalize(address) {
    let a = String(address || "").trim().replace(/\/+$/, "");
    if (!a) return "";
    if (!/^https?:\/\//i.test(a)) a = "http://" + a;
    try { const u = new URL(a); return u.origin + u.pathname.replace(/\/+$/, ""); } catch (e) { return ""; }
  }

  // One request at a time: RomM writes down when a token was last used, and two requests with the same token at once can
  // collide in its database ("Record has changed since last read in table 'client_tokens'"), which it answers with a 500.
  let queue = Promise.resolve();
  function inTurn(job) { const run = queue.then(job, job); queue = run.catch(() => {}); return run; }

  /** A request to the server. Resolves to the parsed JSON; rejects with an Error whose .status is the HTTP status (0: unreachable). */
  function api(path, o) { return inTurn(() => send(path, o)).catch((e) => e.status === 500 && !(o && o.method && o.method !== "GET") ? inTurn(() => send(path, o)) : Promise.reject(e)); }
  async function send(path, o) {
    const s = settings();
    o = o || {};
    const server = o.server || s.server;
    const headers = { Accept: "application/json" };
    const token = o.token !== undefined ? o.token : s.token;
    if (token) headers.Authorization = "Bearer " + token;
    // A library Mirmire is connected to: Mirmire signs it in. Otherwise the request goes out with this plugin's own token.
    const r = !o.server && s.library ? await mirmire.servers.request(s.library, path, { method: o.method || "GET", headers })
      : await mirmire.http(server + path, { method: o.method || "GET", headers, body: o.body, timeout: o.timeout || 12 });
    if (!r.ok) {
      const detail = (r.json() || {}).detail;
      const e = new Error(r.status ? (typeof detail === "string" ? detail : "HTTP " + r.status) : r.error || "Can't reach the server");
      e.status = r.status;
      throw e;
    }
    return r.json();
  }

  /** Is there a RomM at this address? Its version, or an Error. /api/heartbeat needs no sign-in. */
  async function probe(server) {
    const h = await api("/api/heartbeat", { server, token: "" });
    if (!h || !h.SYSTEM) throw new Error("That address answers, but it isn't a RomM server");
    return h.SYSTEM.VERSION || "";
  }

  // ------------------------------------------------------------------ Signing in, the way a TV app does: this device
  // asks RomM for a short code, you approve it in RomM's web page, and RomM gives the device a token of its own.
  function deviceId() {
    let id = read("device", "");
    if (!id) { id = "mirmire-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); write("device", id); }
    return id;
  }

  /** { device_code, user_code, verification_path_complete, expires_in, interval } */
  function startPairing(server) {
    return api("/api/auth/device/init", { server, token: "", method: "POST", body: {
      client_device_identifier: deviceId(), name: "Mirmire", client: "Mirmire", platform: "Android",
      client_version: String(mirmire.version), requested_scopes: SCOPES } });
  }

  /** The token once you've approved the code; null while it's still waiting. Throws when it was denied or ran out. */
  async function pollPairing(server, deviceCode) {
    try {
      const r = await api("/api/auth/device/token", { server, token: "", method: "POST", body: { device_code: deviceCode } });
      return r && r.access_token ? r.access_token : null;
    } catch (e) {
      if (/pending|slow_down/i.test(e.message)) return null;
      throw e;
    }
  }

  // ------------------------------------------------------------------ What the widget shows.
  /** Everything at once, kept on the device so the widget has something to show offline or while it loads. */
  async function load() {
    const s = settings();
    if (!s.server) return null;
    const signedIn = !!(s.token || s.library);
    // Stats work without signing in on most servers; the lists need the token.
    const stats = await api("/api/stats");
    const platforms = signedIn ? await api("/api/platforms").catch(() => null) : null;
    const recent = signedIn ? await api("/api/roms?order_by=created_at&order_dir=desc&limit=12" + LEAN).then((p) => p.items || []).catch(() => null) : null;
    const playing = signedIn ? await api("/api/roms?order_by=last_played&order_dir=desc&last_played=true&limit=6" + LEAN).then((p) => p.items || []).catch(() => null) : null;
    if (!s.version) api("/api/heartbeat").then((h) => { const now = settings(); now.version = (h && h.SYSTEM && h.SYSTEM.VERSION) || ""; saveSettings(now); }).catch(() => {});
    const prev = cached() || {};
    const data = {
      at: Date.now(), stats,
      platforms: platforms ? platforms.filter((p) => p.rom_count > 0).sort((a, b) => b.rom_count - a.rom_count).map(platform) : prev.platforms || [],
      recent: recent ? recent.map(rom) : prev.recent || [],
      playing: playing ? playing.filter((r) => r.rom_user && r.rom_user.last_played).map(rom) : prev.playing || [],
    };
    write("cache", data);
    return data;
  }
  // The lists only need names and covers: leave out the indexes and metadata that make a page of ROMs large.
  const LEAN = "&with_total=false&with_char_index=false&with_rom_id_index=false&with_filter_values=false";

  function cached() { return read("cache", null); }

  function platform(p) { return { id: p.id, slug: p.slug, name: p.display_name || p.custom_name || p.name, count: p.rom_count, bytes: p.fs_size_bytes || 0 }; }
  function rom(r) {
    return { id: r.id, name: r.name || r.fs_name_no_tags || r.fs_name, platform: r.platform_display_name || r.platform_custom_name || r.platform_slug,
      cover: r.path_cover_small || r.path_cover_large || "", added: r.created_at,
      played: r.rom_user && r.rom_user.last_played };
  }

  // ------------------------------------------------------------------ Pictures from the server.
  // An https server's pictures load as they are (Mirmire keeps them for offline). A plain http one, like most servers at
  // home, can't: the plugin's page is https, and a web view won't show an http picture on it. Those come through Mirmire
  // as data instead, signed in where the server wants it.
  const pictures = new Map();
  async function fetchPicture(url) {
    const s = settings();
    if (pictures.has(url)) return pictures.get(url);
    const r = await inTurn(() => s.library && url.startsWith(s.server + "/") ? mirmire.servers.request(s.library, url.slice(s.server.length), { as: "dataUrl" })
      : mirmire.http(url, { as: "dataUrl", headers: s.token && url.startsWith(s.server + "/") ? { Authorization: "Bearer " + s.token } : {} }));
    if (!r.ok) throw new Error("HTTP " + r.status);
    pictures.set(url, r.body);
    return r.body;
  }
  function picture(img, url) {
    const fail = () => img.classList.add("none");
    if (!url) { fail(); return; }
    if (/^https:/i.test(url)) {
      img.onerror = () => { img.onerror = fail; fetchPicture(url).then((d) => { img.src = d; }, fail); };
      img.src = url;
    } else {
      img.onerror = fail;
      fetchPicture(url).then((d) => { img.src = d; }, fail);
    }
  }
  /** A cover: RomM serves them from /assets/romm/resources/…; [path] may also be a full address. */
  function cover(img, path) {
    if (!path) { img.remove(); return; }
    const url = /^https?:/.test(path) ? path : settings().server + "/assets/romm/resources/" + String(path).replace(/^\/+/, "").replace(/^assets\/romm\/resources\//, "");
    picture(img, url.replace(/ /g, "%20"));
  }
  /** A console's picture, from the server's own set. */
  function platformIcon(img, slug) { picture(img, settings().server + "/assets/platforms/" + encodeURIComponent(String(slug).toLowerCase()) + ".svg"); }

  // ------------------------------------------------------------------ Icons: simple line drawings in the theme's colors.
  const ICON_PATHS = {
    games: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="15.5" cy="11.5" r="1" fill="currentColor"/><circle cx="18" cy="14" r="1" fill="currentColor"/>',
    platforms: '<rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/>',
    size: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    saves: '<path d="M5 3h11.5L21 7.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7.5 3v5h8V3"/><rect x="7" y="13" width="10" height="8" rx="1"/>',
    states: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v4.5h4.5"/><path d="M12 7.5V12l3 2"/>',
    screenshots: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="m21 15.5-4.5-4.5L7 20"/>',
  };
  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[name] || "") + "</svg>";
  }

  // ------------------------------------------------------------------ Words.
  /** "Super Nintendo Entertainment System" is too long for a chip: the short name people use. */
  function short(name) {
    const known = { "Super Nintendo Entertainment System": "SNES", "Nintendo Entertainment System": "NES", "Nintendo 64": "N64",
      "Sega Mega Drive/Genesis": "Genesis", "Sega Genesis": "Genesis", "Sony PlayStation": "PlayStation", "PlayStation": "PS1",
      "Game Boy Advance": "GBA", "Game Boy Color": "GBC", "Nintendo DS": "DS", "Nintendo GameCube": "GameCube" };
    return known[name] || name;
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  function bytes(n) {
    if (!n) return "0 B";
    const u = ["B", "KB", "MB", "GB", "TB", "PB"], i = Math.min(u.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
    const v = n / Math.pow(1024, i);
    return (v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)) + " " + u[i];
  }
  function count(n) { return Number(n || 0).toLocaleString(); }
  function ago(t) {
    if (!t) return "";
    const s = (Date.now() - new Date(t).getTime()) / 1000;
    if (!(s >= 0)) return "";
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    if (s < 86400 * 30) return Math.round(s / 86400) + (Math.round(s / 86400) === 1 ? " day ago" : " days ago");
    return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }
  function host(server) { try { return new URL(server).host; } catch (e) { return server; } }

  return { icon, short, settings, saveSettings, libraries, useLibrary, normalize, api, probe, startPairing, pollPairing, load, cached, cover, platformIcon, esc, bytes, count, ago, host };
})();
