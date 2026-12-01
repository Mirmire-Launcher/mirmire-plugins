// Steam: what the widget, its options page and its full page share. Reads one player's public profile, level, games and
// what they played lately from Steam's Web API (api.steampowered.com), with the player's own Web API key. It only reads.
// Requests go through fetch(), which Mirmire caches, so what loaded once also shows offline.
"use strict";
const STEAM = (() => {
  const API = "https://api.steampowered.com";
  const ART = "https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/";
  const STATES = ["Offline", "Online", "Busy", "Away", "Snooze", "Looking to trade", "Looking to play"];

  function read(key, fallback) {
    try { const v = mirmire.storage.get(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  /** { key (the player's Steam Web API key), id (their SteamID64) }. Kept in this widget's storage; sent only to Steam. */
  function settings() { return read("settings", { key: "", id: "" }); }
  function saveSettings(s) { write("settings", s); }

  function fail(status, text) { const e = new Error(text); e.status = status; return e; }
  async function call(path, params, key) {
    const q = new URLSearchParams(Object.assign({ key: key || settings().key, format: "json" }, params));
    let r;
    try { r = await fetch(API + path + "?" + q); } catch (e) { throw fail(0, "Can't reach Steam"); }
    if (r.status === 401 || r.status === 403) throw fail(r.status, "Check the key");
    if (r.status === 429) throw fail(r.status, "Steam asks to wait a little");
    if (!r.ok) throw fail(r.status, "Steam said " + r.status);
    try { return await r.json(); } catch (e) { throw fail(r.status, "Steam's answer was unreadable"); }
  }

  /**
   * The SteamID64 for what the player typed: a profile address (steamcommunity.com/profiles/7656… or /id/name),
   * a custom name, or the 17-digit id itself.
   */
  async function resolve(text, key) {
    const t = String(text || "").trim().replace(/\/+$/, "");
    const id = t.match(/(?:^|\/profiles\/)(7656\d{13})$/);
    if (id) return id[1];
    const name = (t.match(/\/id\/([^/?#]+)/) || [, t.replace(/^https?:\/\/[^/]+\/?/, "")])[1];
    if (!name || /[\/\s]/.test(name)) throw fail(0, "Type your profile's address, custom name or SteamID64");
    const j = await call("/ISteamUser/ResolveVanityURL/v1/", { vanityurl: name }, key);
    if (!j.response || j.response.success !== 1) throw fail(0, "No Steam profile called " + name);
    return j.response.steamid;
  }

  /** The player's public profile: { id, name, avatar, url, state, playing: { id, name } | null, since, country, open } */
  async function profile(id, key) {
    const j = await call("/ISteamUser/GetPlayerSummaries/v2/", { steamids: id }, key);
    const p = j.response && j.response.players && j.response.players[0];
    if (!p) throw fail(0, "No Steam profile with that id");
    return { id: p.steamid, name: p.personaname, avatar: p.avatarfull || p.avatarmedium || "", url: p.profileurl,
      state: p.personastate || 0, playing: p.gameid ? { id: +p.gameid, name: p.gameextrainfo || "" } : null,
      since: p.timecreated ? p.timecreated * 1000 : 0, country: p.loccountrycode || "", open: p.communityvisibilitystate === 3 };
  }

  /** Every game the player owns: [{ id, name, minutes, last, icon }], or null when their game details are private. */
  async function owned(id) {
    const j = await call("/IPlayerService/GetOwnedGames/v1/", { steamid: id, include_appinfo: 1, include_played_free_games: 1 });
    const r = j.response || {};
    if (r.game_count == null) return null;
    return (r.games || []).map((g) => ({ id: g.appid, name: g.name || "App " + g.appid, minutes: g.playtime_forever || 0,
      last: (g.rtime_last_played || 0) * 1000, icon: g.img_icon_url || "" }));
  }

  /** The level, and how far into it: { level, xp, from, to, badges } (null when Steam won't say). */
  async function level(id) {
    try {
      const r = (await call("/IPlayerService/GetBadges/v1/", { steamid: id })).response || {};
      if (r.player_level == null) throw 0;
      return { level: r.player_level, xp: r.player_xp || 0, from: r.player_xp_needed_current_level || 0,
        to: (r.player_xp || 0) + (r.player_xp_needed_to_level_up || 0), badges: (r.badges || []).length };
    } catch (e) {
      if (e && e.status === 403) throw e;
      try {
        const r = (await call("/IPlayerService/GetSteamLevel/v1/", { steamid: id })).response || {};
        return r.player_level == null ? null : { level: r.player_level, xp: 0, from: 0, to: 0, badges: 0 };
      } catch (e2) { return null; }
    }
  }

  async function recent(id) {
    const r = (await call("/IPlayerService/GetRecentlyPlayedGames/v1/", { steamid: id, count: 10 })).response || {};
    return (r.games || []).map((g) => ({ id: g.appid, name: g.name, two: g.playtime_2weeks || 0, minutes: g.playtime_forever || 0 }));
  }

  async function friends(id) {
    try { return ((await call("/ISteamUser/GetFriendList/v1/", { steamid: id, relationship: "friend" })).friendslist || {}).friends.length; }
    catch (e) { return null; }   // a private friends list answers 401: say nothing rather than "check the key"
  }

  /**
   * What the widget shows, kept in storage so it's there at once and offline: { at, profile, level, friends, games, minutes,
   * unplayed, two (minutes in the last two weeks), recent (up to 6), top (up to 6 most played), private }.
   */
  async function load() {
    const s = settings();
    if (!s.key || !s.id) return null;
    const [p, lv, rec, lib, fr] = await Promise.all([profile(s.id), level(s.id), recent(s.id).catch(() => []), owned(s.id).catch((e) => { if (e.status === 403) throw e; return null; }), friends(s.id)]);
    const games = lib || [];
    const data = { at: Date.now(), profile: p, level: lv, friends: fr, private: lib == null, games: games.length,
      minutes: games.reduce((n, g) => n + g.minutes, 0), unplayed: games.filter((g) => !g.minutes).length,
      two: rec.reduce((n, g) => n + g.two, 0), recent: rec.slice(0, 6),
      top: games.slice().sort((a, b) => b.minutes - a.minutes).filter((g) => g.minutes).slice(0, 6).map((g) => ({ id: g.id, name: g.name, minutes: g.minutes })) };
    write("cache", data);
    return data;
  }
  function cached() { return read("cache", null); }

  // ------------------------------------------------------------------ Pictures and words

  /** A game's picture: "header" (460×215, every game has one), "capsule" (231×87) or "cover" (600×900, most games). */
  function art(id, kind) {
    return ART + id + "/" + (kind === "cover" ? "library_600x900.jpg" : kind === "capsule" ? "capsule_231x87.jpg" : "header.jpg");
  }
  /** An <img> of a game that falls back to its header, then to nothing, when Steam has no picture of that kind. */
  function img(id, kind, cls, lazy) {
    return '<img class="' + (cls || "") + '" src="' + art(id, kind) + '"' + (lazy ? ' loading="lazy"' : "") + ' alt="" onerror="' +
      "if(!this.dataset.f){this.dataset.f=1;this.src='" + art(id, "header") + "'}else{this.style.visibility='hidden'}" + '">';
  }

  /** Steam's level colors change every ten levels; this ring follows the same idea in its own shades. */
  const LEVELS = ["#9b9b9b", "#c02942", "#d95b43", "#e8b923", "#4f9a46", "#4e8ddb", "#7a5bd1", "#c252c9", "#8a4a5d", "#a8895a"];
  function levelColor(n) { return LEVELS[Math.floor((n % 100) / 10)]; }
  function badge(lv, cls) {
    if (!lv) return "";
    return '<div class="lvl ' + (cls || "") + '" style="--lc:' + levelColor(lv.level) + '"><b>' + lv.level + "</b></div>";
  }
  /** How far into the level, 0 to 1. */
  function progress(lv) { return lv && lv.to > lv.from ? Math.max(0, Math.min(1, (lv.xp - lv.from) / (lv.to - lv.from))) : 0; }

  function hours(min) {
    if (!min) return "0 h";
    if (min < 60) return min + " min";
    const h = min / 60;
    return (h < 10 ? h.toFixed(1).replace(/\.0$/, "") : Math.round(h).toLocaleString()) + " h";
  }
  function count(n) { return n == null ? "–" : Number(n).toLocaleString(); }
  function state(p) {
    if (!p) return "";
    if (p.playing) return "Playing " + (p.playing.name || "a game");
    return STATES[p.state] || "Online";
  }
  function ago(t) {
    if (!t) return "never";
    const s = (Date.now() - t) / 1000;
    if (s < 90) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    if (s < 86400 * 30) return Math.round(s / 86400) + (Math.round(s / 86400) === 1 ? " day ago" : " days ago");
    return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }

  /** Steam's mark, drawn in the theme's text color so it reads on light and dark themes alike. */
  function mark(cls) { return '<div class="' + cls + '"><i></i></div>'; }

  function storeUrl(id) { return "https://store.steampowered.com/app/" + id + "/"; }

  return { settings, saveSettings, resolve, profile, owned, load, cached, art, img, badge, levelColor, progress, hours, count, state, ago, esc, mark, storeUrl, STATES };
})();
