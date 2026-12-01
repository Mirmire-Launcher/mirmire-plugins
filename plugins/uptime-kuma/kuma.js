// Uptime Kuma: what the widget, its options page and its full page share. Uptime Kuma has no REST API for this: its own
// pages talk to the server over socket.io, so this does too, through a web socket from mirmire.socket(). It signs in once
// with your user name and password, keeps only the token Uptime Kuma gives back, and only reads.
"use strict";
const KUMA = (() => {
  function read(key, fallback) {
    try { const v = mirmire.storage.get(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  /** { server, user, token, open }: the address, who signed in, and Uptime Kuma's token (never the password). open: no sign-in is needed. */
  function settings() { return read("settings", { server: "", user: "", token: "", open: false }); }
  function saveSettings(s) { write("settings", s); }

  function normalize(address) {
    let a = String(address || "").trim().replace(/\/+$/, "").replace(/\/(dashboard|manage-status-page|settings|status)(\/.*)?$/, "");
    if (!a) return "";
    if (!/^https?:\/\//i.test(a)) a = "http://" + a;
    try { const u = new URL(a); return u.origin + u.pathname.replace(/\/+$/, ""); } catch (e) { return ""; }
  }
  function host(server) { try { return new URL(server).host; } catch (e) { return server || ""; } }

  function fail(message, status) { const e = new Error(message); e.status = status || 0; return e; }

  // ------------------------------------------------------------------ socket.io (Engine.IO 4) over one web socket.
  // "0{…}" opens, we answer "40" to join, "40{…}" says we're in; "2" is a ping, answered "3". "42[event, …args]" is an
  // event, "42<n>[…]" one we send that wants an answer, and "43<n>[…]" is that answer.
  function socket(url) { return mirmire.socket ? mirmire.socket(url, { selfSigned: true }) : new WebSocket(url); }

  /** A connection: { ready, emit(event, ...args) → answer, close() }. onEvent(name, args) hears everything, and ("closed") at the end. */
  function connect(server, onEvent) {
    const ws = socket(server.replace(/^http/i, "ws") + "/socket.io/?EIO=4&transport=websocket");
    const waiting = {};
    let next = 0, over = false, yes, no;
    const ready = new Promise((a, b) => { yes = a; no = b; });
    ready.catch(() => {});
    const timer = setTimeout(() => end("Uptime Kuma didn't answer"), 15000);

    function end(why) {
      if (over) return;
      over = true; clearTimeout(timer);
      const e = fail(why || "The connection closed");
      no(e);
      Object.keys(waiting).forEach((k) => { waiting[k].no(e); delete waiting[k]; });
      try { ws.close(); } catch (x) {}
      onEvent("closed", [e]);
    }
    ws.onmessage = (e) => {
      const m = String(e.data);
      if (m[0] === "0") ws.send("40");
      else if (m === "2") ws.send("3");
      else if (m.startsWith("40")) { clearTimeout(timer); yes(); }
      else if (m.startsWith("44")) end("Uptime Kuma refused the connection");
      else if (m.startsWith("41") || m[0] === "1") end();
      else if (m.startsWith("42") || m.startsWith("43")) {
        const p = /^4([23])(\d*)([\s\S]*)$/.exec(m);
        let args; try { args = JSON.parse(p[3]); } catch (x) { return; }
        if (p[1] === "2") onEvent(args[0], args.slice(1));
        else if (waiting[p[2]]) { clearTimeout(waiting[p[2]].t); waiting[p[2]].yes(args[0]); delete waiting[p[2]]; }
      }
    };
    ws.onerror = (e) => end((e && e.error) || "Can't reach Uptime Kuma");
    ws.onclose = () => end();
    return {
      ready,
      emit(event, ...args) {
        return new Promise((a, b) => {
          if (over) { b(fail("The connection closed")); return; }
          const id = next++;
          // Signing in can wait behind the whole first round of monitors, so allow it time.
          waiting[id] = { yes: a, no: b, t: setTimeout(() => { delete waiting[id]; b(fail("Uptime Kuma didn't answer")); }, 45000) };
          try { ws.send("42" + id + JSON.stringify([event].concat(args))); } catch (e) { delete waiting[id]; b(fail("The connection closed")); }
        });
      },
      close() { end("closed"); },
    };
  }

  const WORDS = { authIncorrectCreds: "Wrong user name or password", authInvalidToken: "Sign in again", authUserInactiveOrDeleted: "That account is turned off",
    "Too frequently, try again later.": "Too many tries: wait a minute", authRateLimitExceeded: "Too many tries: wait a minute",
    // Uptime Kuma 1.23 says it in English.
    "Incorrect username or password.": "Wrong user name or password", "Invalid token.": "Sign in again", "Invalid Token": "Sign in again" };
  function words(msg) { return WORDS[msg] || msg || "Uptime Kuma refused the sign-in"; }

  /**
   * Signs in once from the options page: { token, open }. [code] is the 6 digits of two-factor sign-in, asked for when
   * Uptime Kuma wants them (the error then has need2fa). open: this Uptime Kuma has sign-in turned off.
   */
  function signIn(server, user, password, code) {
    return new Promise((done, failed) => {
      let settled = false, asked = false, wait = 0;
      const finish = (f, v) => { if (!settled) { settled = true; clearTimeout(wait); c.close(); f(v); } };
      // Uptime Kuma 2 says loginRequired; 1.23 says nothing and waits. Either says autoLogin straight away when its
      // sign-in is turned off, so that's waited for a moment first.
      async function login() {
        if (asked || settled) return;
        asked = true;
        try {
          const r = await c.emit("login", { username: user, password, token: code || "" });
          if (r && r.ok && r.token) finish(done, { token: r.token, open: false });
          else if (r && r.tokenRequired) { const e = fail(code ? "That code isn't right" : "Type the 6-digit code from your authenticator app", 401); e.need2fa = true; finish(failed, e); }
          else finish(failed, fail(words(r && r.msg), 401));
        } catch (e) { finish(failed, e); }
      }
      const c = connect(server, (event, args) => {
        if (event === "autoLogin") finish(done, { token: "", open: true });
        else if (event === "closed") finish(failed, fail(String(args[0] && args[0].message || "Can't reach Uptime Kuma")));
        else if (event === "loginRequired") login();
      });
      c.ready.then(() => { wait = setTimeout(login, 1500); }, (e) => finish(failed, e));
    });
  }

  // ------------------------------------------------------------------ Watching: one connection while the page is on screen.
  // Uptime Kuma sends everything once after the sign-in, then each check as it happens.
  const STATUS = { 0: "down", 1: "up", 2: "pending", 3: "maintenance" };
  const KEEP = 100;
  function blank() { return { version: "", monitors: {}, beats: {}, up24: {}, up30: {}, ping: {}, cert: {} }; }
  function time(t) { const d = Date.parse(String(t || "").replace(" ", "T") + (/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? "" : "Z")); return isNaN(d) ? 0 : d; }
  function beat(b) { return { s: b.status, t: time(b.time), p: b.ping == null ? null : b.ping, m: b.msg || "" }; }

  /**
   * Opens the connection and keeps [onChange](snapshot, problem) told. problem is "" while all is well, or a few
   * words. Returns stop(). The last snapshot is kept, so the widget has something to show at once next time.
   */
  function watch(onChange) {
    const s = settings();
    const raw = blank();
    let c = null, stopped = false, signedIn = false, timer = 0, retry = 0;

    function changed() {
      if (timer) return;
      timer = setTimeout(() => { timer = 0; if (stopped) return; const snap = snapshot(raw); write("cache", trim(snap)); onChange(snap, ""); }, 250);
    }
    function problem(words) { if (!stopped) onChange(null, words); }

    function handle(event, a) {
      switch (event) {
        case "info": if (a[0] && a[0].version) raw.version = a[0].version; break;
        case "autoLogin": signedIn = true; retry = 0; break;
        case "monitorList": raw.monitors = a[0] || {}; changed(); break;
        case "updateMonitorIntoList": Object.assign(raw.monitors, a[0] || {}); changed(); break;
        case "deleteMonitorFromList": delete raw.monitors[a[0]]; changed(); break;
        case "heartbeatList": {
          const list = (a[1] || []).map(beat).sort((x, y) => x.t - y.t);
          raw.beats[a[0]] = (a[2] || !raw.beats[a[0]] ? list : raw.beats[a[0]].concat(list)).slice(-KEEP);
          changed(); break;
        }
        case "heartbeat": {
          const b = a[0] || {}, id = b.monitorID;
          (raw.beats[id] = raw.beats[id] || []).push(beat(b));
          if (raw.beats[id].length > KEEP) raw.beats[id].shift();
          changed(); break;
        }
        case "uptime":
          if (a[1] === 24 || a[1] === "24") raw.up24[a[0]] = a[2];
          else if (a[1] === 720 || a[1] === "720") raw.up30[a[0]] = a[2];
          changed(); break;
        case "avgPing": raw.ping[a[0]] = a[1]; changed(); break;
        case "certInfo":
          try { const j = JSON.parse(a[1]); raw.cert[a[0]] = { valid: !!j.valid, days: j.certInfo && j.certInfo.daysRemaining, issuer: j.certInfo && j.certInfo.issuer && (j.certInfo.issuer.O || j.certInfo.issuer.CN) || "" }; }
          catch (e) { /* not JSON: leave it */ }
          changed(); break;
        case "closed":
          if (stopped) break;
          problem(signedIn ? "Reconnecting" : "Offline");
          // Try again, waiting longer each time up to a minute.
          retry = Math.min(60000, (retry || 2500) * 2);
          setTimeout(() => { if (!stopped) open(); }, retry);
          break;
      }
    }
    function open() {
      signedIn = false;
      const line = c = connect(s.server, handle);
      // With sign-in turned off Uptime Kuma just sends everything; otherwise the token goes as soon as we're in.
      if (s.open) return;
      line.ready.then(() => {
        if (!s.token) { problem("Sign in again"); return; }
        line.emit("loginByToken", s.token).then((r) => {
          if (r && r.ok) { signedIn = true; retry = 0; return; }
          problem(words(r && r.msg));
          stop();
        }).catch(() => {});
      }, () => {});
    }
    function stop() { stopped = true; clearTimeout(timer); if (c) c.close(); }

    if (!s.server) { problem("Not set up"); return () => {}; }
    open();
    return stop;
  }

  /** What's shown: { at, version, monitors: [ … ], counts: { up, down, pending, maintenance, paused } }, the worst first. */
  function snapshot(raw) {
    const counts = { up: 0, down: 0, pending: 0, maintenance: 0, paused: 0 };
    const monitors = Object.values(raw.monitors).map((m) => {
      const beats = raw.beats[m.id] || [], last = beats[beats.length - 1];
      const status = !m.active ? "paused" : last ? STATUS[last.s] || "pending" : "pending";
      counts[status]++;
      return {
        id: m.id, name: m.name || "Monitor " + m.id, type: m.type || "", group: m.type === "group", parent: m.parent || null,
        target: m.url && m.url !== "https://" ? m.url : m.hostname ? m.hostname + (m.port ? ":" + m.port : "") : "",
        status, since: since(beats), msg: last ? last.m : "", ping: last ? last.p : null, last: last ? last.t : 0,
        up24: raw.up24[m.id], up30: raw.up30[m.id], avg: raw.ping[m.id], cert: raw.cert[m.id] || null,
        beats: beats.map((b) => [b.s, b.p]),
      };
    });
    const rank = { down: 0, pending: 1, maintenance: 2, up: 3, paused: 4 };
    monitors.sort((a, b) => rank[a.status] - rank[b.status] || a.name.localeCompare(b.name));
    return { at: Date.now(), version: raw.version, monitors, counts };
  }
  /** When the monitor's status last changed, as far as its beats go back. */
  function since(beats) {
    if (!beats.length) return 0;
    const now = beats[beats.length - 1].s;
    let i = beats.length - 1;
    while (i > 0 && beats[i - 1].s === now) i--;
    return i > 0 ? beats[i].t : 0;
  }
  /** The cache keeps fewer beats, so it stays small. */
  function trim(snap) { return Object.assign({}, snap, { monitors: snap.monitors.map((m) => Object.assign({}, m, { beats: m.beats.slice(-40) })) }); }
  function cached() { return read("cache", null); }

  // ------------------------------------------------------------------ Words and pictures.
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  function pct(r) {
    if (r == null) return "–";
    const v = r * 100;
    return (v >= 99.995 ? "100" : v >= 10 ? v.toFixed(v >= 99.9 ? 2 : 1) : v.toFixed(1)) + "%";
  }
  function ms(n) { return n == null ? "–" : Math.round(n) + " ms"; }
  function ago(t) {
    if (!t) return "";
    const s = (Date.now() - t) / 1000;   // the server's clock can run a little ahead of this device's
    if (s < 60) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    return Math.round(s / 86400) + " d ago";
  }
  function forHow(t) {
    const s = (Date.now() - t) / 1000;
    if (!(s >= 0) || !t) return "";
    if (s < 3600) return Math.max(1, Math.round(s / 60)) + " min";
    if (s < 86400) return Math.round(s / 3600) + " h";
    return Math.round(s / 86400) + " d";
  }
  const LABEL = { up: "Up", down: "Down", pending: "Pending", maintenance: "Maintenance", paused: "Paused" };
  const TYPES = { http: "Website", keyword: "Keyword", "json-query": "JSON query", port: "Port", ping: "Ping", dns: "DNS", docker: "Docker", push: "Push",
    group: "Group", steam: "Game server", gamedig: "Game server", mqtt: "MQTT", "real-browser": "Browser", "tailscale-ping": "Tailscale", grpc: "gRPC",
    sqlserver: "SQL Server", postgres: "PostgreSQL", mysql: "MySQL", mongodb: "MongoDB", redis: "Redis", radius: "RADIUS", kafka: "Kafka", snmp: "SNMP", smtp: "SMTP", websocket: "Web socket" };
  function type(t) { return TYPES[t] || (t ? t.charAt(0).toUpperCase() + t.slice(1) : ""); }

  /** The last [n] checks as bars, the newest on the right; empty slots on the left until there are enough. */
  function bars(beats, n) {
    const list = beats.slice(-n), pad = n - list.length;
    return '<span class="beats">' + '<i class="e"></i>'.repeat(pad) + list.map((b) => '<i class="s' + b[0] + '"></i>').join("") + "</span>";
  }

  return { settings, saveSettings, normalize, host, signIn, watch, cached, esc, pct, ms, ago, forHow, type, bars, LABEL };
})();
