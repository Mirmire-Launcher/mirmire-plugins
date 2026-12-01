// Tailscale: what the widget, its options page and its full page share. Reads the devices on your tailnet from
// Tailscale's API (api.tailscale.com) or from your own Headscale server, through mirmire.http(). It only reads.
"use strict";
const NET = (() => {
  const KINDS = { tailscale: { name: "Tailscale", logo: "tailscale.svg" }, headscale: { name: "Headscale", logo: "headscale.svg" } };
  const API = "https://api.tailscale.com/api/v2";

  function read(key, fallback) {
    try { const v = mirmire.storage.get(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  /**
   * { kind: "tailscale" | "headscale", server (Headscale's address), id + secret (a Tailscale OAuth client), key (a Tailscale
   * API access token or a Headscale API key) }. Kept in this widget's storage on the device; sent only to where it belongs.
   */
  function settings() { return read("settings", { kind: "", server: "", id: "", secret: "", key: "" }); }
  function saveSettings(s) { write("settings", s); write("token", null); }

  function normalize(address) {
    let a = String(address || "").trim().replace(/\/+$/, "");
    if (!a) return "";
    if (!/^https?:\/\//i.test(a)) a = "https://" + a;
    try { const u = new URL(a); return u.origin + u.pathname.replace(/\/+$/, ""); } catch (e) { return ""; }
  }

  function fail(r, who) {
    const e = new Error(r.status === 401 || r.status === 403 ? "Check the key" : r.status ? who + " said " + r.status : r.error || "Can't reach " + who);
    e.status = r.status;
    return e;
  }

  // ------------------------------------------------------------------ Tailscale: an OAuth client (it doesn't expire, and can be
  // limited to reading devices) traded for an hour-long token; or an API access token used as it is.
  async function tsToken(s, fresh) {
    if (s.key) return s.key;
    const t = !fresh && read("token", null);
    if (t && t.until > Date.now() + 60000) return t.value;
    const r = await mirmire.http(API + "/oauth/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "client_id=" + encodeURIComponent(s.id) + "&client_secret=" + encodeURIComponent(s.secret), timeout: 12 });
    const j = r.ok && r.json();
    if (!j || !j.access_token) throw fail(r.ok ? { status: 401 } : r, "Tailscale");
    write("token", { value: j.access_token, until: Date.now() + (j.expires_in || 3600) * 1000 });
    return j.access_token;
  }
  async function ts(s, path) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await tsToken(s, attempt > 0);
      const r = await mirmire.http(API + path, { headers: { Authorization: "Bearer " + token, Accept: "application/json" }, timeout: 15 });
      if (r.status === 401 && attempt === 0 && !s.key) continue;   // the hour ran out: a new token once
      if (!r.ok) throw fail(r, "Tailscale");
      return r.json();
    }
  }
  async function loadTailscale(s) {
    const d = await ts(s, "/tailnet/-/devices?fields=all");
    const list = (d.devices || []).filter((x) => !x.isExternal);
    const tailnet = ((list[0] && list[0].name) || "").split(".").slice(1).join(".");
    return { tailnet, devices: list.map((x) => ({
      name: x.hostname || String(x.name || "").split(".")[0], fqdn: x.name || "", user: (x.tags && x.tags.length) ? "" : x.user || "",
      tags: (x.tags || []).map((t) => t.replace(/^tag:/, "")), ips: x.addresses || [], os: x.os || "", version: (x.clientVersion || "").split("-")[0],
      online: !!x.connectedToControl, lastSeen: x.lastSeen ? Date.parse(x.lastSeen) : 0,
      expires: x.keyExpiryDisabled || !x.expires ? 0 : Date.parse(x.expires), update: !!x.updateAvailable,
      routes: (x.enabledRoutes || []).filter((r) => r !== "0.0.0.0/0" && r !== "::/0"), exit: (x.enabledRoutes || []).includes("0.0.0.0/0"),
      waiting: (x.advertisedRoutes || []).filter((r) => !(x.enabledRoutes || []).includes(r)).length + (x.authorized === false ? 1 : 0) })) };
  }

  // ------------------------------------------------------------------ Headscale: its own REST API with an API key.
  async function hs(s, path) {
    const r = await mirmire.http(s.server + path, { headers: { Authorization: "Bearer " + s.key, Accept: "application/json" }, timeout: 15 });
    if (!r.ok) throw fail(r, "Headscale");
    return r.json();
  }
  async function loadHeadscale(s) {
    const d = await hs(s, "/api/v1/node");
    return { tailnet: hostOf(s.server), devices: (d.nodes || []).map((x) => {
      const approved = x.approvedRoutes || [], available = x.availableRoutes || [];
      const expiry = x.expiry && !/^0001-/.test(x.expiry) ? Date.parse(x.expiry) : 0;
      return { name: x.givenName || x.name, fqdn: x.givenName || x.name, user: (x.tags && x.tags.length) ? "" : (x.user && (x.user.displayName || x.user.name)) || "",
        tags: (x.tags || []).map((t) => t.replace(/^tag:/, "")), ips: x.ipAddresses || [], os: "", version: "",
        online: !!x.online, lastSeen: x.lastSeen ? Date.parse(x.lastSeen) : 0, expires: expiry, update: false,
        routes: approved.filter((r) => r !== "0.0.0.0/0" && r !== "::/0"), exit: approved.includes("0.0.0.0/0"),
        waiting: available.filter((r) => !approved.includes(r)).length };
    }) };
  }

  /** Is there a Headscale here? Its version, from /version (no key needed), or an Error. */
  async function probeHeadscale(server) {
    const r = await mirmire.http(server + "/health", { timeout: 8 });
    if (!r.ok || !/pass/.test(r.body)) throw new Error(r.status ? "That address answers, but it isn't Headscale" : r.error || "Can't reach it");
    const v = await mirmire.http(server + "/version", { timeout: 8 });
    return (v.ok && v.json() && v.json().version) || "";
  }

  // ------------------------------------------------------------------ What the widget shows, the same for both.
  /** { at, tailnet, devices (sorted: problems first, then online, then by name), online, total, expiring, updates, waiting } */
  async function load() {
    const s = settings();
    if (!s.kind) return null;
    const raw = s.kind === "headscale" ? await loadHeadscale(s) : await loadTailscale(s);
    const soon = Date.now() + 14 * 86400000;
    raw.devices.forEach((d) => { d.expiring = d.expires && d.expires < soon; d.expired = d.expires && d.expires < Date.now(); });
    const rank = (d) => (d.expired ? 0 : d.expiring ? 1 : d.online ? 2 : 3);
    raw.devices.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
    const data = Object.assign(raw, { at: Date.now(), total: raw.devices.length, online: raw.devices.filter((d) => d.online).length,
      expiring: raw.devices.filter((d) => d.expiring).length, updates: raw.devices.filter((d) => d.update).length,
      waiting: raw.devices.reduce((n, d) => n + d.waiting, 0) });
    write("cache", data);
    return data;
  }
  function cached() { return read("cache", null); }

  // ------------------------------------------------------------------ Words and icons.
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  function ago(t) {
    if (!t) return "never";
    const s = (Date.now() - t) / 1000;
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    if (s < 86400 * 30) return Math.round(s / 86400) + (Math.round(s / 86400) === 1 ? " day ago" : " days ago");
    return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }
  function until(t) {
    const d = Math.round((t - Date.now()) / 86400000);
    if (t < Date.now()) return "key expired";
    if (d < 1) return "key expires today";
    return "key expires in " + d + (d === 1 ? " day" : " days");
  }
  function ipv4(d) { return (d.ips || []).find((ip) => ip.indexOf(":") < 0) || (d.ips || [])[0] || ""; }
  function hostOf(server) { try { return new URL(server).host; } catch (e) { return server || ""; } }

  // Small pictures of the devices, drawn in their own colors whatever the theme, like the NAS plugin's parts.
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
  const ICON_PATHS = {
    laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
    tablet: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M11 18h2"/>',
    handheld: '<rect x="2" y="6" width="20" height="12" rx="3"/><rect x="7.5" y="8.5" width="9" height="7" rx="1"/><circle cx="4.8" cy="12" r=".9" fill="currentColor"/><circle cx="19.2" cy="12" r=".9" fill="currentColor"/>',
    tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><circle cx="7" cy="7.5" r=".9" fill="currentColor"/><circle cx="7" cy="16.5" r=".9" fill="currentColor"/>',
    online: '<path d="M5 13l4 4 10-10"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    update: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
    route: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6H14a4 4 0 0 1 0 8h-4a4 4 0 0 0 0 8"/>',
    exit: '<path d="M14 4h5v16h-5M10 12h10M6 8l-4 4 4 4"/>',
  };
  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[name] || "") + "</svg>";
  }

  /** The connected one's own logo: Tailscale's nine dots in the theme's text color, Headscale's mark on a white tile. */
  function mark(cls) {
    const k = settings().kind;
    return k === "headscale" ? '<div class="' + cls + ' hs"><img src="headscale.svg" alt=""></div>' : '<div class="' + cls + '"><i class="ts"></i></div>';
  }
  const MARK_CSS = ".hs { background: #fff !important; } .hs img { flex: 1; min-width: 0; width: 100%; height: 100%; object-fit: contain; padding: 4%; box-sizing: border-box; display: block; }" +
    " .ts { flex: 1; display: block; background: var(--on-surface, #fff); -webkit-mask: url(tailscale.svg) center / 66% no-repeat; mask: url(tailscale.svg) center / 66% no-repeat; }";
  document.head.insertAdjacentHTML("beforeend", "<style>" + MARK_CSS + "</style>");

  return { KINDS, mark, art, settings, saveSettings, normalize, probeHeadscale, load, cached, esc, ago, until, ipv4, kind, icon, host: hostOf, tsToken, ts };
})();
