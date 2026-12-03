// Proxmox VE: what the widget, its options page and its full page share. Reads your Proxmox through its REST API
// (https://host:8006/api2/json) with an API token, with mirmire.http(). It only reads: a token with the PVEAuditor role is enough.
"use strict";
const PVE = (() => {
  function read(key, fallback) {
    try { const v = mirmire.storage.get(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  /** { server, token, secret }: the address, the token's ID (user@realm!name) and its secret. Kept on the device; sent only to Proxmox. */
  function settings() { return read("settings", { server: "", token: "", secret: "" }); }
  function saveSettings(s) { write("settings", s); }

  /** "192.168.1.10", "pve.lan:8006", "https://pve/#v1:0:…" → "https://192.168.1.10:8006". Proxmox answers on 8006 unless told otherwise. */
  function normalize(address) {
    let a = String(address || "").trim().replace(/#.*$/, "").replace(/\/+$/, "").replace(/\/api2\/json$/, "");
    if (!a) return "";
    // Typed bare ("pve.lan"), it's Proxmox's own https on 8006; typed with a scheme, it may be behind a proxy on 443, so it's kept.
    const bare = !/^https?:\/\//i.test(a);
    if (bare) a = "https://" + a;
    try {
      const u = new URL(a);
      if (bare && !/^https:\/\/(\[[^\]]+\]|[^\/:]+):\d+/i.test(a)) u.port = "8006";
      return u.origin + u.pathname.replace(/\/+$/, "");
    } catch (e) { return ""; }
  }

  /** The token as Proxmox writes it, pasted whole or in two parts: "PVEAPIToken=user@pve!name=secret" → { token, secret }. */
  function splitToken(id, secret) {
    let t = String(id || "").trim().replace(/^Authorization:\s*/i, "").replace(/^PVEAPIToken[= ]/i, "");
    let s = String(secret || "").trim();
    const m = t.match(/^([^=\s]+![^=\s]+)=(\S+)$/);
    if (m) { t = m[1]; if (!s) s = m[2]; }
    return { token: t, secret: s };
  }

  function fail(message, status) { const e = new Error(message); e.status = status; return e; }

  // ------------------------------------------------------------------ The API: GET only, with the token in the header.
  async function get(path, s) {
    s = s || settings();
    const r = await mirmire.http(s.server + "/api2/json" + path, {
      headers: { Authorization: "PVEAPIToken=" + s.token + "=" + s.secret, Accept: "application/json" }, timeout: 12, selfSigned: true });
    if (r.status === 401) throw fail("Wrong token or secret", 401);
    if (r.status === 403) throw fail("The token isn't allowed to read this", 403);
    if (!r.ok && !r.body) throw fail(r.status ? "Proxmox said " + r.status : r.error || "Can't reach Proxmox", r.status);
    const j = r.json();
    if (!j || !("data" in j)) throw fail(r.status === 501 || r.status === 404 ? "That address answers, but it isn't Proxmox VE" : "Proxmox said " + (r.status || "nothing"), r.status || 1);
    if (!r.ok) throw fail("Proxmox said " + r.status, r.status);
    return j.data;
  }

  /** Signs in once with what the options page has: { version, nodes, guests } or throws. */
  async function check(s) {
    const v = await get("/version", s);
    const res = await get("/cluster/resources", s);
    const nodes = res.filter((r) => r.type === "node").length, guests = res.filter((r) => (r.type === "qemu" || r.type === "lxc") && !r.template).length;
    if (!nodes) throw fail("The token can sign in but sees nothing. Give it the PVEAuditor role on /, or untick Privilege Separation.", 403);
    return { version: v.version || "", nodes, guests };
  }

  // ------------------------------------------------------------------ What the widget shows.
  /** { at, version, nodes, guests, storage, history } */
  async function load() {
    const res = await get("/cluster/resources");
    const version = (await get("/version").catch(() => ({}))).version || "";
    const nodes = res.filter((r) => r.type === "node").map((n) => ({
      name: n.node, online: n.status === "online", cpu: n.cpu || 0, cpus: n.maxcpu || 0, mem: n.mem || 0, maxmem: n.maxmem || 0,
      disk: n.disk || 0, maxdisk: n.maxdisk || 0, uptime: n.uptime || 0, load: null, model: "", pve: "", sockets: 0 }))
      .sort((a, b) => a.name.localeCompare(b.name));

    // Each node's own status says more (load, the CPU's name, the real memory in use); the busiest hour comes from the first.
    let history = [];
    await Promise.all(nodes.filter((n) => n.online).slice(0, 8).map(async (n, i) => {
      const st = await get("/nodes/" + encodeURIComponent(n.name) + "/status").catch(() => null);
      if (st) {
        const m = st.memory || {};
        if (m.total) { n.maxmem = m.total; n.mem = m.available != null ? m.total - m.available : m.used || n.mem; }
        if (st.rootfs && st.rootfs.total) { n.disk = st.rootfs.used; n.maxdisk = st.rootfs.total; }
        if (typeof st.cpu === "number" && st.cpu > 0) n.cpu = st.cpu;
        n.load = (st.loadavg || []).map(Number);
        n.uptime = st.uptime || n.uptime;
        n.pve = (String(st.pveversion || "").match(/pve-manager\/([\d.]+)/) || [])[1] || "";
        const ci = st.cpuinfo || {};
        n.model = ci.model && ci.model !== "0" ? String(ci.model).replace(/\s+/g, " ").replace(/\((R|TM)\)/g, "") : "";
        n.cpus = ci.cpus || n.cpus; n.sockets = ci.sockets || 0;
      }
      const rrd = await get("/nodes/" + encodeURIComponent(n.name) + "/rrddata?timeframe=hour&cf=AVERAGE").catch(() => []);
      const pts = (rrd || []).filter((p) => p && p.cpu != null).map((p) => ({ t: p.time * 1000, cpu: p.cpu, mem: p.memtotal ? p.memused / p.memtotal : null }));
      n.history = pts;
      // Some hosts (and Proxmox in a container) report 0 in the status while the graph has the real figure.
      if (!(n.cpu > 0) && pts.length) n.cpu = pts[pts.length - 1].cpu;
    }));
    const first = nodes.find((n) => n.online && n.history && n.history.length);
    if (first) history = first.history;
    nodes.forEach((n) => delete n.history);

    const guests = res.filter((r) => (r.type === "qemu" || r.type === "lxc") && !r.template).map((g) => ({
      id: g.vmid, type: g.type, name: g.name || (g.type === "lxc" ? "CT " : "VM ") + g.vmid, node: g.node, status: g.status || "unknown",
      cpu: g.cpu || 0, cpus: g.maxcpu || 0, mem: g.mem || 0, maxmem: g.maxmem || 0, disk: g.disk || 0, maxdisk: g.maxdisk || 0,
      uptime: g.uptime || 0, tags: String(g.tags || "").split(/[;, ]+/).filter(Boolean), lock: g.lock || "" }))
      .sort((a, b) => (a.status === "running" ? 0 : 1) - (b.status === "running" ? 0 : 1) || a.id - b.id);

    // Storage: each node's own list has the sizes; the cluster list sometimes leaves them out.
    let storage = [];
    await Promise.all(nodes.filter((n) => n.online).slice(0, 8).map(async (n) => {
      const list = await get("/nodes/" + encodeURIComponent(n.name) + "/storage").catch(() => []);
      for (const s of list || []) if (s.enabled !== 0 && s.active && s.total)
        storage.push({ name: s.storage, node: n.name, type: s.type || "", shared: !!s.shared, used: s.used || 0, total: s.total, content: s.content || "" });
    }));
    // A shared storage is listed by every node: keep it once.
    const seen = {};
    storage = storage.filter((s) => !s.shared || (seen[s.name] ? false : (seen[s.name] = true))).sort((a, b) => a.node.localeCompare(b.node) || a.name.localeCompare(b.name));

    const data = { at: Date.now(), version, nodes, guests, storage, history };
    write("cache", data);
    return data;
  }
  function cached() { return read("cache", null); }

  /** Every online node added up: { cpu (0–1), cpus, mem, maxmem, disk, maxdisk, online, total }. */
  function totals(d) {
    const on = ((d && d.nodes) || []).filter((n) => n.online);
    const cpus = on.reduce((a, n) => a + (n.cpus || 1), 0);
    return {
      cpu: cpus ? on.reduce((a, n) => a + n.cpu * (n.cpus || 1), 0) / cpus : 0, cpus,
      mem: on.reduce((a, n) => a + n.mem, 0), maxmem: on.reduce((a, n) => a + n.maxmem, 0),
      disk: on.reduce((a, n) => a + n.disk, 0), maxdisk: on.reduce((a, n) => a + n.maxdisk, 0),
      online: on.length, total: ((d && d.nodes) || []).length,
    };
  }

  // ------------------------------------------------------------------ Words and pictures.
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  function bytes(n) {
    if (n == null) return "–";
    const u = ["B", "KB", "MB", "GB", "TB", "PB"], i = Math.min(u.length - 1, Math.floor(Math.log(Math.max(n, 1)) / Math.log(1024)));
    const v = n / Math.pow(1024, i);
    return (v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)) + " " + u[i];
  }
  function pct(x, of) { return of ? Math.round((x / of) * 100) : 0; }
  function percent(f) { return f == null ? "–" : (f > 0 && f < 0.01 ? "<1" : Math.round(f * 100)) + "%"; }
  function duration(s) {
    if (!s) return "";
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return d ? d + " d " + h + " h" : h ? h + " h " + m + " min" : m ? m + " min" : Math.round(s) + " s";
  }
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    if (!(s < 60)) return s < 3600 ? Math.round(s / 60) + " min ago" : Math.round(s / 3600) + " h ago";
    return "just now";
  }
  function host(server) { try { return new URL(server).host; } catch (e) { return server || ""; } }

  /** The last hour of the node: CPU filled, memory a line, both out of 100%. */
  function graph(hist) {
    const pts = (hist || []).slice(-60);
    if (pts.length < 2) return '<svg class="graph" viewBox="0 0 100 40" preserveAspectRatio="none"><path class="base" d="M0 39.5H100"/></svg>';
    const step = 100 / (pts.length - 1), y = (f) => (39 - Math.min(1, Math.max(0, f || 0)) * 37).toFixed(2);
    const cpu = pts.map((p, i) => (i ? "L" : "M") + (i * step).toFixed(2) + " " + y(p.cpu)).join("");
    const mem = pts.filter((p) => p.mem != null).length > 1 ? pts.map((p, i) => (i ? "L" : "M") + (i * step).toFixed(2) + " " + y(p.mem)).join("") : "";
    return '<svg class="graph" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path class="base" d="M0 20.5H100"/><path class="cpua" d="' + cpu + 'L100 40L0 40Z"/><path class="cpu" d="' + cpu + '"/>' +
      (mem ? '<path class="mem" d="' + mem + '"/>' : "") + "</svg>";
  }

  const ICON_PATHS = {
    chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
    memory: '<rect x="3" y="7" width="18" height="10" rx="1.5"/><path d="M7 17v3M12 17v3M17 17v3M7 10v4M12 10v4M17 10v4"/>',
    disk: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    boxes: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="1.5"/><rect x="3" y="13" width="18" height="7" rx="1.5"/><path d="M7 7.5h.01M7 16.5h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  };
  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[name] || "") + "</svg>";
  }

  // Small pictures of the guests, drawn in their own colors whatever the theme, like the NAS and OpenWrt plugins.
  const INK = "#23262e", SLATE = "#4b5066", DEEP = "#2c3040", STEEL = "#b9bdc9", MID = "#8a90a6", SCREEN = "#2b6cb0", GLOW = "#63b3ed",
    G = "#3f7d5c", GOLD = "#e4b84a", RED = "#c53b4f", ORANGE = "#e57000", TEAL = "#2c8c99", LEAF = "#4fd18b";
  const ART = {
    // A virtual machine: a computer in a window.
    vm: '<rect x="4" y="6" width="40" height="34" rx="3.5" fill="' + SLATE + '"/><rect x="4" y="6" width="40" height="7" rx="3.5" fill="' + DEEP + '"/><rect x="4" y="10" width="40" height="3" fill="' + DEEP + '"/>' +
      '<circle cx="9" cy="9.6" r="1.3" fill="' + RED + '"/><circle cx="13.2" cy="9.6" r="1.3" fill="' + GOLD + '"/><circle cx="17.4" cy="9.6" r="1.3" fill="' + LEAF + '"/>' +
      '<rect x="7.5" y="16" width="33" height="20.5" rx="1.2" fill="' + SCREEN + '"/><path d="M7.5 16h33L7.5 36.5z" fill="' + GLOW + '" opacity=".35"/>' +
      '<path d="M11 21l3.5 2.6L11 26.2" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="16.5" y="25" width="7" height="1.8" rx=".9" fill="#fff"/>',
    // A container: a shipping container.
    lxc: '<path d="M4 15l6-6h34v24l-6 6H4z" fill="' + DEEP + '"/><rect x="4" y="15" width="34" height="24" rx="1.5" fill="' + TEAL + '"/>' +
      [9, 14, 19, 24, 29, 34].map((x) => '<rect x="' + (x - 0.8) + '" y="17.5" width="1.6" height="19" rx=".8" fill="#1f6b75"/>').join("") +
      '<path d="M38 15l6-6v24l-6 6z" fill="#1f6b75"/><path d="M4 15l6-6h34l-6 6z" fill="#47a9b5"/>',
    // A game machine: a pad.
    games: '<path d="M10 14h28c5 0 8 4 8.6 10.5l.9 9c.4 4-3.5 6.3-6.5 3.5L35.5 31h-23L7 37c-3 2.8-6.9.5-6.5-3.5l.9-9C2 18 5 14 10 14z" fill="' + SLATE + '"/>' +
      '<path d="M11.5 20h3v3.5H18v3h-3.5V30h-3v-3.5H8v-3h3.5z" fill="' + DEEP + '"/>' +
      '<circle cx="35" cy="21.5" r="2" fill="' + RED + '"/><circle cx="39" cy="25.5" r="2" fill="' + GOLD + '"/><circle cx="31" cy="25.5" r="2" fill="' + G + '"/><circle cx="35" cy="29.5" r="2" fill="' + GLOW + '"/>',
    // A media server: a screen playing.
    media: '<rect x="3" y="8" width="42" height="27" rx="2.5" fill="' + INK + '"/><rect x="5.5" y="10.5" width="37" height="22" rx="1" fill="#5b3fa8"/><path d="M5.5 10.5h37l-37 22z" fill="#a78bfa" opacity=".3"/>' +
      '<path d="M20.5 16v11l9-5.5z" fill="#fff"/><path d="M15 35l-3 5M33 35l3 5" stroke="' + MID + '" stroke-width="2.4" stroke-linecap="round"/>',
    // Storage: a NAS with its drive bays.
    nas: '<rect x="7" y="4" width="34" height="40" rx="3.5" fill="' + INK + '"/>' +
      [10.5, 18.5, 26.5].map((x) => '<rect x="' + x + '" y="8" width="7" height="28" rx="1.2" fill="' + SLATE + '"/><rect x="' + (x + 1.5) + '" y="10.5" width="4" height="1.6" rx=".8" fill="' + MID + '"/><circle cx="' + (x + 3.5) + '" cy="32.5" r="1.1" fill="' + LEAF + '"/>').join("") +
      '<rect x="34.5" y="8" width="3" height="28" rx="1" fill="' + DEEP + '"/><circle cx="36" cy="11" r="1" fill="' + GLOW + '"/>',
    // Home automation: a house.
    home: '<path d="M24 5L4 22h5v20h30V22h5z" fill="#18bcf2"/><path d="M24 5L4 22h5l15-12.6L39 22h5z" fill="#0f8fbc"/>' +
      '<circle cx="24" cy="25" r="4" fill="none" stroke="#fff" stroke-width="2"/><path d="M24 29v9M24 33l-4.5-4.5M24 35l5-5" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
    // A desktop computer.
    desktop: '<rect x="4" y="7" width="40" height="26" rx="2.5" fill="' + SLATE + '"/><rect x="6.5" y="9.5" width="35" height="21" rx="1" fill="' + SCREEN + '"/><path d="M6.5 9.5h35l-35 21z" fill="' + GLOW + '" opacity=".35"/>' +
      '<path d="M20 33h8l2 7H18z" fill="' + MID + '"/><rect x="14" y="40" width="20" height="3" rx="1.5" fill="' + STEEL + '"/>',
    // A DNS or network guard: a shield.
    shield: '<path d="M24 4l17 6v12c0 10.5-7.3 18.5-17 22C14.3 40.5 7 32.5 7 22V10z" fill="' + G + '"/><path d="M24 4l17 6v12c0 10.5-7.3 18.5-17 22z" fill="#2f6449"/>' +
      '<path d="M16.5 24l5 5 10-11" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    // A web server or proxy: a globe.
    web: '<circle cx="24" cy="24" r="19" fill="' + SCREEN + '"/><path d="M24 5a19 19 0 0 1 0 38" fill="#245a94"/>' +
      '<path d="M5 24h38M24 5c-6 5-8.5 12-8.5 19s2.5 14 8.5 19M24 5c6 5 8.5 12 8.5 19S30 38 24 43M8.5 14h31M8.5 34h31" stroke="' + GLOW + '" stroke-width="1.6" fill="none"/>',
    // A Proxmox node.
    node: '<rect x="4" y="8" width="40" height="32" rx="3.5" fill="' + INK + '"/>' +
      [12, 21, 30].map((y) => '<rect x="7.5" y="' + y + '" width="33" height="6.5" rx="1.3" fill="' + SLATE + '"/><circle cx="11.5" cy="' + (y + 3.25) + '" r="1.3" fill="' + LEAF + '"/><rect x="16" y="' + (y + 2.5) + '" width="13" height="1.5" rx=".75" fill="' + MID + '"/>').join("") +
      '<path d="M33 24.5l2.6 2.7-2.6 2.6M37.8 24.5l-2.2 2.7 2.2 2.6" stroke="' + ORANGE + '" stroke-width="1.4" fill="none"/>',
  };

  /** What a guest is, from its name and tags, else from whether it's a VM or a container. */
  function kind(g) {
    const s = (g.name + " " + (g.tags || []).join(" ")).toLowerCase();
    if (/home-?assistant|\bhass\b|\bhaos\b|openhab|iobroker|homebridge|\bhome\b/.test(s)) return "home";
    if (/game|batocera|retro|recalbox|lakka|steam|minecraft|valheim|palworld|lancache|sunshine/.test(s)) return "games";
    if (/jellyfin|plex|emby|kodi|media|sonarr|radarr|lidarr|\barr\b|navidrome|immich|photo/.test(s)) return "media";
    if (/truenas|unraid|\bnas\b|omv|openmediavault|storage|backup|\bpbs\b|nextcloud|samba|\bfiles?\b/.test(s)) return "nas";
    if (/pi-?hole|adguard|\bdns\b|unbound|wireguard|vpn|firewall|opnsense|pfsense|vault|bitwarden|security/.test(s)) return "shield";
    if (/nginx|proxy|traefik|caddy|\bweb\b|wordpress|\bwww\b|haproxy/.test(s)) return "web";
    if (/windows|\bwin\d*\b|desktop|workstation|ubuntu-desktop/.test(s)) return "desktop";
    return g.type === "lxc" ? "lxc" : "vm";
  }
  /** The picture of a guest (or of a node, with { node: true }). Stopped guests are drawn dimmed by the page's CSS. */
  function art(g) {
    const k = g && g.isNode ? "node" : kind(g);
    return '<svg class="art' + (g && !g.isNode && g.status !== "running" ? " off" : "") + '" viewBox="0 0 48 48" aria-hidden="true">' + ART[k] + "</svg>";
  }

  return { settings, saveSettings, normalize, splitToken, check, load, cached, totals, esc, bytes, pct, percent, duration, ago, host, graph, icon, art, kind };
})();
