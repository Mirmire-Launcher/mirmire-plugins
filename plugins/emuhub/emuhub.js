"use strict";
/* Shared by the widget and its full-screen page: EmuHub's public list of emulators, kept small and kept for offline. */

const EMUHUB = (function () {
  const SITE = "https://getemuhub.app/";
  const API = SITE + "api/public/v1/emulators";
  const KEEP = 24;                    // the newest releases kept on the device
  const FRESH = 6 * 60 * 60 * 1000;   // ask EmuHub again after six hours

  function cached() { try { return JSON.parse(mirmire.storage.get("feed") || "null"); } catch (e) { return null; } }

  /** What the widget shows of one entry; the full list is far more than a plugin may store. */
  function trim(e) {
    return {
      // What it's for: an emulator's console; a frontend or a PC runtime says which of those it is.
      name: e.name, version: e.version || "", platform: e.kind === "Emulator" ? e.platform || (e.consoles || [])[0] || "" : e.kind || "", kind: e.kind || "",
      tagline: String(e.tagline || "").slice(0, 160), price: e.price || "", date: e.last_updated || "",
      // SVG icons don't draw in a widget's <img>; those entries get EmuHub's own mark.
      icon: e.icon_url && !/\.svg(\?|$)/i.test(e.icon_url) ? e.icon_url : "", page: e.emuhub_url,
    };
  }

  function daysSince(date) {
    const then = new Date(date + "T00:00:00"), now = new Date();
    now.setHours(0, 0, 0, 0);
    return Math.round((now - then) / 86400000);
  }

  /** "today", "yesterday", "5 days ago", then the date itself. */
  function age(date) {
    if (!date) return "";
    const d = daysSince(date);
    if (isNaN(d)) return "";
    if (d <= 0) return "today";
    if (d === 1) return "yesterday";
    if (d < 30) return d + " days ago";
    return new Date(date + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  /**
   * The feed: { at, total, week, items: the newest releases, pick: the emulator of the day }.
   * Returns what was kept last time when it's recent or EmuHub can't be reached, and null when there's nothing yet.
   */
  async function load(force) {
    const kept = cached();
    if (kept && !force && Date.now() - kept.at < FRESH) return kept;
    try {
      const r = await fetch(API);
      if (!r.ok) throw new Error("HTTP " + r.status);
      const d = await r.json();
      const all = (d.emulators || []).filter((e) => e.name && String(e.emuhub_url || "").startsWith(SITE));
      const dated = all.filter((e) => e.last_updated).sort((a, b) => b.last_updated.localeCompare(a.last_updated) || a.name.localeCompare(b.name));
      // One emulator a day, the same for everyone that day: a real emulator with something to say about itself.
      const worth = all.filter((e) => e.kind === "Emulator" && e.tagline && e.icon_url).sort((a, b) => a.id.localeCompare(b.id));
      const day = Math.floor(Date.now() / 86400000);
      const feed = {
        at: Date.now(), total: d.total || all.length,
        week: dated.filter((e) => daysSince(e.last_updated) < 7).length,
        items: dated.slice(0, KEEP).map(trim),
        pick: worth.length ? trim(worth[day % worth.length]) : null,
      };
      mirmire.storage.set("feed", JSON.stringify(feed));
      return feed;
    } catch (e) { return kept; }
  }

  /** Installed emulators with a newer version out. Older Mirmire versions don't have mirmire.emulators: none, then. */
  function updates() { try { return (mirmire.emulators && mirmire.emulators.updates()) || []; } catch (e) { return []; } }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  function icon(src) { return '<img class="ic" src="' + esc(src || "icon.png") + '" alt="" onerror="this.onerror=null;this.src=\'icon.png\'">'; }

  return { SITE, cached, load, updates, age, esc, icon };
})();
