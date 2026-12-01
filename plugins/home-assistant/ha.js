// Home Assistant: what the widget, its options page and its full page share. It uses the Home Assistant connection
// set up in Mirmire's Settings › Home Assistant (mirmire.servers, the "homeassistant" permission): Mirmire signs every
// request in with the token saved there, so this plugin never sees it and needs no sign-in of its own.
"use strict";
const HA = (() => {
  const MAX = 12;

  function read(key, fallback) {
    try { const v = mirmire.storage.get(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  /** { id, name, url } of Mirmire's Home Assistant connection, or null when there's none (or Mirmire is too old). */
  function server() {
    try { return (mirmire.servers && mirmire.servers.list("homeassistant")[0]) || null; } catch (e) { return null; }
  }

  async function api(path, o) {
    const s = server();
    if (!s) { const e = new Error("Home Assistant isn't connected"); e.status = -1; throw e; }
    o = o || {};
    const r = await mirmire.servers.request(s.id, path, { method: o.method || "GET", body: o.body });
    if (!r.ok) {
      const e = new Error(r.status === 401 ? "Mirmire's Home Assistant token doesn't work" : r.status ? "Home Assistant said " + r.status : r.error || "Can't reach Home Assistant");
      e.status = r.status;
      throw e;
    }
    return r.json();
  }

  /** { entities: [entity ids] }: what the widget shows, in order. Empty: a suggested set (see suggest). */
  function settings() { return read("settings", { entities: [] }); }
  function saveSettings(s) { write("settings", s); }

  /** Everything at once, kept for offline: { at, name, version, states: [raw HA states for the chosen entities] }. */
  async function load() {
    const [config, all] = [await api("/api/config").catch(() => null), await api("/api/states")];
    const chosen = pick(all);
    const data = { at: Date.now(), name: (config && config.location_name) || "", version: (config && config.version) || "", states: chosen, count: all.length };
    write("cache", data);
    return data;
  }
  function cached() { return read("cache", null); }
  /** Every entity, for the options page: [{ id, domain, name, state }], sorted by area of use then name. */
  async function everything() { return (await api("/api/states")).filter((e) => DOMAINS[domain(e)]).sort(byKind); }

  function pick(all) {
    const want = settings().entities;
    if (want && want.length) {
      const map = new Map(all.map((e) => [e.entity_id, e]));
      return want.map((id) => map.get(id)).filter(Boolean);
    }
    return suggest(all);
  }
  /** With nothing chosen yet: the weather, a couple of sensors, then lights, switches and the rest people check most. */
  function suggest(all) {
    const by = (d, n, test) => all.filter((e) => domain(e) === d && (!test || test(e))).slice(0, n);
    const sensors = all.filter((e) => domain(e) === "sensor" && /temperature|humidity|power/.test(e.attributes.device_class || "") && !/battery/i.test(e.entity_id));
    return [].concat(by("weather", 1), sensors.slice(0, 2), by("light", 3), by("switch", 1), by("climate", 1), by("lock", 1), by("cover", 1),
      by("media_player", 1, (e) => e.state === "playing"), by("fan", 1)).slice(0, MAX);
  }

  function domain(e) { return e.entity_id.split(".")[0]; }
  const ORDER = ["weather", "sensor", "binary_sensor", "climate", "light", "switch", "fan", "input_boolean", "lock", "cover", "media_player", "vacuum", "scene", "script", "button", "automation", "person"];
  function byKind(a, b) { return ORDER.indexOf(domain(a)) - ORDER.indexOf(domain(b)) || name(a).localeCompare(name(b)); }
  function name(e) { return (e.attributes && e.attributes.friendly_name) || e.entity_id; }

  // ------------------------------------------------------------------ What each kind of entity shows and does.
  const T = (s) => String(s || "").replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
  const toggle = (e) => ({ label: e.state === "on" ? "Turn off" : "Turn on", service: domain(e) + ".toggle" });
  const DOMAINS = {
    light: { icon: "light", active: (e) => e.state === "on", text: (e) => e.state === "on" && e.attributes.brightness ? "On · " + Math.round(e.attributes.brightness / 2.55) + "%" : T(e.state), act: toggle },
    switch: { icon: "switch", active: (e) => e.state === "on", text: (e) => T(e.state), act: toggle },
    input_boolean: { icon: "switch", active: (e) => e.state === "on", text: (e) => T(e.state), act: toggle },
    fan: { icon: "fan", active: (e) => e.state === "on", text: (e) => e.state === "on" && e.attributes.percentage ? "On · " + e.attributes.percentage + "%" : T(e.state), act: toggle },
    automation: { icon: "auto", active: (e) => e.state === "on", text: (e) => e.state === "on" ? "On" : "Off", act: toggle },
    lock: { icon: (e) => e.state === "locked" ? "lock" : "unlock", active: (e) => e.state !== "locked", warn: (e) => e.state === "unlocked",
      text: (e) => T(e.state), act: (e) => e.state === "locked" ? { label: "Unlock", service: "lock.unlock", confirm: true } : { label: "Lock", service: "lock.lock" } },
    cover: { icon: (e) => e.attributes.device_class === "garage" ? "garage" : "cover", active: (e) => e.state === "open" || e.state === "opening",
      text: (e) => T(e.state) + (e.attributes.current_position != null && e.state === "open" ? " · " + e.attributes.current_position + "%" : ""),
      act: (e) => ({ label: e.state === "open" || e.state === "opening" ? "Close" : "Open", service: "cover.toggle", confirm: e.attributes.device_class === "garage" }) },
    climate: { icon: "climate", active: (e) => e.state !== "off",
      text: (e) => [e.attributes.current_temperature != null ? e.attributes.current_temperature + "°" : "", e.attributes.temperature != null ? "→ " + e.attributes.temperature + "°" : "", T(e.attributes.hvac_action || e.state)].filter(Boolean).join(" ") },
    media_player: { icon: "media", active: (e) => e.state === "playing",
      text: (e) => e.state === "playing" || e.state === "paused" ? (e.state === "paused" ? "Paused · " : "") + (e.attributes.media_title || e.attributes.app_name || "Playing") : T(e.state),
      act: (e) => e.state === "playing" ? { label: "Pause", service: "media_player.media_pause" } : e.state === "paused" ? { label: "Play", service: "media_player.media_play" } : null },
    vacuum: { icon: "vacuum", active: (e) => e.state === "cleaning", text: (e) => T(e.state),
      act: (e) => e.state === "cleaning" ? { label: "Send home", service: "vacuum.return_to_base" } : { label: "Start", service: "vacuum.start" } },
    scene: { icon: "scene", active: () => false, text: () => "Scene", act: () => ({ label: "Turn on", service: "scene.turn_on" }) },
    script: { icon: "script", active: (e) => e.state === "on", text: (e) => e.state === "on" ? "Running" : "Script", act: () => ({ label: "Run", service: "script.turn_on" }) },
    button: { icon: "button", active: () => false, text: () => "Button", act: () => ({ label: "Press", service: "button.press" }) },
    sensor: { icon: (e) => SENSOR_ICON[e.attributes.device_class] || "gauge", active: () => false, text: (e) => value(e) },
    binary_sensor: { icon: "dot", active: (e) => e.state === "on", text: (e) => BINARY[e.attributes.device_class] ? BINARY[e.attributes.device_class][e.state === "on" ? 0 : 1] : T(e.state) },
    weather: { icon: (e) => /rain|pour|storm|lightning/.test(e.state) ? "rain" : /cloud|fog/.test(e.state) ? "cloud" : /snow/.test(e.state) ? "snow" : "sun", active: () => false,
      text: (e) => T(e.state.replace("partlycloudy", "partly cloudy").replace("clear-night", "clear")) + (e.attributes.temperature != null ? " · " + e.attributes.temperature + (e.attributes.temperature_unit || "°") : "") },
    person: { icon: "person", active: (e) => e.state === "home", text: (e) => T(e.state === "not_home" ? "away" : e.state) },
  };
  const SENSOR_ICON = { temperature: "climate", humidity: "drop", power: "bolt", energy: "bolt", battery: "battery", carbon_dioxide: "gauge", carbon_monoxide: "gauge" };
  const BINARY = { door: ["Open", "Closed"], window: ["Open", "Closed"], motion: ["Motion", "Clear"], occupancy: ["Occupied", "Clear"], moisture: ["Wet", "Dry"], smoke: ["Smoke", "Clear"] };
  function value(e) {
    const n = Number(e.state), u = e.attributes.unit_of_measurement || "";
    if (e.state === "unknown" || e.state === "unavailable") return T(e.state);
    if (isNaN(n) || e.state === "") return T(e.state);
    return (Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString() + (u ? (u === "%" || u[0] === "°" ? "" : " ") + u : "");
  }

  /** { id, domain, name, text, icon, active, warn, color, action } for one entity. */
  function describe(e) {
    const d = DOMAINS[domain(e)] || { icon: "dot", active: () => false, text: (x) => T(x.state) };
    const pickIcon = typeof d.icon === "function" ? d.icon(e) : d.icon;
    const rgb = domain(e) === "light" && e.state === "on" && e.attributes.rgb_color;
    const unavailable = e.state === "unavailable";
    return { id: e.entity_id, domain: domain(e), name: name(e), text: d.text(e), icon: pickIcon, active: !unavailable && d.active(e), warn: !!(d.warn && d.warn(e)),
      color: rgb ? "rgb(" + rgb.join(",") + ")" : "", action: !unavailable && d.act ? d.act(e) : null };
  }

  /** Runs an entity's action. */
  function run(id, action) {
    const [dom, service] = action.service.split(".");
    return api("/api/services/" + dom + "/" + service, { method: "POST", body: { entity_id: id } });
  }

  // ------------------------------------------------------------------ Icons: simple line drawings in the theme's colors.
  const ICON_PATHS = {
    light: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
    switch: '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="16" cy="12" r="3" fill="currentColor"/>',
    fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10c0-4 1-7 4-7s3 4-2 7M14 12c4 0 7 1 7 4s-4 3-7-2M12 14c0 4-1 7-4 7s-3-4 2-7M10 12c-4 0-7-1-7-4s4-3 7 2"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
    cover: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M4 8h16M4 12h16M4 16h16"/>',
    garage: '<path d="M3 21V9l9-5 9 5v12"/><path d="M7 21v-8h10v8M7 16h10"/>',
    climate: '<path d="M10 14.8V5a2 2 0 0 1 4 0v9.8a4 4 0 1 1-4 0z"/><path d="M12 17.5v-6"/>',
    drop: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 11v2"/><path d="M6 10v4M9 10v4"/>',
    gauge: '<path d="M4 18a8 8 0 1 1 16 0"/><path d="m12 18 4-5"/>',
    media: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    vacuum: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v3"/>',
    scene: '<path d="M12 3l1.8 4.6L18 9l-4.2 1.4L12 15l-1.8-4.6L6 9l4.2-1.4z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    script: '<path d="M7 4.5v15l12-7.5z"/>',
    button: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/>',
    auto: '<path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    cloud: '<path d="M7 18a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A4 4 0 0 1 17 18z"/>',
    rain: '<path d="M7 15a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.4 1.6A4 4 0 0 1 17 15z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>',
    person: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    dot: '<circle cx="12" cy="12" r="5"/>',
  };
  function icon(n) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[n] || ICON_PATHS.dot) + "</svg>";
  }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  function host(url) { try { return new URL(url).host; } catch (e) { return url || ""; } }
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    if (!(s >= 0)) return "";
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    return Math.round(s / 3600) + " h ago";
  }

  return { MAX, server, settings, saveSettings, load, cached, everything, describe, run, icon, esc, host, ago, domain, name };
})();
