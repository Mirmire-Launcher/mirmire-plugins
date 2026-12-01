// OpenWrt: what the widget, its options page and its full page share. Reads your router through ubus, the JSON-RPC
// interface LuCI uses (http://router/ubus), with mirmire.http(). It only reads.
"use strict";
const OWRT = (() => {
  const NOBODY = "00000000000000000000000000000000";

  function read(key, fallback) {
    try { const v = mirmire.storage.get(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  /** { server, user, password }: the router's address and the LuCI login. Kept on the device; sent only to the router. */
  function settings() { return read("settings", { server: "", user: "root", password: "" }); }
  function saveSettings(s) { write("settings", s); write("sid", null); }

  function normalize(address) {
    let a = String(address || "").trim().replace(/\/+$/, "").replace(/\/cgi-bin\/luci.*$/, "").replace(/\/ubus$/, "");
    if (!a) return "";
    if (!/^https?:\/\//i.test(a)) a = "http://" + a;
    try { const u = new URL(a); return u.origin + u.pathname.replace(/\/+$/, ""); } catch (e) { return ""; }
  }

  function fail(message, status) { const e = new Error(message); e.status = status; return e; }

  // ------------------------------------------------------------------ ubus over HTTP: a session from the LuCI login, then calls.
  async function raw(server, sid, object, method, args) {
    const r = await mirmire.http(server + "/ubus", { method: "POST", body: { jsonrpc: "2.0", id: 1, method: "call", params: [sid, object, method, args || {}] }, timeout: 12 });
    if (!r.ok && !r.body) throw fail(r.status ? "The router said " + r.status : r.error || "Can't reach the router", r.status);
    const j = r.json();
    if (!j) throw fail(r.status === 404 ? "No ubus here: is uhttpd-mod-ubus installed?" : "That address answers, but it isn't OpenWrt", r.status || 1);
    if (j.error) throw fail(j.error.code === -32002 ? "Access denied" : j.error.message || "ubus error", j.error.code === -32002 ? 401 : 500);
    const [code, data] = j.result || [];
    if (code === 6) throw fail("Access denied", 401);       // UBUS_STATUS_PERMISSION_DENIED
    if (code) throw fail("ubus said " + code, 500);
    return data || {};
  }
  async function login(server, user, password) {
    const d = await raw(server, NOBODY, "session", "login", { username: user || "root", password: password || "" }).catch((e) => {
      throw e.status === 401 || e.message === "Access denied" ? fail("Wrong user name or password", 401) : e;
    });
    if (!d.ubus_rpc_session) throw fail("Wrong user name or password", 401);
    return d.ubus_rpc_session;
  }
  /** A call with this widget's session; signs in again once when the session ran out (LuCI's last five minutes). */
  async function call(object, method, args) {
    const s = settings();
    for (let attempt = 0; attempt < 2; attempt++) {
      let sid = attempt ? null : read("sid", null);
      if (!sid) { sid = await login(s.server, s.user, s.password); write("sid", sid); }
      try { return await raw(s.server, sid, object, method, args); }
      catch (e) { if (e.status === 401 && attempt === 0) { write("sid", null); continue; } throw e; }
    }
  }

  // ------------------------------------------------------------------ What the widget shows.
  // Traffic is counted by the router as bytes since it started; the rate is the difference between two readings.
  let last = null;
  const history = read("history", []);   // [{ t, rx, tx }] bytes per second, the last 60 readings

  /** { at, host, model, version, uptime, load, memory, disk, wan, lans, clients, rx, tx, history } */
  async function load() {
    const board = await call("system", "board");
    const info = await call("system", "info");
    const ifaces = (await call("network.interface", "dump")).interface || [];
    const devices = await call("luci-rpc", "getNetworkDevices").catch(() => ({}));
    const leases = await call("luci-rpc", "getDHCPLeases").catch(() => ({}));
    const hints = await call("luci-rpc", "getHostHints").catch(() => ({}));
    const wifi = await wireless().catch(() => ({}));

    const wan = ifaces.find((i) => i.interface === "wan") || ifaces.find((i) => (i.route || []).some((r) => r.target === "0.0.0.0" && r.mask === 0)) || null;
    const wanDev = wan && (wan.l3_device || wan.device);
    const stats = (wanDev && devices[wanDev] && devices[wanDev].stats) || null;
    let rx = null, tx = null;
    if (stats) {
      const now = Date.now();
      if (last && last.dev === wanDev && now > last.t) {
        rx = Math.max(0, (stats.rx_bytes - last.rx) / ((now - last.t) / 1000));
        tx = Math.max(0, (stats.tx_bytes - last.tx) / ((now - last.t) / 1000));
        history.push({ t: now, rx, tx });
        while (history.length > 60) history.shift();
        write("history", history);
      }
      last = { dev: wanDev, t: now, rx: stats.rx_bytes, tx: stats.tx_bytes };
    }

    const now = Date.now() / 1000;
    const clients = (leases.dhcp_leases || []).map((l) => {
      const mac = String(l.macaddr || "").toUpperCase();
      const w = wifi[mac];
      return { name: l.hostname || (hints[mac] && hints[mac].name) || mac, ip: l.ipaddr || "", mac,
        expires: l.expires > 0 ? Date.now() + l.expires * 1000 : 0, wireless: !!w, signal: w ? w.signal : null, band: w ? w.band : "" };
    }).sort((a, b) => a.name.localeCompare(b.name));

    const lans = ifaces.filter((i) => i !== wan && i.interface !== "loopback" && !/^wan6$/.test(i.interface)).map((i) => ({
      name: i.interface, up: !!i.up, ip: ((i["ipv4-address"] || [])[0] || {}).address || "", device: i.l3_device || i.device || "" }));

    const mem = info.memory || {};
    const data = {
      at: Date.now(), host: board.hostname || "", model: board.model || board.system || "",
      version: (board.release && (board.release.version + (board.release.revision ? " " + board.release.revision : ""))) || "",
      uptime: info.uptime || 0, load: (info.load || []).map((x) => x / 65536),
      memory: mem.total ? { used: mem.total - (mem.available || mem.free || 0), total: mem.total } : null,
      disk: info.root && info.root.total ? { used: info.root.used * 1024, total: info.root.total * 1024 } : null,
      wan: wan ? { up: !!wan.up, ip: ((wan["ipv4-address"] || [])[0] || {}).address || "", proto: wan.proto || "", uptime: wan.uptime || 0,
        gateway: ((wan.route || []).find((r) => r.target === "0.0.0.0") || {}).nexthop || "", dns: wan["dns-server"] || [], device: wanDev } : null,
      lans, clients, rx, tx, history: history.slice(),
    };
    write("cache", Object.assign({}, data, { rx: null, tx: null }));
    return data;
  }
  function cached() { const c = read("cache", null); if (c) c.history = history.slice(); return c; }

  /** Wireless clients by MAC, when the router has Wi-Fi (iwinfo): { MAC: { signal, band } }. */
  async function wireless() {
    const out = {};
    const devs = (await call("iwinfo", "devices")).devices || [];
    for (const d of devs) {
      const info = await call("iwinfo", "info", { device: d }).catch(() => ({}));
      const band = info.frequency ? (info.frequency > 5900 ? "6 GHz" : info.frequency > 4900 ? "5 GHz" : "2.4 GHz") : "";
      for (const c of (await call("iwinfo", "assoclist", { device: d }).catch(() => ({ results: [] }))).results || []) out[String(c.mac).toUpperCase()] = { signal: c.signal, band };
    }
    return out;
  }

  /** Signs in once with what the options page has: { host, version } or throws. */
  async function check(server, user, password) {
    const sid = await login(server, user, password);
    const b = await raw(server, sid, "system", "board");
    return { host: b.hostname || "", version: (b.release && b.release.version) || "" };
  }

  // ------------------------------------------------------------------ Words and pictures.
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  function bytes(n) {
    if (n == null) return "–";
    const u = ["B", "KB", "MB", "GB", "TB"], i = Math.min(u.length - 1, Math.floor(Math.log(Math.max(n, 1)) / Math.log(1024)));
    const v = n / Math.pow(1024, i);
    return (v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)) + " " + u[i];
  }
  /** Bits per second, the way connections are sold: "12.4 Mb/s". */
  function rate(bps) {
    if (bps == null) return "–";
    const b = bps * 8, u = ["b/s", "kb/s", "Mb/s", "Gb/s"], i = Math.min(u.length - 1, Math.floor(Math.log(Math.max(b, 1)) / Math.log(1000)));
    const v = b / Math.pow(1000, i);
    return (v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)) + " " + u[i];
  }
  function duration(s) {
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return d ? d + " d " + h + " h" : h ? h + " h " + m + " min" : m + " min";
  }
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    if (!(s >= 0)) return "";
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    return Math.round(s / 3600) + " h ago";
  }
  function host(server) { try { return new URL(server).host; } catch (e) { return server || ""; } }

  /** The last minutes of traffic as two lines (down filled, up a line), scaled to the busiest moment. */
  function graph(hist) {
    const pts = hist.slice(-40);
    if (pts.length < 2) return '<svg class="graph" viewBox="0 0 100 40" preserveAspectRatio="none"><path class="base" d="M0 39.5H100"/></svg>';
    const max = Math.max(1, ...pts.map((p) => Math.max(p.rx, p.tx))), step = 100 / (pts.length - 1);
    const line = (k) => pts.map((p, i) => (i ? "L" : "M") + (i * step).toFixed(2) + " " + (39 - (p[k] / max) * 36).toFixed(2)).join("");
    return '<svg class="graph" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path class="rxa" d="' + line("rx") + 'L100 40L0 40Z"/><path class="rx" d="' + line("rx") +
      '"/><path class="tx" d="' + line("tx") + '"/></svg>';
  }

  const ICON_PATHS = {
    down: '<path d="M12 4v14M6 12l6 6 6-6"/>',
    up: '<path d="M12 20V6M6 12l6-6 6 6"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
    memory: '<rect x="3" y="7" width="18" height="10" rx="1.5"/><path d="M7 17v3M12 17v3M17 17v3M7 10v4M12 10v4M17 10v4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>',
    wifi: '<path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0"/><circle cx="12" cy="19.5" r="1" fill="currentColor"/>',
    cable: '<path d="M7 3v6M17 3v6M5 9h14v4a7 7 0 0 1-14 0zM12 20v2"/>',
  };
  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[name] || "") + "</svg>";
  }

  // Small pictures of the devices, drawn in their own colors whatever the theme, like the NAS and Tailscale plugins.
  const INK = "#23262e", SLATE = "#4b5066", DEEP = "#2c3040", STEEL = "#b9bdc9", LIGHT = "#e6e9f0", MID = "#8a90a6", SCREEN = "#2b6cb0", GLOW = "#63b3ed", G = "#3f7d5c", GOLD = "#e4b84a", RED = "#c53b4f";
  const ART = {
    laptop: '<rect x="8" y="9" width="32" height="22" rx="2.5" fill="' + SLATE + '"/><rect x="10.5" y="11.5" width="27" height="17" rx="1" fill="' + SCREEN + '"/><path d="M10.5 11.5h27l-27 17z" fill="' + GLOW + '" opacity=".35"/>' +
      '<path d="M3 32h42l-2.5 5H5.5z" fill="' + STEEL + '"/><rect x="20" y="32" width="8" height="1.6" rx=".8" fill="' + MID + '"/>',
    desktop: '<rect x="4" y="7" width="40" height="26" rx="2.5" fill="' + SLATE + '"/><rect x="6.5" y="9.5" width="35" height="21" rx="1" fill="' + SCREEN + '"/><path d="M6.5 9.5h35l-35 21z" fill="' + GLOW + '" opacity=".35"/>' +
      '<path d="M20 33h8l2 7H18z" fill="' + MID + '"/><rect x="14" y="40" width="20" height="3" rx="1.5" fill="' + STEEL + '"/>',
    phone: '<rect x="14" y="3" width="20" height="42" rx="4" fill="' + INK + '"/><rect x="16" y="7" width="16" height="33" rx="1.5" fill="' + SCREEN + '"/><path d="M16 7h16L16 40z" fill="' + GLOW + '" opacity=".35"/>' +
      '<rect x="21" y="4.5" width="6" height="1.3" rx=".65" fill="' + SLATE + '"/>',
    tablet: '<rect x="7" y="4" width="34" height="40" rx="4" fill="' + INK + '"/><rect x="10" y="7.5" width="28" height="33" rx="1.5" fill="' + SCREEN + '"/><path d="M10 7.5h28L10 40.5z" fill="' + GLOW + '" opacity=".35"/>' +
      '<circle cx="24" cy="5.8" r=".8" fill="' + SLATE + '"/>',
    handheld: '<rect x="2" y="12" width="44" height="24" rx="7" fill="' + SLATE + '"/><rect x="13" y="15" width="22" height="15" rx="1.5" fill="' + SCREEN + '"/><path d="M13 15h22L13 30z" fill="' + GLOW + '" opacity=".35"/>' +
      '<path d="M5.5 22h2.2v-2.2h2.4V22h2.2v2.4h-2.2v2.2H7.7v-2.2H5.5z" fill="' + DEEP + '"/>' +
      '<circle cx="40" cy="20.5" r="1.7" fill="' + RED + '"/><circle cx="43" cy="24" r="1.7" fill="' + GOLD + '"/><circle cx="37" cy="24" r="1.7" fill="' + G + '"/><circle cx="40" cy="27.5" r="1.7" fill="' + GLOW + '"/>' +
      '<circle cx="9" cy="31.5" r="2.3" fill="' + DEEP + '"/><circle cx="39" cy="31.5" r="2.3" fill="' + DEEP + '"/>',
    tv: '<rect x="3" y="8" width="42" height="26" rx="2.5" fill="' + INK + '"/><rect x="5.5" y="10.5" width="37" height="21" rx="1" fill="' + SCREEN + '"/><path d="M5.5 10.5h37l-37 21z" fill="' + GLOW + '" opacity=".35"/>' +
      '<path d="M15 34l-3 6M33 34l3 6" stroke="' + MID + '" stroke-width="2.4" stroke-linecap="round"/>',
    server: '<rect x="6" y="5" width="36" height="38" rx="3.5" fill="' + SLATE + '"/>' +
      [10, 20, 30].map((y) => '<rect x="9.5" y="' + y + '" width="29" height="8" rx="1.5" fill="' + DEEP + '"/><circle cx="14" cy="' + (y + 4) + '" r="1.5" fill="#4fd18b"/><rect x="19" y="' + (y + 3.2) + '" width="15" height="1.6" rx=".8" fill="' + MID + '"/>').join(""),
    pi: '<rect x="4" y="9" width="40" height="30" rx="3" fill="' + G + '"/>' + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => '<rect x="' + (9 + i * 3) + '" y="10.5" width="1.6" height="1.6" fill="' + GOLD + '"/>').join("") +
      '<rect x="12" y="18" width="11" height="11" rx="1" fill="' + INK + '"/><rect x="27" y="17" width="12" height="7" rx="1" fill="' + STEEL + '"/><rect x="27" y="27" width="12" height="7" rx="1" fill="' + STEEL + '"/>' +
      '<circle cx="7.5" cy="13" r="1.4" fill="' + LIGHT + '"/><circle cx="7.5" cy="35" r="1.4" fill="' + LIGHT + '"/>',
    router: '<path d="M13 22l-4-12M35 22l4-12" stroke="' + MID + '" stroke-width="2.6" stroke-linecap="round"/><rect x="4" y="22" width="40" height="14" rx="3.5" fill="' + SLATE + '"/>' +
      [11, 17, 23, 29].map((x) => '<circle cx="' + x + '" cy="29" r="1.6" fill="#4fd18b"/>').join("") + '<rect x="33" y="27.5" width="7" height="3" rx="1" fill="' + DEEP + '"/>',
  };
  /** The picture of a device: "laptop", "desktop", "phone", "tablet", "handheld", "tv", "server", "pi" or "router". */
  function art(d) { return '<svg class="art" viewBox="0 0 48 48" aria-hidden="true">' + (ART[kind(d)] || ART.laptop) + "</svg>"; }

  /** A picture for the device, from its OS or its name. */
  function kind(d) {
    const s = (d.os + " " + d.name).toLowerCase();
    if (/retroid|ayn|odin|anbernic|rp5|rg\d|handheld|steam-?deck|ally|legion-go|switch/.test(s)) return "handheld";
    if (/ipad|tablet|kids-tab|galaxy-tab|\btab\b/.test(s)) return "tablet";
    if (/tvos|apple-?tv|-tv\b|\btv\b|shield|fire-?tv|chromecast|android-?tv/.test(s)) return "tv";
    if (/ios|iphone|pixel|phone|galaxy|android/.test(s)) return "phone";
    if (/raspberry|\bpi\b|pi-hole|pihole|rpi/.test(s)) return "pi";
    if (/router|opnsense|pfsense|openwrt|mikrotik|unifi|gateway/.test(s)) return "router";
    if (/nas|synology|truenas|unraid|server|proxmox|docker|nuc/.test(s) || d.routes.length || d.exit) return "server";
    if (/desktop|imac|\bpc\b|tower|workstation|gaming/.test(s)) return "desktop";
    if (/linux/.test(s)) return "server";
    return "laptop";
  }
  /** A picture for a client, from its name. */
  function kind(d) {
    const s = String(d.name || "").toLowerCase();
    if (/retroid|ayn|odin|anbernic|rp5|rg\d|handheld|steam-?deck|ally|legion-go|switch/.test(s)) return "handheld";
    if (/ipad|tablet|kids-tab|galaxy-tab|\btab\b/.test(s)) return "tablet";
    if (/apple-?tv|-tv\b|\btv\b|shield|fire-?tv|chromecast|roku|android-?tv/.test(s)) return "tv";
    if (/iphone|pixel|phone|galaxy|android/.test(s)) return "phone";
    if (/raspberry|\bpi\b|pi-hole|pihole|rpi/.test(s)) return "pi";
    if (/router|openwrt|mikrotik|unifi|gateway|\bap\b|access-?point|mesh/.test(s)) return "router";
    if (/nas|synology|truenas|unraid|server|proxmox|docker|nuc|box/.test(s)) return "server";
    if (/desktop|imac|\bpc\b|tower|workstation|gaming/.test(s)) return "desktop";
    return "laptop";
  }

  return { settings, saveSettings, normalize, check, load, cached, esc, bytes, rate, duration, ago, host, graph, icon, art, kind };
})();
