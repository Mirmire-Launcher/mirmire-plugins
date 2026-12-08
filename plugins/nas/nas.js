// NAS: what the widget, its options page and its full page share. Talks to a Synology (DSM's Web API) or a TrueNAS
// through http(), which Mirmire makes itself: a server on your own network works without any CORS setup.
// It only reads: nothing here changes anything on the server.
"use strict";
const NAS = (() => {
  const KINDS = { synology: { name: "Synology" }, truenas: { name: "TrueNAS" } };
  const EVERY = 5000;        // how often the widget asks, while it's on screen
  const SLOW = 60000;        // drives, volumes and what the server is change slowly: asked once a minute
  const KEEP = 72;           // readings kept for the graphs: six minutes

  function read(key, fallback) {
    try { const v = mirmire.storage.get(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  const EMPTY = { kind: "", via: "", server: "", user: "", password: "", key: "", device: "", fahrenheit: false };
  /**
   * { kind: "synology" | "truenas", via, server, user, password, key, device, fahrenheit }. A Synology signs in with an account
   * (device is what DSM gives a device it trusts, so a code is asked for once); a TrueNAS with an API key, or an account.
   * They stay in this plugin's storage on the device. The session they give is kept apart, in "session".
   */
  function settings() { return Object.assign({}, EMPTY, read("settings", null)); }
  function saveSettings(s) {
    // Another server: what was kept of the last one, and its graph, go.
    if (s.server !== settings().server) { write("cache", null); write("history", null); samples = null; last = null; }
    write("settings", s); write("session", null); slow = null; TrueNAS.hangUp();
  }
  function forget() { write("settings", null); write("session", null); write("cache", null); write("history", null); slow = null; samples = null; }

  function normalize(address) {
    let a = String(address || "").trim().replace(/\/+$/, "").replace(/\/(ui|webman)(\/.*)?$/, "");
    if (!a) return "";
    if (!/^https?:\/\//i.test(a)) a = "http://" + a;
    try { const u = new URL(a); return u.origin; } catch (e) { return ""; }
  }

  /**
   * Every request. A NAS at an https address usually has the certificate it made for itself, which no device trusts: from
   * plugin API 7 Mirmire remembers it the first time (selfSigned) and accepts only that one from then on. Older Mirmire
   * ignores the option, and such an address then can't be reached.
   */
  function http(url, o) { return mirmire.http(url, Object.assign({ selfSigned: true }, o)); }
  /** A web socket: Mirmire's own from plugin API 7 (it can reach ws:// on your network, and remembers a certificate), or else the page's. */
  function socket(address) { return mirmire.socket ? mirmire.socket(address, { selfSigned: true }) : new WebSocket(address); }

  function fail(r, what) {
    const e = new Error(r.message || (r.status === 401 || r.status === 403 ? "Wrong sign-in" : r.status ? (what || "The server said") + " " + r.status : r.error || "Can't reach the server"));
    e.status = r.status || 0;
    e.code = r.code || 0;
    return e;
  }
  /** A few words for the widget's corner. */
  function problem(e) { return e.status === 401 || e.status === 403 ? "Sign in again" : e.status ? "Error " + e.status : "Offline"; }

  // ------------------------------------------------------------------ Which server is it?
  /** { kind, via }: via is how a TrueNAS is asked, "rest" (25.10 and older) or "socket" (25.04 and newer). Throws when it's neither. */
  async function detect(server) {
    const syno = await http(server + "/webapi/query.cgi?api=SYNO.API.Info&version=1&method=query&query=SYNO.API.Auth", { timeout: 8 });
    if (!syno.ok && syno.status === 0) throw fail(syno);
    const info = syno.ok && syno.json();
    if (info && info.success && info.data && info.data["SYNO.API.Auth"]) return { kind: "synology", via: "" };
    // TrueNAS 25.04 and newer: the web socket, the only way in from 26.
    if (canSocket(server) && await TrueNAS.reachable(server)) return { kind: "truenas", via: "socket" };
    // TrueNAS 25.10 and older: the REST API asks for a sign-in.
    const rest = await http(server + "/api/v2.0/system/info", { timeout: 8 });
    if (rest.status === 401 || (rest.ok && rest.json() && rest.json().version)) return { kind: "truenas", via: "rest" };
    const ui = await http(server + "/ui/", { timeout: 8 });
    if (ui.ok && /truenas/i.test(ui.body || "")) {
      throw new Error("This TrueNAS (26 or newer) needs a newer Mirmire to connect. Until then, it works at an https address with a certificate this device trusts");
    }
    throw new Error("That address answers, but it isn't a Synology or a TrueNAS");
  }
  /** Mirmire's own web socket reaches any address. Without it (before plugin API 7), a page served securely, as a plugin's is, can only open a secure one. */
  function canSocket(server) { return !!mirmire.socket || /^https:/i.test(server) || location.protocol !== "https:"; }

  /** Signs in once with what the options page has, to say straight away when it's wrong. Returns what to keep (Synology's trusted-device token). */
  async function check(s, code) {
    write("session", null);
    if (s.kind === "synology") {
      const session = await Synology.login(s, code);
      await Synology.fast(s);   // an account that isn't an administrator signs in, and is then refused here
      return { device: session.device || s.device };
    }
    if (s.key && !/^https:/i.test(s.server)) {
      throw new Error("TrueNAS cancels an API key that's sent without https. Type the https address, or sign in with a user name and password");
    }
    TrueNAS.hangUp();
    await TrueNAS.call(s, "system.info");
    return {};
  }

  // ------------------------------------------------------------------ Synology: DSM's Web API. An account signs in for
  // a session id, sent with every request. DSM only shows these numbers to an administrator.
  const Synology = (() => {
    const SIGN_IN = { 400: "Wrong account or password", 401: "That account is turned off", 402: "That account isn't allowed to sign in here", 404: "That code isn't right",
      406: "This account must use 2-step verification", 407: "DSM blocked this device after too many tries", 408: "That password has run out", 409: "That password has run out",
      410: "DSM wants that password changed first", 411: "That account is locked" };

    function form(o) { return Object.keys(o).filter((k) => o[k] != null && o[k] !== "").map((k) => encodeURIComponent(k) + "=" + encodeURIComponent(o[k])).join("&"); }

    /** { sid, token, device }. [code] is the 6 digits of 2-step verification; DSM then gives a token so it isn't asked again. */
    async function login(s, code) {
      const q = await http(s.server + "/webapi/query.cgi?api=SYNO.API.Info&version=1&method=query&query=SYNO.API.Auth", { timeout: 10 });
      const auth = q.ok && q.json() && q.json().data && q.json().data["SYNO.API.Auth"];
      if (!auth) throw fail(q);
      const r = await http(s.server + "/webapi/" + (auth.path || "entry.cgi"), { method: "POST", timeout: 15,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form({ api: "SYNO.API.Auth", version: Math.min(auth.maxVersion || 3, 7), method: "login", account: s.user, passwd: s.password,
          enable_device_token: "yes", device_name: "Mirmire", otp_code: code, device_id: code ? "" : s.device }) });
      const d = r.ok && r.json();
      if (!d) throw fail(r);
      if (!d.success) {
        const c = (d.error && d.error.code) || 0;
        if (c === 403) throw fail({ status: 401, code: 403, message: "Type the 6-digit code from your authenticator app" });
        throw fail({ status: 401, code: c, message: SIGN_IN[c] || "DSM refused the sign-in (" + c + ")" });
      }
      const session = { sid: d.data.sid, token: d.data.synotoken || "", device: d.data.device_id || d.data.did || "" };
      write("session", session);
      return session;
    }

    async function call(s, api, method, version, extra) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const session = (attempt === 0 && read("session", null)) || await login(s);
        const r = await http(s.server + "/webapi/entry.cgi?" + form(Object.assign({ api, version: version || 1, method, _sid: session.sid, SynoToken: session.token }, extra)), { timeout: 12 });
        const d = r.ok && r.json();
        if (!d) throw fail(r);
        if (d.success) return d.data || d;
        const c = (d.error && d.error.code) || 0;
        if ((c === 105 || c === 106 || c === 107 || c === 119) && attempt === 0) { write("session", null); continue; }   // the session ran out: sign in again once
        if (c === 105) throw fail({ status: 403, code: c, message: "DSM only shows this to an administrator" });
        throw fail({ status: 500, code: c, message: "DSM answered with error " + c });
      }
    }

    const RAID = { shr: "SHR", shr_without_disk_protect: "SHR", shr_with_1_disk_protect: "SHR", shr_with_2_disk_protect: "SHR-2", basic: "Basic", jbod: "JBOD" };
    function raid(t) { t = String(t || ""); return RAID[t] || t.replace(/^raid_?(\w+)$/i, (m, n) => "RAID " + n.toUpperCase()).replace(/_/g, " "); }
    const WORDS = { normal: "Healthy", degrade: "Degraded", degraded: "Degraded", crashed: "Crashed", warning: "Warning", attention: "Attention", failing: "Failing", critical: "Critical",
      not_use: "Not in use", initialized: "Not in use", sys_partition_normal: "Not in use", repairing: "Repairing", background: "Checking", scrubbing: "Scrubbing" };
    function level(status, bad, fine) {
      status = String(status || "").toLowerCase();
      if (!status) return "unknown";
      if (fine.indexOf(status) >= 0) return "ok";
      return bad.indexOf(status) >= 0 ? "bad" : "warn";
    }
    function word(status) { status = String(status || "").toLowerCase(); return WORDS[status] || status.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()); }

    async function slow(s) {
      const info = await call(s, "SYNO.DSM.Info", "getinfo", 2);
      const st = await call(s, "SYNO.Storage.CGI.Storage", "load_info", 1, { action: "load_info" }).catch((e) => { if (e.status === 403) throw e; return {}; });
      const net = await call(s, "SYNO.DSM.Network", "list", 2).catch(() => null);
      const pools = st.storagePools || [];
      return {
        name: (net && net.hostname) || info.model || "Synology", model: info.model || "", version: info.version_string || "", uptime: Number(info.uptime) || 0,
        temp: info.temperature == null ? null : Number(info.temperature), gpu: null,
        drives: (st.disks || []).map((d) => {
          const smart = String(d.smart_status || "normal").toLowerCase(), free = ["not_use", "initialized", "sys_partition_normal"].indexOf(String(d.status).toLowerCase()) >= 0;
          let status = level(d.status, ["crashed", "failing", "critical"], ["normal", "not_use", "initialized", "sys_partition_normal"]), label = word(d.status);
          if (status === "ok" && smart !== "normal" && smart !== "safe") { status = /fail|crit/.test(smart) ? "bad" : "warn"; label = "S.M.A.R.T. " + word(smart).toLowerCase(); }
          return { name: d.name || d.id, model: [d.vendor, d.model].map((x) => String(x || "").trim()).filter(Boolean).join(" "), size: Number(d.size_total) || 0,
            temp: d.temp == null || d.temp < 0 ? null : Number(d.temp), kind: /nvme/i.test(d.id || "") || /m\.2|nvme/i.test(d.diskType || "") ? "NVMe" : d.isSsd ? "SSD" : "HDD",
            status, label: free && status === "ok" ? "Not in use" : label };
        }),
        pools: (st.volumes || []).map((v) => {
          const pool = pools.find((p) => p.id === v.pool_path);
          return { name: v.num_id != null ? "Volume " + v.num_id : String(v.id || "").replace(/_/g, " "), used: Number(v.size && v.size.used) || 0, total: Number(v.size && v.size.total) || 0,
            raid: raid((pool && pool.device_type) || v.device_type), status: level(v.status, ["crashed"], ["normal", "background", "scrubbing"]), label: word(v.status) };
        }),
      };
    }

    async function fast(s) {
      const u = await call(s, "SYNO.Core.System.Utilization", "get", 1);
      const c = u.cpu || {}, m = u.memory || {}, list = u.network || [];
      const total = (Number(m.total_real) || Number(m.memory_size) || 0) * 1024;
      const percent = m.real_usage != null ? Number(m.real_usage) : total ? 100 - (100 * ((Number(m.avail_real) || 0) + (Number(m.cached) || 0)) * 1024) / total : null;
      const all = list.find((n) => n.device === "total"), ifaces = list.filter((n) => n.device !== "total").map((n) => ({ name: n.device, rx: Number(n.rx) || 0, tx: Number(n.tx) || 0 }));
      return {
        cpu: { usage: Math.min(100, (Number(c.user_load) || 0) + (Number(c.system_load) || 0) + (Number(c.other_load) || 0)), temp: null, cores: 0 },
        mem: { used: percent == null ? 0 : (total * percent) / 100, total, percent },
        net: { rx: all ? Number(all.rx) || 0 : ifaces.reduce((n, i) => n + i.rx, 0), tx: all ? Number(all.tx) || 0 : ifaces.reduce((n, i) => n + i.tx, 0), ifaces },
      };
    }

    return { login, slow, fast };
  })();

  // ------------------------------------------------------------------ TrueNAS. 25.10 and older answer its REST API; 25.04
  // and newer its web socket (JSON-RPC), the only one from 26. Either way the same methods are called: system.info,
  // pool.query, disk.query. The live numbers come from the socket's "reporting.realtime", or over REST from the graphs.
  const TrueNAS = (() => {
    let line = null;   // the open socket: { server, ws, ready, live, call }

    function socketAddress(server) { return server.replace(/^http/i, "ws") + "/api/current"; }
    function reachable(server) {
      return new Promise((done) => {
        let ws;
        try { ws = socket(socketAddress(server)); } catch (e) { done(false); return; }
        const end = (yes) => { clearTimeout(t); try { ws.close(); } catch (e) {} done(yes); };
        const t = setTimeout(() => end(false), 6000);
        ws.onopen = () => end(true);
        ws.onerror = () => end(false);
      });
    }
    function hangUp() { if (line) { try { line.ws.close(); } catch (e) {} line = null; } }

    function connect(s) {
      if (line && line.server === s.server && line.ws.readyState <= 1) return line.ready;
      hangUp();
      const ws = socket(socketAddress(s.server)), calls = {}, me = { server: s.server, ws, live: null, at: 0 };
      let next = 0;
      me.call = (method, params) => new Promise((ok, no) => {
        const id = ++next;
        calls[id] = { ok, no };
        setTimeout(() => { if (calls[id]) { delete calls[id]; no(fail({ error: "TrueNAS didn't answer" })); } }, 12000);
        try { ws.send(JSON.stringify({ jsonrpc: "2.0", id, method, params: params || [] })); } catch (e) { delete calls[id]; no(fail({ error: "The connection closed" })); }
      });
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (m.id != null && calls[m.id]) {
          const c = calls[m.id]; delete calls[m.id];
          if (m.error) c.no(fail({ status: 500, message: (m.error.data && m.error.data.reason) || m.error.message || "TrueNAS answered with an error" })); else c.ok(m.result);
        } else if (m.method === "collection_update" && m.params && m.params.collection === "reporting.realtime" && m.params.fields) { me.live = m.params.fields; me.at = Date.now(); }
      };
      me.ready = new Promise((ok, no) => {
        ws.onopen = async () => {
          try {
            const yes = s.key ? await me.call("auth.login_with_api_key", [s.key]) : await me.call("auth.login", [s.user, s.password]);
            if (!yes) throw fail({ status: 401 });
            await me.call("core.subscribe", ["reporting.realtime"]);
            ok(me);
          } catch (e) { try { ws.close(); } catch (x) {} no(e); }
        };
        ws.onerror = (e) => no(fail({ error: (e && e.error) || "Can't open a connection to TrueNAS" }));
      });
      ws.onclose = () => {
        if (line === me) line = null;
        Object.keys(calls).forEach((id) => { calls[id].no(fail({ error: "The connection closed" })); delete calls[id]; });
      };
      me.ready.catch(() => { if (line === me) line = null; });
      line = me;
      return me.ready;
    }

    /** One of TrueNAS's methods, by its name. Over REST "pool.query" is GET /pool, "system.info" GET /system/info, and [body] a POST. */
    async function call(s, method, params, body) {
      if (s.via === "socket") return (await connect(s)).call(method, params);
      const path = "/api/v2.0/" + method.replace(/\.query$/, "").replace(/\./g, "/");
      const headers = { Authorization: s.key ? "Bearer " + s.key : "Basic " + btoa(unescape(encodeURIComponent(s.user + ":" + s.password))) };
      const r = await http(s.server + path, { method: body ? "POST" : "GET", body, headers, timeout: 12 });
      if (!r.ok) throw fail(r);
      return r.json();
    }

    const BAD = ["FAULTED", "UNAVAIL", "REMOVED", "OFFLINE"];
    function word(status) { status = String(status || ""); return status === "ONLINE" ? "Healthy" : status.charAt(0) + status.slice(1).toLowerCase(); }
    /** Each drive's state, from the pools it's part of: { sda: "ONLINE" }. */
    function members(pools) {
      const out = {};
      const walk = (v) => { if (!v) return; if (v.disk) out[v.disk] = v.status || "ONLINE"; (v.children || []).forEach(walk); };
      pools.forEach((p) => Object.keys(p.topology || {}).forEach((k) => (p.topology[k] || []).forEach(walk)));
      return out;
    }

    async function slow(s) {
      const info = await call(s, "system.info");
      const pools = (await call(s, "pool.query").catch(() => [])) || [];
      const disks = (await call(s, "disk.query").catch(() => [])) || [];
      const temps = (await call(s, "disk.temperatures", [], {}).catch(() => null)) || {};
      const ifaces = s.via === "socket" ? [] : ((await call(s, "interface.query").catch(() => [])) || []);
      const state = members(pools);
      return {
        name: info.hostname || "TrueNAS", model: info.system_product && !/^(to be filled|default string|system product name)/i.test(info.system_product) ? info.system_product : "",
        version: String(info.version || "").replace(/^TrueNAS-/, ""), uptime: Number(info.uptime_seconds) || 0, temp: null, gpu: null,
        cores: info.cores || 0, physmem: Number(info.physmem) || 0,
        ports: ifaces.filter((i) => !i.state || !i.state.link_state || i.state.link_state === "LINK_STATE_UP").map((i) => i.name).slice(0, 4),
        drives: disks.map((d) => {
          const st = state[d.name], t = temps[d.name];
          return { name: d.name, model: d.model || "", size: Number(d.size) || 0, temp: typeof t === "number" ? t : null, kind: /^nvme/.test(d.name) ? "NVMe" : d.type || "",
            status: !st ? "unknown" : st === "ONLINE" ? "ok" : BAD.indexOf(st) >= 0 ? "bad" : "warn", label: st ? word(st) : "Not in a pool" };
        }).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })),
        pools: pools.map((p) => {
          const data = (p.topology && p.topology.data) || [], type = data[0] && data[0].type;
          const status = p.status === "ONLINE" ? (p.healthy === false ? "warn" : "ok") : BAD.indexOf(p.status) >= 0 ? "bad" : "warn";
          return { name: p.name, used: Number(p.allocated) || 0, total: Number(p.size) || 0, raid: type === "DISK" ? "Stripe" : /^RAIDZ/.test(type || "") ? type.replace("RAIDZ", "RAID-Z") : type ? type.charAt(0) + type.slice(1).toLowerCase() : "",
            status, label: p.status === "ONLINE" && p.healthy === false ? "Needs attention" : word(p.status) };
        }),
      };
    }

    function average(list) { list = list.filter((n) => typeof n === "number"); return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null; }

    async function fast(s, base) {
      return s.via === "socket" ? fastSocket(s, base) : fastRest(s, base);
    }

    /** From "reporting.realtime", which TrueNAS sends every two seconds while the socket is open. */
    async function fastSocket(s, base) {
      const me = await connect(s);
      for (let i = 0; i < 25 && !me.live; i++) await new Promise((r) => setTimeout(r, 200));
      const f = me.live;
      if (!f || Date.now() - me.at > 30000) throw fail({ error: "TrueNAS isn't sending its numbers" });
      const c = (f.cpu && (f.cpu.cpu || f.cpu.average)) || {}, m = f.memory || {};
      const total = Number(m.physical_memory_total) || base.physmem, used = m.physical_memory_available != null ? total - Number(m.physical_memory_available) : 0;
      const ifaces = Object.keys(f.interfaces || {}).filter((k) => f.interfaces[k].link_state !== "LINK_STATE_DOWN")
        .map((k) => ({ name: k, rx: Number(f.interfaces[k].received_bytes_rate) || 0, tx: Number(f.interfaces[k].sent_bytes_rate) || 0 }));
      return {
        cpu: { usage: c.usage == null ? null : Number(c.usage), temp: c.temp == null ? null : Number(c.temp), cores: base.cores },
        mem: { used, total, percent: total ? (used / total) * 100 : null },
        net: { rx: ifaces.reduce((n, i) => n + i.rx, 0), tx: ifaces.reduce((n, i) => n + i.tx, 0), ifaces },
      };
    }

    /** From the graphs' last minute: { name: { legend: latest value } }. An interface's graph is named "interface:eth0". */
    async function graphs(s, list) {
      const now = Math.floor(Date.now() / 1000);
      const answer = await call(s, "reporting.netdata_get_data", null, { graphs: list, reporting_query: { start: now - 90, end: now, aggregate: true } });
      const out = {};
      (answer || []).forEach((g) => {
        const rows = g.data || [], legend = g.legend || [], row = {};
        // The newest rows can still be empty: take each value from the newest row that has it.
        legend.forEach((k, i) => { for (let r = rows.length - 1; r >= 0; r--) if (typeof rows[r][i] === "number") { row[k] = rows[r][i]; break; } });
        out[g.name + (g.identifier ? ":" + g.identifier : "")] = row;
      });
      return out;
    }
    async function fastRest(s, base) {
      const g = await graphs(s, [{ name: "cpu" }, { name: "memory" }, { name: "cputemp" }].concat(base.ports.map((p) => ({ name: "interface", identifier: p }))));
      const c = g.cpu || {}, m = g.memory || {}, t = Object.assign({}, g.cputemp);
      delete t.time;
      // 25.04 and newer give the use itself; 24.10 gives where the time went, with what was idle.
      const usage = typeof c.cpu === "number" ? c.cpu : typeof c.idle === "number" ? 100 - c.idle : null;
      const total = base.physmem, available = Object.keys(m).find((k) => /avail/i.test(k));
      // 25.04 and newer: bytes still available. 24.10: megabytes used.
      const used = available ? total - m[available] : typeof m.used === "number" ? m.used * 1048576 : 0;
      // An interface's graph is in kilobits a second, what was sent sometimes below zero.
      const ifaces = base.ports.map((p) => { const i = g["interface:" + p] || {}; return { name: p, rx: Math.abs(i.received || 0) * 125, tx: Math.abs(i.sent || 0) * 125 }; });
      return {
        cpu: { usage: usage == null ? null : Math.max(0, Math.min(100, usage)), temp: average(Object.keys(t).map((k) => t[k])), cores: base.cores },
        mem: { used, total, percent: total && used ? (used / total) * 100 : null },
        net: { rx: ifaces.reduce((n, i) => n + i.rx, 0), tx: ifaces.reduce((n, i) => n + i.tx, 0), ifaces },
      };
    }

    return { call, slow, fast, reachable, hangUp };
  })();

  // ------------------------------------------------------------------ What the widget shows, the same for both.
  /**
   * { at, name, model, version, uptime (seconds), temp (°C, the system's, or null),
   *   cpu: { usage (%), temp, cores }, gpu: { usage, temp, name } | null, mem: { used, total (bytes), percent },
   *   net: { rx, tx (bytes a second), ifaces: [{ name, rx, tx }] },
   *   drives: [{ name, model, size, temp, kind, status: "ok" | "warn" | "bad" | "unknown", label }],
   *   pools: [{ name, used, total, raid, status, label }], storage: { used, total, percent } }, kept for offline.
   */
  let slow = null, samples = null, saved = 0;
  async function load() {
    const s = settings();
    if (!s.server) return null;
    const api = s.kind === "truenas" ? TrueNAS : Synology;
    if (!slow || Date.now() - slow.at > SLOW) { slow = await api.slow(s); slow.at = Date.now(); }
    const data = Object.assign({}, slow, await api.fast(s, slow));
    const total = data.pools.reduce((n, p) => n + (p.total || 0), 0), used = data.pools.reduce((n, p) => n + (p.used || 0), 0);
    data.storage = { used, total, percent: total ? (used / total) * 100 : null };
    data.at = Date.now();
    history().push({ t: data.at, c: round(data.cpu.usage), m: round(data.mem.percent), r: Math.round(data.net.rx || 0), x: Math.round(data.net.tx || 0) });
    while (samples.length > KEEP) samples.shift();
    // Kept for when the server can't be reached; written twice a minute, not with every reading.
    if (Date.now() - saved > 30000) rest(data);
    last = data;
    return data;
  }
  let last = null;
  /** Writes the latest reading and the graph down: when the widget leaves the screen, and now and then while it's on. */
  function rest(data) {
    data = data || last;
    if (!data) return;
    saved = Date.now();
    write("cache", data);
    write("history", samples);
  }
  /** The page left the screen: keep what it has, and close the line to a TrueNAS until it's back. */
  function sleep() { rest(); TrueNAS.hangUp(); }
  function cached() { return read("cache", null); }
  /** [{ t, c: processor %, m: memory %, r: bytes a second down, x: up }], oldest first; readings over ten minutes old are dropped. */
  function history() {
    if (!samples) samples = read("history", []) || [];
    const old = Date.now() - 600000;
    while (samples.length && samples[0].t < old) samples.shift();
    return samples;
  }
  function round(n) { return n == null ? null : Math.round(n * 10) / 10; }

  /** { level: "ok" | "warn" | "bad", text }: the worst of the drives and volumes. */
  function health(data) {
    const all = (data.pools || []).concat(data.drives || []);
    const bad = all.find((x) => x.status === "bad"), warn = all.find((x) => x.status === "warn");
    if (bad) return { level: "bad", text: bad.label || "Failing", what: bad.name };
    if (warn) return { level: "warn", text: warn.label || "Warning", what: warn.name };
    return { level: "ok", text: "Healthy" };
  }

  // ------------------------------------------------------------------ Drawing.
  const ICON_PATHS = {
    down: '<path d="M12 4v14M6 12l6 6 6-6"/>',
    up: '<path d="M12 20V6M6 12l6-6 6 6"/>',
    temp: '<path d="M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0z"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
  };
  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[name] || "") + "</svg>";
  }

  // Small pictures of the parts: drawn here, in their own colors (a green board, gold contacts), whatever the theme.
  const G = "#3f7d5c", GD = "#2f6148", GOLD = "#e4b84a", INK = "#23262e", SLATE = "#4b5066", DEEP = "#2c3040", STEEL = "#b9bdc9", LIGHT = "#e6e9f0", MID = "#8a90a6";
  function fan(cx, cy, r) {
    let blades = "";
    for (let i = 0; i < 6; i++) blades += '<path d="M0 0C' + (r * 0.5).toFixed(1) + " " + (-r * 0.15).toFixed(1) + " " + (r * 0.85).toFixed(1) + " " + (r * 0.1).toFixed(1) + " " + (r * 0.8).toFixed(1) + " " + (r * 0.5).toFixed(1) +
      "C" + (r * 0.5).toFixed(1) + " " + (r * 0.35).toFixed(1) + " " + (r * 0.2).toFixed(1) + " " + (r * 0.25).toFixed(1) + ' 0 0Z" fill="' + MID + '" transform="rotate(' + i * 60 + ')"/>';
    return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + DEEP + '"/><g transform="translate(' + cx + " " + cy + ')">' + blades + '</g><circle cx="' + cx + '" cy="' + cy + '" r="' + (r * 0.26).toFixed(1) + '" fill="' + LIGHT + '"/>';
  }
  function pins(x, y, across, n) {   // a row of gold contacts
    let out = "";
    for (let i = 0; i < n; i++) out += '<rect x="' + (across ? x + i * 3.2 : x) + '" y="' + (across ? y : y + i * 3.2) + '" width="' + (across ? 1.9 : 2.4) + '" height="' + (across ? 2.4 : 1.9) + '" fill="' + GOLD + '"/>';
    return out;
  }
  const ART = {
    cpu: () => '<rect x="5" y="5" width="38" height="38" rx="3" fill="' + G + '"/>' + pins(9.5, 7, true, 10) + pins(9.5, 38.6, true, 10) + pins(7, 9.5, false, 10) + pins(38.6, 9.5, false, 10) +
      '<rect x="12" y="12" width="24" height="24" rx="2.5" fill="' + STEEL + '"/><rect x="15.5" y="15.5" width="17" height="17" rx="1.5" fill="' + LIGHT + '"/><path d="M5 38l5 5H8a3 3 0 0 1-3-3z" fill="' + GOLD + '"/>',
    ram: () => '<path d="M2 14h44v6.5a2 2 0 0 0 0 4V31H2v-6.5a2 2 0 0 0 0-4z" fill="' + G + '"/>' + [6, 13, 20, 29, 36].map((x) => '<rect x="' + x + '" y="17" width="5.5" height="9" rx=".8" fill="' + INK + '"/>').join("") +
      '<rect x="4" y="31" width="19" height="4" fill="' + GOLD + '"/><rect x="25.5" y="31" width="18.5" height="4" fill="' + GOLD + '"/>' +
      [7, 10, 13, 16, 19, 28.5, 31.5, 34.5, 37.5, 40.5].map((x) => '<rect x="' + x + '" y="31" width=".9" height="4" fill="' + GD + '"/>').join(""),
    gpu: () => '<rect x="2" y="8" width="3" height="32" rx="1" fill="' + STEEL + '"/><rect x="5" y="12" width="41" height="22" rx="3" fill="' + SLATE + '"/>' + fan(16.5, 23, 8.5) + fan(35, 23, 8.5) +
      '<rect x="12" y="34" width="18" height="4" fill="' + GOLD + '"/>' + [15, 18, 21, 24, 27].map((x) => '<rect x="' + x + '" y="34" width=".9" height="4" fill="' + SLATE + '"/>').join(""),
    fan: () => '<rect x="5" y="5" width="38" height="38" rx="5" fill="' + SLATE + '"/>' + fan(24, 24, 15.5) + [[9.5, 9.5], [38.5, 9.5], [9.5, 38.5], [38.5, 38.5]].map((c) => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="1.7" fill="' + DEEP + '"/>').join(""),
    hdd: () => '<rect x="8" y="3" width="32" height="42" rx="3.5" fill="' + STEEL + '"/><circle cx="24" cy="19" r="12.5" fill="' + LIGHT + '"/><circle cx="24" cy="19" r="4.2" fill="' + STEEL + '"/><circle cx="24" cy="19" r="1.6" fill="' + LIGHT + '"/>' +
      '<path d="M33.5 30.5 25.5 21" stroke="' + MID + '" stroke-width="3" stroke-linecap="round"/><circle cx="33.5" cy="30.5" r="2.6" fill="' + MID + '"/><rect x="12" y="35.5" width="24" height="6" rx="1.5" fill="' + LIGHT + '"/>' +
      [[11.5, 6.5], [36.5, 6.5]].map((c) => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="1.2" fill="' + MID + '"/>').join(""),
    ssd: () => '<rect x="15" y="2.5" width="18" height="4" fill="' + GOLD + '"/>' + [18, 21, 24, 27, 30].map((x) => '<rect x="' + x + '" y="2.5" width=".9" height="3" fill="' + INK + '"/>').join("") +
      '<rect x="7" y="5" width="34" height="40" rx="3.5" fill="#3a3d4a"/><rect x="12.5" y="12" width="23" height="26" rx="2.5" fill="' + STEEL + '"/><path d="M12.5 30h23v5.5a2.5 2.5 0 0 1-2.5 2.5h-18a2.5 2.5 0 0 1-2.5-2.5z" fill="' + MID + '"/>' +
      [[10.5, 8.5], [37.5, 8.5], [10.5, 41.5], [37.5, 41.5]].map((c) => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="1.1" fill="' + MID + '"/>').join(""),
    nvme: () => '<path d="M2 15h41v18H2v-6.5a2.5 2.5 0 0 0 0-5z" fill="' + G + '"/><rect x="43" y="16" width="3.5" height="16" fill="' + GOLD + '"/>' + [18.5, 21.5, 24.5, 27.5].map((y) => '<rect x="43" y="' + y + '" width="3.5" height=".9" fill="' + GD + '"/>').join("") +
      '<rect x="7" y="18.5" width="19" height="11" rx="2" fill="' + LIGHT + '"/><rect x="9.5" y="21.5" width="9" height="1.6" rx=".8" fill="' + MID + '"/><rect x="9.5" y="24.8" width="13" height="1.6" rx=".8" fill="' + MID + '"/>' +
      '<rect x="28.5" y="18.5" width="6" height="11" rx=".8" fill="' + INK + '"/><rect x="36" y="20" width="5" height="8" rx=".8" fill="' + INK + '"/>',
  };
  /** A picture of a part: "cpu", "ram", "gpu", "fan", "hdd", "ssd" or "nvme". */
  function art(name) { return '<svg class="art" viewBox="0 0 48 48" aria-hidden="true">' + (ART[name] || ART.hdd)() + "</svg>"; }
  /** The small light in front of a drive's or volume's name: green when it's healthy, gold or red when it isn't. */
  const LAMP = '<i class="lamp"></i>';
  function driveArt(d) { return art(d.kind === "NVMe" ? "nvme" : d.kind === "SSD" ? "ssd" : "hdd"); }
  const DIAL_ART = { CPU: "cpu", Memory: "ram", GPU: "gpu", Storage: "hdd", System: "fan" };

  /** The NAS, with a bay for each drive (eight at most), each lit in the color of how that drive is doing. */
  function device(drives, bays) {
    const list = (drives || []).slice(0, 8), n = Math.max(1, list.length || bays || 2);
    const rows = n > 4 ? 2 : 1, per = Math.ceil(n / rows), gap = 2, x0 = 14, y0 = 13, w = 30, h = 36;
    const bw = (w - (per - 1) * gap) / per, bh = (h - (rows - 1) * gap) / rows;
    let out = "";
    for (let i = 0; i < n; i++) {
      const col = i % per, row = Math.floor(i / per), x = x0 + col * (bw + gap), y = y0 + row * (bh + gap), d = list[i];
      out += '<rect class="bay ' + (d ? d.status : "") + '" x="' + x.toFixed(2) + '" y="' + y.toFixed(2) + '" width="' + bw.toFixed(2) + '" height="' + bh.toFixed(2) + '" rx="' + Math.min(2, bw / 3).toFixed(2) + '"/>' +
        '<rect class="slot" x="' + (x + bw * 0.25).toFixed(2) + '" y="' + (y + 2.2).toFixed(2) + '" width="' + (bw * 0.5).toFixed(2) + '" height="1.6" rx=".8"/>';
    }
    return '<svg class="device' + (list.length ? "" : " off") + '" viewBox="0 0 64 64" aria-hidden="true"><rect class="foot" x="14" y="55" width="9" height="4" rx="1.5"/><rect class="foot" x="41" y="55" width="9" height="4" rx="1.5"/>' +
      '<rect class="case" x="7" y="5" width="50" height="52" rx="7"/><rect class="face" x="11" y="10" width="36" height="42" rx="4"/>' + out +
      '<circle class="led" cx="52" cy="14" r="1.9"/><rect class="foot" x="50.4" y="20" width="3.2" height="7" rx="1.6"/></svg>';
  }

  /**
   * A dial for [value] out of o.of (100): the number inside, [label] in the gap at the bottom and [sub] under it. It turns
   * gold from o.warm (75) and red from o.hot (90). o.inner draws a second, thinner dial inside (the small size's memory).
   */
  function ring(value, label, sub, o) {
    o = o || {};
    const of = o.of || 100, has = value != null && isFinite(value), v = has ? Math.max(0, Math.min(of, value)) : 0;
    const R = 42, C = 2 * Math.PI * R, L = C * 0.75, heat = !has ? "" : value >= (o.hot || 90) ? " hot" : value >= (o.warm || 75) ? " warm" : "";
    let svg = '<circle class="track" cx="50" cy="50" r="' + R + '" stroke-width="9" stroke-dasharray="' + L.toFixed(1) + " " + C.toFixed(1) + '" transform="rotate(135 50 50)"/>' +
      '<circle class="arc" cx="50" cy="50" r="' + R + '" stroke-width="9" stroke-dasharray="' + (L * (v / of)).toFixed(1) + " " + C.toFixed(1) + '" transform="rotate(135 50 50)"' + (has && v > 0 ? "" : ' opacity="0"') + "/>";
    if (o.inner !== undefined) {
      const r2 = 30, c2 = 2 * Math.PI * r2, l2 = c2 * 0.75, iv = o.inner == null ? 0 : Math.max(0, Math.min(100, o.inner));
      svg += '<circle class="track" cx="50" cy="50" r="' + r2 + '" stroke-width="5" stroke-dasharray="' + l2.toFixed(1) + " " + c2.toFixed(1) + '" transform="rotate(135 50 50)"/>' +
        '<circle class="arc in" cx="50" cy="50" r="' + r2 + '" stroke-width="5" stroke-dasharray="' + (l2 * (iv / 100)).toFixed(1) + " " + c2.toFixed(1) + '" transform="rotate(135 50 50)"' + (iv > 0 ? "" : ' opacity="0"') + "/>";
    }
    return '<div class="ring' + heat + '"><div class="dial"><svg viewBox="0 0 100 100" aria-hidden="true">' + svg + '</svg><div class="num"' + (o.inner !== undefined ? ' style="font-size:max(.95em, 14px)"' : "") + ">" +
      (has ? Math.round(value) + "<small>" + (o.unit || "%") + "</small>" : "–") + '</div>' + (DIAL_ART[label] ? '<div class="gap">' + art(DIAL_ART[label]) + "</div>" : "") + '</div><div class="what">' + esc(label) + "</div>" + (sub ? '<div class="sub">' + esc(sub) + "</div>" : "") + "</div>";
  }

  /** The graph: "net" draws what came down (filled) and went up; "load" the processor (filled) and memory, out of 100. */
  function spark(list, mode) {
    const load = mode === "load", a = load ? "c" : "r", b = load ? "m" : "x", W = 100, H = 40, n = Math.max(18, list.length);   // the first readings spread out, so there's a graph from the start
    const top = load ? 100 : Math.max(16384, ...list.map((p) => Math.max(p.r || 0, p.x || 0))) * 1.12;
    const pts = (k) => list.map((p, i) => [((n - list.length + i) / (n - 1)) * W, H - 1 - (Math.max(0, p[k] || 0) / top) * (H - 3)]);
    const line = (ps) => ps.map((p, i) => (i ? "L" : "M") + p[0].toFixed(2) + " " + p[1].toFixed(2)).join("");
    let out = '<line class="grid" x1="0" x2="100" y1="13.5" y2="13.5"/><line class="grid" x1="0" x2="100" y1="26.5" y2="26.5"/>';
    if (list.length > 1) {
      const pa = pts(a), pb = pts(b);
      out += '<path class="' + (load ? "cpua" : "rxa") + '" d="' + line(pa) + "L" + pa[pa.length - 1][0].toFixed(2) + " " + H + "L" + pa[0][0].toFixed(2) + " " + H + 'Z"/>' +
        '<path class="' + (load ? "cpu" : "rx") + '" d="' + line(pa) + '"/><path class="' + (load ? "mem" : "tx") + '" d="' + line(pb) + '"/>';
    }
    return '<svg class="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">' + out + "</svg>";
  }

  /** A chip for each drive, [max] at most; the last one then says how many more there are. */
  function driveChips(drives, max) {
    if (!drives.length) return '<div class="none">No drives reported.</div>';
    // When they don't all fit, the ones that need a look come first.
    const rank = { bad: 0, warn: 1 }, sorted = drives.length > max ? drives.slice().sort((a, b) => (rank[a.status] == null ? 2 : rank[a.status]) - (rank[b.status] == null ? 2 : rank[b.status])) : drives;
    const show = drives.length > max ? sorted.slice(0, max - 1) : drives;
    return show.map((d) => '<div class="chip ' + d.status + '"><div class="pic">' + driveArt(d) + '</div><div class="n"><b>' + LAMP + esc(d.name) + "</b><span>" + esc(d.status === "ok" || !d.label ? [d.kind, d.size ? bytes(d.size, true) : ""].filter(Boolean).join(" · ") || d.label || "" : d.label) +
      "</span></div>" + (d.temp != null ? '<div class="t">' + degrees(d.temp) + "</div>" : "") + "</div>").join("") +
      (drives.length > max ? '<div class="chip more">+' + (drives.length - show.length) + " more</div>" : "");
  }
  function poolRows(pools, max) {
    if (!pools.length) return '<div class="none">None reported.</div>';
    return pools.slice(0, max).map((p) => {
      const pct = p.total ? (p.used / p.total) * 100 : 0;
      return '<div class="pool ' + p.status + (pct >= 90 ? " fuller" : pct >= 80 ? " full" : "") + '"><div class="l"><b>' + LAMP + esc(p.name) + '</b><span class="s">' + esc(p.status === "ok" ? p.raid || "" : p.label || "") +
        '</span><span class="u">' + (p.total ? bytes(p.used) + " / " + bytes(p.total) : "") + '</span></div><div class="bar"><i style="width:' + Math.max(1, Math.min(100, pct)).toFixed(1) + '%"></i></div></div>';
    }).join("");
  }

  // ------------------------------------------------------------------ Words.
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  /** Bytes in the units a NAS shows them in (1 TB = 1024 GB); [decimal] for a drive's size as it's sold (1 TB = 1000 GB). */
  function bytes(n, decimal) {
    n = Number(n || 0);
    const k = decimal ? 1000 : 1024, units = ["B", "KB", "MB", "GB", "TB", "PB"];
    let i = 0;
    while (n >= k && i < units.length - 1) { n /= k; i++; }
    return (i === 0 || n >= 100 ? Math.round(n) : n >= 10 ? n.toFixed(1).replace(/\.0$/, "") : n.toFixed(decimal ? 1 : 2).replace(/\.?0+$/, "")) + " " + units[i];
  }
  /** "3.68 / 7.66 GB": two amounts, the unit said once when they share it. */
  function pair(used, total) {
    const a = bytes(used), b = bytes(total), unit = b.slice(b.lastIndexOf(" "));
    return (a.slice(a.lastIndexOf(" ")) === unit ? a.slice(0, a.lastIndexOf(" ")) : a) + " / " + b;
  }
  function rate(n) { return bytes(n) + "/s"; }
  function degrees(c) {
    if (c == null) return "";
    return settings().fahrenheit ? Math.round(c * 9 / 5 + 32) + "°F" : Math.round(c) + "°C";
  }
  function uptime(s) {
    s = Number(s || 0);
    if (!s) return "";
    if (s >= 172800) return Math.floor(s / 86400) + " days";
    if (s >= 3600) return Math.floor(s / 3600) + " h " + Math.floor((s % 3600) / 60) + " min";
    return Math.max(1, Math.floor(s / 60)) + " min";
  }
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    if (!(s >= 0)) return "";
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    return Math.round(s / 86400) + " days ago";
  }
  function host(server) { try { return new URL(server).host; } catch (e) { return server; } }

  return { KINDS, EVERY, settings, saveSettings, forget, normalize, detect, check, load, rest, sleep, cached, history, health, problem,
    icon, art, driveArt, LAMP, device, ring, spark, driveChips, poolRows, esc, bytes, pair, rate, degrees, uptime, ago, host };
})();
