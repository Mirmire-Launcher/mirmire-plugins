// Ad blocker: what the widget, its options page and its full page share. Talks to Pi-hole (6, and 5) or AdGuard Home
// through mirmire.http(), which Mirmire makes itself: a server on your own network works without any CORS setup.
"use strict";
const DNS = (() => {
  const KINDS = {
    pihole: { name: "Pi-hole", logo: "pihole.svg" },
    adguard: { name: "AdGuard Home", logo: "adguard.svg" },
  };

  function read(key, fallback) {
    try { const v = mirmire.storage.get(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  /**
   * { kind: "pihole" | "adguard", server, version, legacy, user, password }: legacy is Pi-hole 5's older API. The password
   * (Pi-hole's app password, or AdGuard Home's) stays in this plugin's storage on the device; Pi-hole's session is kept
   * apart, in "sid", and made again when it runs out.
   */
  function settings() { return read("settings", { kind: "", server: "", version: "", legacy: false, user: "", password: "" }); }
  function saveSettings(s) { write("settings", s); write("sid", null); }

  function normalize(address) {
    let a = String(address || "").trim().replace(/\/+$/, "").replace(/\/admin$/, "");
    if (!a) return "";
    if (!/^https?:\/\//i.test(a)) a = "http://" + a;
    try { const u = new URL(a); return u.origin + u.pathname.replace(/\/+$/, ""); } catch (e) { return ""; }
  }

  function fail(r, what) {
    const e = new Error(r.status === 401 || r.status === 403 ? "Wrong password" : r.status ? (what || "The server said") + " " + r.status : r.error || "Can't reach the server");
    e.status = r.status;
    return e;
  }

  // ------------------------------------------------------------------ Which server is it?
  /** { kind, version, legacy, open }: open means it needs no password. Throws when it's neither. */
  async function detect(server) {
    const pi = await mirmire.http(server + "/api/info/login", { timeout: 8 });
    if (!pi.ok && pi.status === 0) throw fail(pi);
    const piInfo = pi.ok && pi.json();
    if (piInfo && "dns" in piInfo) return { kind: "pihole", version: "", legacy: false };
    const ag = await mirmire.http(server + "/control/status", { timeout: 8 });
    if (ag.ok && ag.json() && "protection_enabled" in ag.json()) return { kind: "adguard", version: ag.json().version || "", legacy: false, open: true };
    // /control/ is AdGuard Home's own API: asking for a sign-in there is enough (signing in then confirms it).
    if (ag.status === 401 || ag.status === 403) return { kind: "adguard", version: "", legacy: false };
    const old = await mirmire.http(server + "/admin/api.php?versions", { timeout: 8 });
    const oldInfo = old.ok && old.json();
    if (oldInfo && (oldInfo.core_current || oldInfo.FTL_current)) return { kind: "pihole", version: oldInfo.core_current || "", legacy: true };
    throw new Error("That address answers, but it isn't Pi-hole or AdGuard Home");
  }

  // ------------------------------------------------------------------ Pi-hole 6: a session from the password, sent as X-FTL-SID.
  async function piSession(s, fresh) {
    let sid = fresh ? null : read("sid", null);
    if (sid) return sid;
    const r = await mirmire.http(s.server + "/api/auth", { method: "POST", body: { password: s.password || "" }, timeout: 10 });
    const session = r.json() && r.json().session;
    if (!r.ok || !session || !session.valid) throw fail(r.ok ? { status: 401 } : r);
    sid = session.sid || "";   // no sid: a Pi-hole without a password
    write("sid", sid);
    return sid;
  }
  async function pi(s, path, o) {
    o = o || {};
    for (let attempt = 0; attempt < 2; attempt++) {
      const sid = await piSession(s, attempt > 0);
      const r = await mirmire.http(s.server + path, { method: o.method || "GET", body: o.body, headers: sid ? { "X-FTL-SID": sid } : {}, timeout: 10 });
      if (r.status === 401 && attempt === 0) continue;   // the session ran out: sign in again once
      if (!r.ok) throw fail(r);
      return r.json();
    }
  }
  /** Pi-hole 5: everything is /admin/api.php, with the API token from Settings › API as ?auth=. */
  async function piOld(s, query) {
    const r = await mirmire.http(s.server + "/admin/api.php?" + query + (s.password ? "&auth=" + encodeURIComponent(s.password) : ""), { timeout: 10 });
    const d = r.ok && r.json();
    if (!r.ok) throw fail(r);
    if (Array.isArray(d) && !d.length) throw fail({ status: 401 });   // a wrong token answers []
    return d;
  }

  // ------------------------------------------------------------------ AdGuard Home: the web sign-in, as HTTP Basic.
  async function ag(s, path, o) {
    o = o || {};
    const headers = s.user || s.password ? { Authorization: "Basic " + btoa(unescape(encodeURIComponent((s.user || "") + ":" + (s.password || "")))) } : {};
    const r = await mirmire.http(s.server + path, { method: o.method || "GET", body: o.body, headers, timeout: 10 });
    if (!r.ok) throw fail(r);
    return r.body ? r.json() : null;
  }

  /** Signs in once with what the options page has, to say straight away when the password is wrong. */
  async function check(s) {
    if (s.kind === "adguard") return ag(s, "/control/status").then((d) => ({ version: (d && d.version) || "" }));
    if (s.legacy) return piOld(s, "summaryRaw").then(() => ({ version: s.version }));
    write("sid", null);
    const v = await pi(s, "/api/info/version");
    return { version: (v && v.version && v.version.core && v.version.core.local && v.version.core.local.version) || "" };
  }

  // ------------------------------------------------------------------ What the widget shows, the same for both.
  /**
   * { at, queries, blocked, percent, listed, clients, blocking, pausedUntil, hours: [{ total, blocked }] × 24 (oldest first),
   *   topBlocked: [{ domain, count }], topAllowed: [...], topClients: [{ name, count }] }, kept for offline.
   */
  async function load() {
    const s = settings();
    if (!s.server) return null;
    const data = s.kind === "adguard" ? await loadAdGuard(s) : s.legacy ? await loadPiOld(s) : await loadPi(s);
    data.at = Date.now();
    write("cache", data);
    return data;
  }
  function cached() { return read("cache", null); }

  async function loadPi(s) {
    const sum = await pi(s, "/api/stats/summary");
    const blocking = await pi(s, "/api/dns/blocking");
    const history = await pi(s, "/api/history").catch(() => null);
    const blocked = await pi(s, "/api/stats/top_domains?blocked=true&count=10").catch(() => null);
    const allowed = await pi(s, "/api/stats/top_domains?count=10").catch(() => null);
    const clients = await pi(s, "/api/stats/top_clients?count=8").catch(() => null);
    const q = sum.queries || {};
    return {
      queries: q.total || 0, blocked: q.blocked || 0, percent: q.percent_blocked || 0,
      listed: (sum.gravity && sum.gravity.domains_being_blocked) || 0, clients: (sum.clients && sum.clients.active) || 0,
      blocking: blocking.blocking === "enabled", pausedUntil: blocking.blocking !== "enabled" && blocking.timer ? Date.now() + blocking.timer * 1000 : 0,
      hours: hourly(((history && history.history) || []).map((h) => ({ t: h.timestamp * 1000, total: h.total, blocked: h.blocked }))),
      topBlocked: ((blocked && blocked.domains) || []).map((d) => ({ domain: d.domain, count: d.count })),
      topAllowed: ((allowed && allowed.domains) || []).map((d) => ({ domain: d.domain, count: d.count })),
      topClients: ((clients && clients.clients) || []).map((c) => ({ name: c.name || c.ip, count: c.count })),
    };
  }

  async function loadPiOld(s) {
    const sum = await piOld(s, "summaryRaw");
    const top = await piOld(s, "topItems=10").catch(() => ({}));
    const over = await piOld(s, "overTimeData10mins").catch(() => ({}));
    const list = (o) => Object.keys(o || {}).map((k) => ({ domain: k, count: o[k] }));
    return {
      queries: sum.dns_queries_today || 0, blocked: sum.ads_blocked_today || 0, percent: Number(sum.ads_percentage_today) || 0,
      listed: sum.domains_being_blocked || 0, clients: sum.unique_clients || 0, blocking: sum.status === "enabled", pausedUntil: 0,
      hours: hourly(Object.keys(over.domains_over_time || {}).map((t) => ({ t: Number(t) * 1000, total: over.domains_over_time[t], blocked: (over.ads_over_time || {})[t] || 0 }))),
      topBlocked: list(top.top_ads), topAllowed: list(top.top_queries), topClients: [],
    };
  }

  async function loadAdGuard(s) {
    const status = await ag(s, "/control/status");
    const stats = await ag(s, "/control/stats");
    const filtering = await ag(s, "/control/filtering/status").catch(() => null);
    const pairs = (l) => (l || []).map((o) => { const k = Object.keys(o)[0]; return { domain: k, count: o[k] }; });
    // AdGuard Home's hourly arrays end with the current hour; keep the last 24.
    const total = (stats.dns_queries || []).slice(-24), blocked = (stats.blocked_filtering || []).slice(-24);
    const hours = total.map((n, i) => ({ total: n, blocked: blocked[i] || 0 }));
    while (hours.length < 24) hours.unshift({ total: 0, blocked: 0 });
    const enabled = !!status.protection_enabled;
    return {
      queries: stats.num_dns_queries || 0, blocked: stats.num_blocked_filtering || 0,
      percent: stats.num_dns_queries ? (stats.num_blocked_filtering / stats.num_dns_queries) * 100 : 0,
      listed: filtering ? (filtering.filters || []).filter((f) => f.enabled).reduce((n, f) => n + (f.rules_count || 0), 0) : 0,
      clients: (stats.top_clients || []).length, blocking: enabled,
      pausedUntil: !enabled && status.protection_disabled_duration ? Date.now() + status.protection_disabled_duration : 0,
      hours, topBlocked: pairs(stats.top_blocked_domains).slice(0, 10), topAllowed: pairs(stats.top_queried_domains).slice(0, 10),
      topClients: pairs(stats.top_clients).slice(0, 8).map((c) => ({ name: c.domain, count: c.count })),
      version: status.version,
    };
  }

  /** 24 hourly buckets ending now, from samples of any size (Pi-hole's are 10 minutes). */
  function hourly(samples) {
    const now = Date.now(), hour = 3600000, out = [];
    for (let i = 23; i >= 0; i--) out.push({ total: 0, blocked: 0, start: now - (i + 1) * hour });
    samples.forEach((p) => {
      const back = Math.floor((now - p.t) / hour);
      if (back < 0 || back > 23) return;
      const b = out[23 - back];
      b.total += p.total || 0; b.blocked += p.blocked || 0;
    });
    return out.map((b) => ({ total: b.total, blocked: b.blocked }));
  }

  // ------------------------------------------------------------------ Pausing blocking: for [seconds], for good with
  // Infinity (until it's turned back on), or turned back on with 0.
  async function pause(seconds) {
    const s = settings(), forever = seconds === Infinity;
    if (s.kind === "adguard") {
      await ag(s, "/control/protection", { method: "POST", body: !seconds ? { enabled: true } : forever ? { enabled: false } : { enabled: false, duration: seconds * 1000 } });
    } else if (s.legacy) {
      await piOld(s, !seconds ? "enable" : forever ? "disable" : "disable=" + seconds);
    } else {
      await pi(s, "/api/dns/blocking", { method: "POST", body: { blocking: !seconds, timer: !seconds || forever ? null : seconds } });
    }
  }

  // ------------------------------------------------------------------ Icons, words.
  const ICON_PATHS = {
    queries: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    blocked: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.1 7.5 9.5 4.3-1.4 7.5-4.9 7.5-9.5V6z"/><path d="m9 9 6 6M15 9l-6 6"/>',
    percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    listed: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/>',
    clients: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    pause: '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>',
    play: '<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>',
  };
  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[name] || "") + "</svg>";
  }
  /** 24 bars, queries behind and blocked in front, as an SVG that fills its box. */
  function chart(hours) {
    const max = Math.max(1, ...hours.map((h) => h.total)), w = 100 / hours.length;
    return '<svg class="chart" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">' + hours.map((h, i) => {
      const t = (h.total / max) * 38, b = (h.blocked / max) * 38, x = (i * w + w * 0.15).toFixed(2), bw = (w * 0.7).toFixed(2);
      return (t ? '<rect class="q" x="' + x + '" y="' + (40 - t).toFixed(2) + '" width="' + bw + '" height="' + t.toFixed(2) + '" rx=".6"/>' : '<rect class="z" x="' + x + '" y="39" width="' + bw + '" height="1"/>') +
        (b ? '<rect class="b" x="' + x + '" y="' + (40 - b).toFixed(2) + '" width="' + bw + '" height="' + b.toFixed(2) + '" rx=".6"/>' : "");
    }).join("") + "</svg>";
  }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  function count(n) {
    n = Number(n || 0);
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + "M";
    if (n >= 1e4) return Math.round(n / 1e3) + "k";
    return n.toLocaleString();
  }
  function percent(p) { p = Number(p || 0); return (p >= 10 || p === 0 ? Math.round(p) : p.toFixed(1)) + "%"; }
  function left(until) {
    const s = Math.max(0, Math.round((until - Date.now()) / 1000));
    if (s > 86400) return "";
    return s >= 3600 ? Math.floor(s / 3600) + " h " + Math.round((s % 3600) / 60) + " min" : Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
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

  return { KINDS, settings, saveSettings, normalize, detect, check, load, cached, pause, icon, chart, esc, count, percent, left, ago, host };
})();
