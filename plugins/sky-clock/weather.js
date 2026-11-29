"use strict";
/* Shared by the widget and its options page: settings, Open-Meteo and the weather icons. */

const SKY = (function () {
  function load(key, fallback) {
    try { const v = JSON.parse(mirmire.storage.get(key) || "null"); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function save(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  function settings() {
    const s = load("settings", {});
    return {
      cities: Array.isArray(s.cities) ? s.cities.slice(0, 3) : [],   // [{ name, region, lat, lon }]
      unit: s.unit || "auto",       // auto, c, f
      clock: s.clock || "auto",     // auto, 12, 24
      look: s.look || "sky",        // sky, theme
    };
  }
  function saveSettings(s) { save("settings", s); }

  // Fahrenheit where it's the local custom, as Mirmire's own Weather widget does.
  function fahrenheit(s) {
    if (s.unit === "f") return true;
    if (s.unit === "c") return false;
    const region = (navigator.language || "").split("-")[1] || "";
    return ["US", "LR", "MM", "BS", "BZ", "KY", "PW", "FM", "MH"].includes(region.toUpperCase());
  }
  function hour12(s) {
    if (s.clock === "12") return true;
    if (s.clock === "24") return false;
    return new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12 !== false;
  }

  async function search(name) {
    const r = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=" + encodeURIComponent(name));
    if (!r.ok) throw new Error("HTTP " + r.status);
    const d = await r.json();
    return (d.results || []).map((p) => ({
      name: p.name, region: [p.admin1, p.country].filter(Boolean).join(", "),
      lat: Math.round(p.latitude * 1000) / 1000, lon: Math.round(p.longitude * 1000) / 1000,
    }));
  }

  async function forecast(city) {
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + city.lat + "&longitude=" + city.lon +
      "&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,is_day" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset&timezone=auto&forecast_days=5";
    const r = await fetch(url);
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }

  // WMO weather codes, folded into what the sky draws.
  function kind(code) {
    if (code === 0 || code === 1) return "clear";
    if (code === 2) return "partly";
    if (code === 3) return "cloudy";
    if (code === 45 || code === 48) return "fog";
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
    if (code >= 95) return "storm";
    if (code >= 51) return "rain";
    return "cloudy";
  }
  const NAMES = { clear: "Clear", partly: "Partly cloudy", cloudy: "Cloudy", fog: "Fog", rain: "Rain", snow: "Snow", storm: "Thunderstorm" };
  function describe(code) {
    if (code === 1) return "Mostly clear";
    if (code >= 51 && code <= 57) return "Drizzle";
    if (code >= 80 && code <= 82) return "Showers";
    return NAMES[kind(code)];
  }

  // Small line icons, drawn in currentColor.
  const SUN = '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>';
  const MOON = '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>';
  const CLOUD = '<path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0 0 9z"/>';
  const SMALL_CLOUD = '<path d="M9 20h8.5a3.3 3.3 0 0 0 .5-6.6A4.6 4.6 0 0 0 9.2 12 4 4 0 0 0 9 20z"/>';
  function icon(code, day) {
    const k = kind(code);
    let body;
    if (k === "clear") body = day ? SUN : MOON;
    else if (k === "partly") body = (day ? '<g transform="translate(-3 -4) scale(.8)">' + SUN + "</g>" : '<g transform="translate(-3 -4) scale(.8)">' + MOON + "</g>") + SMALL_CLOUD;
    else if (k === "cloudy") body = CLOUD;
    else if (k === "fog") body = '<path d="M4 9h16M6 13h12M4 17h16"/>';
    else if (k === "rain") body = '<g transform="translate(0 -3)">' + CLOUD + '</g><path d="M9 18.5l-1 2.5M13 18.5l-1 2.5M17 18.5l-1 2.5"/>';
    else if (k === "snow") body = '<g transform="translate(0 -3)">' + CLOUD + '</g><path d="M9 19.5h.01M13 21h.01M17 19.5h.01" stroke-width="3"/>';
    else body = '<g transform="translate(0 -3)">' + CLOUD + '</g><path d="M13 15l-2.5 4h3L11 23"/>';
    return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + body + "</svg>";
  }

  return { load, save, settings, saveSettings, fahrenheit, hour12, search, forecast, kind, describe, icon };
})();
