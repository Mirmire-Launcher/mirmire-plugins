"use strict";
/*
 * Shared by the widget, its full page and its options page: the news sources, reading their feeds, keeping the
 * stories small enough for a plugin's storage, finding stories about the player's own games, putting stories about
 * the same thing together, and reading an article for the reader.
 *
 * Feeds are read with fetch(): with the "internet" permission Mirmire makes the request itself, so a feed reads
 * whatever its site's CORS settings, and Mirmire's cache keeps it for offline. Nothing about the player's library
 * leaves the device: matching happens here, against what mirmire.games.all() returns.
 */

const NEWS = (function () {
  // The sources Newsstand comes with. "on" ones are read until the player turns them off. "hue" colors the badge.
  const SOURCES = [
    { id: "te", name: "Time Extension", group: "Retro", url: "https://www.timeextension.com/feeds/latest", site: "timeextension.com", hue: 18, on: true, about: "Retro games, consoles and the people who made them" },
    { id: "rd", name: "Retro Dodo", group: "Retro", url: "https://retrododo.com/feed/", site: "retrododo.com", hue: 152, on: true, about: "Retro gaming news, ROM hacks and handhelds" },
    { id: "rgb", name: "RetroRGB", group: "Retro", url: "https://www.retrorgb.com/feed", site: "retrorgb.com", hue: 280, on: true, about: "Retro video, scalers, CRTs and FPGA" },
    { id: "ach", name: "RetroAchievements", group: "Retro", url: "https://retroachievements.org/rss-news", site: "retroachievements.org", hue: 45, on: true, about: "News and events from RetroAchievements" },
    { id: "had", name: "Hackaday Retrocomputing", group: "Retro", url: "https://hackaday.com/category/retrocomputing/feed/", site: "hackaday.com", hue: 60, on: false, about: "Old computers, new hacks" },
    { id: "rh", name: "Retro Handhelds", group: "Handhelds", url: "https://www.retrohandhelds.gg/rss/", site: "retrohandhelds.gg", hue: 200, on: true, about: "Handheld devices, firmware and launchers" },
    { id: "lr", name: "Libretro", group: "Emulators", url: "https://www.libretro.com/index.php/feed/", site: "libretro.com", hue: 230, on: true, about: "The RetroArch team's own blog" },
    { id: "rarel", name: "RetroArch releases", group: "Emulators", url: "https://github.com/libretro/RetroArch/releases.atom", site: "github.com", hue: 230, on: true, about: "Each new RetroArch version", release: "RetroArch" },
    { id: "dol", name: "Dolphin", group: "Emulators", url: "https://dolphin-emu.org/blog/feeds/", site: "dolphin-emu.org", hue: 190, on: false, about: "Progress reports from the GameCube and Wii emulator" },
    { id: "ppsspp", name: "PPSSPP releases", group: "Emulators", url: "https://github.com/hrydgard/ppsspp/releases.atom", site: "github.com", hue: 30, on: false, about: "Each new PPSSPP version", release: "PPSSPP" },
    { id: "nl", name: "Nintendo Life", group: "Gaming", url: "https://www.nintendolife.com/feeds/latest", site: "nintendolife.com", hue: 0, on: true, about: "Nintendo news, old and new" },
    { id: "ps", name: "Push Square", group: "Gaming", url: "https://www.pushsquare.com/feeds/latest", site: "pushsquare.com", hue: 215, on: false, about: "PlayStation news" },
    { id: "px", name: "Pure Xbox", group: "Gaming", url: "https://www.purexbox.com/feeds/latest", site: "purexbox.com", hue: 120, on: false, about: "Xbox news" },
    { id: "gol", name: "GamingOnLinux", group: "Gaming", url: "https://www.gamingonlinux.com/article_rss.php", site: "gamingonlinux.com", hue: 95, on: false, about: "Linux, Steam Deck and handheld PC gaming" },
    { id: "vgc", name: "VGC", group: "Gaming", url: "https://www.videogameschronicle.com/feed/", site: "videogameschronicle.com", hue: 340, on: false, about: "Video Games Chronicle: games industry news" },
    { id: "eg", name: "Eurogamer", group: "Gaming", url: "https://www.eurogamer.net/feed", site: "eurogamer.net", hue: 205, on: false, about: "News, reviews and features" },
    { id: "pol", name: "Polygon", group: "Gaming", url: "https://www.polygon.com/rss/index.xml", site: "polygon.com", hue: 300, on: false, about: "Games, culture and reviews" },
    { id: "pcg", name: "PC Gamer", group: "Gaming", url: "https://www.pcgamer.com/rss/", site: "pcgamer.com", hue: 355, on: false, about: "PC games and hardware" },
  ];
  const GROUPS = ["Retro", "Handhelds", "Emulators", "Gaming", "Your feeds"];

  const PER_SOURCE = 12;                 // the newest stories kept from each source
  const MAX_AGE = 21 * 86400000;         // and none older than three weeks,
  const SLOW_AGE = 90 * 86400000;        // except a quiet source's last two, up to three months old
  const BUDGET = 30000;                  // characters of stories kept on the device (a plugin has 64,000 in all)
  const FRESH = 30 * 60000;              // read the feeds again after half an hour

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function json(key, fallback) { try { const v = JSON.parse(mirmire.storage.get(key) || "null"); return v == null ? fallback : v; } catch (e) { return fallback; } }
  function put(key, v) { mirmire.storage.set(key, v == null ? null : JSON.stringify(v)); }

  /* ---------- Settings ---------- */

  /** { on: { id: bool }, custom: [{ id, name, url, site }], mute: ["word"] } */
  function settings() {
    const s = json("settings", {});
    return { on: s.on || {}, custom: Array.isArray(s.custom) ? s.custom : [], mute: Array.isArray(s.mute) ? s.mute : [] };
  }
  function saveSettings(s) { put("settings", s); }

  /** Every source, presets and the player's own, with whether it's being read. */
  function sources(s) {
    s = s || settings();
    const own = s.custom.map((c, i) => ({ id: c.id, name: c.name, group: "Your feeds", url: c.url, site: c.site, hue: (i * 67 + 170) % 360, custom: true, on: true, about: c.site }));
    return SOURCES.concat(own).map((src) => Object.assign({}, src, { on: src.id in s.on ? !!s.on[src.id] : src.on }));
  }
  function source(id) { return sources().find((s) => s.id === id) || { id, name: "News", hue: 0, group: "" }; }

  /* ---------- Small helpers ---------- */

  /** A short, stable id for a story, from its link. */
  function hash(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }
  function host(url) { try { return new URL(url).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  /** Pictures must be https: the plugin's page is, and a web view won't show an http picture on it. */
  function https(url) { return /^http:\/\//i.test(url || "") ? "https://" + url.slice(7) : url || ""; }
  function text(html) {
    if (!html) return "";
    const d = new DOMParser().parseFromString("<body>" + html, "text/html");
    // Boxes asking for support or a newsletter come first in some feeds: they aren't the story.
    d.querySelectorAll("script, style, figure, figcaption, [class*=callout], [class*=share], [class*=subscribe], [class*=newsletter]").forEach((e) => e.remove());
    const paragraphs = [...d.querySelectorAll("p")].map((p) => p.textContent.trim()).filter((t) => t.length > 40 && !/^(read the full|the post .* appeared first|continue reading)/i.test(t));
    const t = (paragraphs.length ? paragraphs.join(" ") : d.body.textContent || "").replace(/\s+/g, " ").trim();
    return t.replace(/\s*(Read (more|the full article)|Continue reading|The post .* appeared first on .*)$/i, "").trim();
  }
  function clip(s, n) { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…"; }

  /** "now", "12 min", "3 h", "yesterday", "4 days", then the date. */
  function ago(t) {
    if (!t) return "";
    const m = Math.round((Date.now() - t) / 60000);
    if (m < 1) return "now";
    if (m < 60) return m + " min";
    const h = Math.round(m / 60);
    if (h < 24) return h + " h";
    const d = Math.round(h / 24);
    if (d === 1) return "yesterday";
    if (d < 7) return d + " days";
    return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  function timeout(ms) { const c = new AbortController(); setTimeout(() => c.abort(), ms); return c.signal; }

  /* ---------- Reading feeds ---------- */

  // An element's own name without its prefix ("content:encoded" is "encoded"). A feed read as HTML has its <link>
  // renamed to <xlink>, because HTML's <link> can't hold text.
  function is(c, n) { const ln = c.localName.split(":").pop(); return ln === n || (n === "link" && ln === "xlink"); }
  function child(el, names) {
    for (const n of names) {
      for (const c of el.children) if (is(c, n)) return c;
    }
    return null;
  }
  function all(el, name) { return [...el.children].filter((c) => is(c, name)); }
  function val(el, names) { const c = child(el, names); return c ? c.textContent.trim() : ""; }

  /** The picture a feed gives for an item: an enclosure, Media RSS, or the first picture in its text. */
  function picture(el, html, base) {
    const enc = all(el, "enclosure").find((e) => /^image\//.test(e.getAttribute("type") || "") || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(e.getAttribute("url") || ""));
    if (enc) return enc.getAttribute("url");
    const media = [...el.getElementsByTagName("*")].filter((e) => (is(e, "content") || is(e, "thumbnail")) &&
      (e.prefix === "media" || /mrss/.test(e.namespaceURI || "") || /^media:/.test(e.localName)));
    const big = media.filter((m) => is(m, "content") && (!m.getAttribute("medium") || m.getAttribute("medium") === "image") && m.getAttribute("url"))
      .sort((a, b) => (+b.getAttribute("width") || 0) - (+a.getAttribute("width") || 0))[0];
    if (big) return big.getAttribute("url");
    const thumb = media.find((m) => is(m, "thumbnail") && m.getAttribute("url"));
    // A GitHub release's thumbnail is its author's 30-pixel avatar: no use as a picture.
    if (thumb && !/avatars\.githubusercontent/.test(thumb.getAttribute("url")) && (+thumb.getAttribute("width") || 300) >= 120) return thumb.getAttribute("url");
    const m = /<img[^>]+?(?:data-src|src)=["']([^"']+)["'][^>]*>/i.exec(html || "");
    if (m && !/(feeds\.feedburner|pixel|tracking|gravatar|emoji|1x1)/i.test(m[1])) {
      const w = /width=["']?(\d+)/i.exec(m[0]);
      if (!w || +w[1] >= 100) { try { return new URL(m[1].replace(/&amp;/g, "&"), base).href; } catch (e) { /* not an address */ } }
    }
    return "";
  }

  /**
   * A feed's text as { title, items: [{ title, link, date, html, image, cats, author }] }, or null when it isn't one.
   * Reads RSS 2.0, RSS 1.0 and Atom.
   */
  function parse(xml, base) {
    let d = new DOMParser().parseFromString(xml, "application/xml");
    if (d.getElementsByTagName("parsererror").length) {
      // Some feeds carry HTML entities XML doesn't know. Read it as HTML instead: the tags are the same.
      d = new DOMParser().parseFromString(xml.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (m, s) => esc(s)).replace(/<(\/?)link\b/gi, "<$1xlink"), "text/html");
    }
    const root = d.documentElement;
    const atom = root.localName === "feed" || d.getElementsByTagName("entry").length > 0;
    const nodes = atom ? [...d.getElementsByTagName("entry")] : [...d.getElementsByTagName("item")];
    if (!nodes.length && !/(rss|feed|rdf)$/i.test(root.localName)) return null;
    const head = atom ? d.getElementsByTagName("feed")[0] || root : d.getElementsByTagName("channel")[0];
    const channel = head && child(head, ["title"]);
    const items = nodes.map((el) => {
      let link = "";
      if (atom) {
        const links = all(el, "link");
        const alt = links.find((l) => (l.getAttribute("rel") || "alternate") === "alternate") || links[0];
        link = alt ? alt.getAttribute("href") || alt.textContent.trim() : "";
      } else {
        link = val(el, ["link"]);
        if (!link) { const g = child(el, ["guid"]); if (g && /^https?:/.test(g.textContent.trim())) link = g.textContent.trim(); }
      }
      try { link = new URL(link, base).href; } catch (e) { link = ""; }
      const html = val(el, ["encoded", "content"]) || val(el, ["description", "summary"]);
      const summary = val(el, ["description", "summary"]);
      const date = Date.parse(val(el, ["pubDate", "published", "updated", "date"])) || 0;
      const cats = all(el, "category").map((c) => c.getAttribute("term") || c.textContent.trim()).filter(Boolean);
      return {
        title: (new DOMParser().parseFromString("<body>" + val(el, ["title"]), "text/html").body.textContent || "").replace(/\s+/g, " ").trim(),
        link, date, html, summary, image: picture(el, html, base), cats,
        author: val(el, ["creator", "author"]).replace(/\s+/g, " ").replace(/^.*?\((.*)\)$/, "$1").slice(0, 60),
      };
    }).filter((i) => i.title && /^https?:/.test(i.link));
    return { title: channel ? channel.textContent.trim() : "", items };
  }

  /** Reads one source's feed. Resolves to its stories, or throws. */
  async function read(src) {
    const r = await fetch(src.url, { signal: timeout(20000) });
    if (!r.ok) throw new Error("HTTP " + r.status);
    const feed = parse(await r.text(), src.url);
    if (!feed) throw new Error("not a feed");
    const now = Date.now();
    const byDate = feed.items.slice().sort((a, b) => (b.date || now) - (a.date || now));
    let recent = byDate.filter((i) => !i.date || now - i.date < MAX_AGE);
    if (recent.length < 2) recent = byDate.filter((i) => !i.date || now - i.date < SLOW_AGE).slice(0, Math.max(2, recent.length));
    return recent.slice(0, PER_SOURCE).map((i) => {
      // A release feed's entries are only version numbers: say what they're versions of.
      const title = src.release && !i.title.toLowerCase().includes(src.release.toLowerCase()) ? src.release + " " + i.title : i.title;
      return {
        id: hash(i.link), s: src.id, t: clip(title, 150), u: i.link, d: i.date || now,
        i: https(i.image).slice(0, 300), x: clip(text(i.summary || i.html), 200), c: i.cats.slice(0, 6).join("|").slice(0, 120),
        a: i.author || "",
      };
    });
  }

  function cached() { return json("cache", null); }

  /**
   * The stories: { at, items: [...], failed: { sourceId: "why" } }, newest first. Reads the feeds again when they're
   * older than half an hour (or when [force]), and keeps what it had for a source that can't be reached.
   */
  async function load(force) {
    const kept = cached();
    if (kept && !force && Date.now() - kept.at < FRESH) return kept;
    const s = settings(), on = sources(s).filter((x) => x.on);
    const before = {};
    ((kept && kept.items) || []).forEach((i) => { (before[i.s] = before[i.s] || []).push(i); });
    const failed = {};
    const lists = await Promise.all(on.map((src) => read(src).catch((e) => { failed[src.id] = e.name === "AbortError" ? "timed out" : e.message || "can't be read"; return before[src.id] || []; })));
    const seen = new Set();
    let items = [].concat(...lists).filter((i) => !seen.has(i.id) && seen.add(i.id)).sort((a, b) => b.d - a.d);
    // Keep within the plugin's storage: drop summaries of the oldest stories first, then the oldest stories.
    const size = () => JSON.stringify(items).length;
    for (let k = items.length - 1; size() > BUDGET && k >= 0; k--) { items[k].x = ""; items[k].a = ""; items[k].c = ""; }
    while (size() > BUDGET && items.length) items.pop();
    // Nothing could be reached: that isn't "no news", and isn't fresh either, so the next look tries again.
    const none = on.length > 0 && Object.keys(failed).length === on.length;
    if (none && !items.length) throw new Error("Can't reach the news");
    const out = { at: none ? (kept && kept.at) || 0 : Date.now(), items, failed };
    put("cache", out);
    return out;
  }

  /* ---------- What the player has read and saved ---------- */

  function readIds() { return new Set(json("read", [])); }
  function markRead(ids) {
    const list = json("read", []), have = new Set(list);
    [].concat(ids).forEach((id) => { if (!have.has(id)) { list.push(id); have.add(id); } });
    put("read", list.slice(-500));
  }
  function saved() { return json("saved", []); }
  function isSaved(id) { return saved().some((x) => x.id === id); }
  function toggleSave(story) {
    let list = saved();
    if (list.some((x) => x.id === story.id)) list = list.filter((x) => x.id !== story.id);
    else list.unshift(Object.assign({}, story, { x: clip(story.x, 160) }));
    put("saved", list.slice(0, 20));
    return list.some((x) => x.id === story.id);
  }

  /** Whether a story is muted by one of the player's words. */
  function muted(story, words) {
    if (!words.length) return false;
    const t = (story.t + " " + story.c).toLowerCase();
    return words.some((w) => w && t.includes(w.toLowerCase()));
  }

  /* ---------- Finding stories about the player's games ---------- */

  // Words that are titles of games but also everyday words in headlines; never matched alone.
  const COMMON = new Set(("a about after again all alone also an and another any are around art as at away back bad ball " +
    "baseball basketball battle be beat best better big black blue bomb bowling boxing boy bros brothers but by call can " +
    "card cards case castle champion championship chess city classic collection complete control cool cross crash cup " +
    "dark day dead deadly deluxe demo destiny diamond double down dragon dream drive dx edition edge empire end entertainment " +
    "escape evil extreme fall fantasy fear fight fighter fighting final fire first fishing flight football for force forever " +
    "from fun galaxy game games gear get ghost girl go gold golf good gp grand great hard heart hero heroes high home horse " +
    "hot house hunter ice in inside into island jam journey jump just kart kid king kingdom knight land last legacy legend " +
    "legends life light line little live lost love mad man master max mega metal mini mission monster moon more mr ms my " +
    "night ninja no not now of off on one online out over pack party path pinball planet plus pocket power prey pro puzzle " +
    "quest race racer racing rage rally real red remastered remake return rise road robot rock royal run runner rush " +
    "saga school sea season secret shadow shift shooter shot sky soccer soldier soul space special speed spirit sports " +
    "star stars station story street strike strikers super survival sword tales team tennis tetris the then time to " +
    "top tournament tower town trilogy turbo ultimate ultra under up us vs war warrior warriors wars way we what white " +
    "wild will wings with world worlds x year you zero 2d 3d hd ii iii iv vi vii viii ix xi xii " +
    "adventure adventures arcade attack blast chronicle chronicles crisis dash dawn fury hunters origins returns revenge " +
    "revolution generations unleashed zone wrestling heroes tales anniversary definitive remaster directors cut " +
    "nintendo sega sony capcom konami atari namco bandai taito snk square enix disney marvel lego ea activision ubisoft " +
    "retro handheld console switch playstation xbox steam deck review news update version enhanced physical digital " +
    "port hack rom mode award collectors bundle remix hits test demo sample untitled homebrew beta prototype proto " +
    "launcher frontend firmware emulator").split(" "));
  COMMON.delete("tetris");   // a title before it's a word

  const FILLER = new Set("the of and to a an in on at vs for".split(" "));
  const ROMAN = { ii: "2", iii: "3", iv: "4", v: "5", vi: "6", vii: "7", viii: "8", ix: "9", x: "10", xi: "11", xii: "12", xiii: "13" };

  function norm(s) {
    return String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, " ").trim();
  }
  /** A library title without its region and dump tags, "Legend of Zelda, The" turned around. */
  function clean(title) {
    let t = String(title || "").replace(/\s*[([][^)\]]*[)\]]/g, "").replace(/\s+/g, " ").trim();
    const m = /^(.*), (The|A|An)(\b.*)$/i.exec(t);
    if (m) t = m[2] + " " + m[1] + m[3];
    return t;
  }

  // Consoles, as headlines name them. Keyed by Mirmire's own console ids; a console's own name works too.
  const CONSOLE_NAMES = {
    nes: ["nes", "famicom"], snes: ["snes", "super nintendo", "super famicom"], n64: ["n64", "nintendo 64"],
    gb: ["game boy"], gbc: ["game boy color"], gba: ["game boy advance", "gba"], nds: ["nintendo ds"], n3ds: ["3ds", "nintendo 3ds"],
    gc: ["gamecube"], wii: ["wii"], wiiu: ["wii u"], switch: ["nintendo switch"], virtualboy: ["virtual boy"],
    mastersystem: ["master system"], megadrive: ["mega drive", "genesis", "sega genesis"], gamegear: ["game gear"], sega32x: ["32x"],
    segacd: ["sega cd", "mega cd"], saturn: ["saturn", "sega saturn"], dreamcast: ["dreamcast"],
    pcengine: ["pc engine", "turbografx", "turbografx 16"], ngp: ["neo geo pocket"], ngpc: ["neo geo pocket color"], neogeo: ["neo geo"],
    wonderswan: ["wonderswan"], wonderswancolor: ["wonderswan color"], psx: ["ps1", "psx", "ps one", "original playstation"], ps2: ["ps2", "playstation 2"],
    ps3: ["ps3", "playstation 3"], psp: ["psp"], psvita: ["vita", "ps vita", "playstation vita"], atari2600: ["atari 2600"],
    atari7800: ["atari 7800"], atarilynx: ["atari lynx", "lynx"], xbox: ["original xbox"], xbox360: ["xbox 360"], dos: ["ms dos"],
  };
  // Consoles whose own name, said alone, is mostly about the newest machine of that name: only their other names count.
  const ONLY_OTHER_NAMES = new Set(["psx", "xbox"]);
  // Names that mean a newer machine when a number follows: "PlayStation 5" isn't the PlayStation.
  const NUMBERED = new Set(["playstation", "xbox", "nintendo switch", "wii", "game boy"]);

  let index = null;

  /** Keys (normalized phrases) for the player's games and consoles. Built once per page. */
  function library() {
    if (index) return index;
    index = { keys: new Map(), longest: 1, consoles: new Map(), games: 0 };
    let games = [], systems = [];
    try { games = (mirmire.games && mirmire.games.all()) || []; } catch (e) { games = []; }
    try { systems = (mirmire.systems && mirmire.systems.all()) || []; } catch (e) { systems = []; }
    index.games = games.length;
    const add = (key, entry) => {
      if (!key || key.length < 4) return;
      const words = key.split(" ");
      if (words.length === 1 && (COMMON.has(key) || /^\d+$/.test(key))) return;
      if (words.every((w) => FILLER.has(w) || /^\d+$/.test(w))) return;
      const had = index.keys.get(key);
      if (had) { if (had.series === entry.series) { if (had.ids.length < 40 && !had.ids.includes(entry.ids[0])) had.ids.push(...entry.ids); } return; }
      index.keys.set(key, { label: entry.label, ids: entry.ids.slice(), series: entry.series });
      index.longest = Math.max(index.longest, words.length);
    };
    // Words and word pairs that start more than one title are a series: "Zelda", "Mega Man", "Castlevania".
    const words = new Map(), pairs = new Map();
    const shown = (t) => clean(t).replace(/\s*[:\-–—]\s.*$/, "");
    games.forEach((g) => {
      const title = clean(g.title);
      if (!title) return;
      const full = norm(title);
      const base = norm(title.replace(/\s*[:\-–—]\s.*$/, ""));
      const entry = { label: shown(g.title) || title, ids: [g.id] };
      // A subtitle that names the game on its own: "Ocarina of Time", "Symphony of the Night", "San Andreas".
      const sub = /\s[:\-–—]\s(.+)$/.exec(title.replace(/:\s/, " : "));
      if (sub) {
        const k = norm(sub[1]), sw = k.split(" ");
        if (sw.length >= 2 && !sw.every((w) => COMMON.has(w) || FILLER.has(w) || /^\d+$/.test(w))) add(k, { label: sub[1].trim(), ids: [g.id] });
      }
      for (const k of new Set([full, base, full.replace(/^the /, ""), base.replace(/^the /, "")])) {
        add(k, entry);
        // Final Fantasy VII and Final Fantasy 7.
        const r = k.replace(/ (ii|iii|iv|v|vi|vii|viii|ix|x|xi|xii|xiii)$/, (m, n) => " " + ROMAN[n]);
        if (r !== k) add(r, entry);
      }
      const ws = base.split(" ").filter(Boolean), seenW = new Set(), seenP = new Set();
      const original = shown(g.title).split(/\s+/);
      ws.forEach((w, i) => {
        if (w.length >= 4 && !COMMON.has(w) && !/^\d+$/.test(w) && !seenW.has(w)) {
          seenW.add(w);
          const o = words.get(w) || { n: 0, ids: [], label: original.find((x) => norm(x) === w) || w };
          o.n++; if (o.ids.length < 40) o.ids.push(g.id); words.set(w, o);
        }
        if (i + 1 < ws.length) {
          const p = w + " " + ws[i + 1];
          if (!seenP.has(p) && !FILLER.has(w) && !FILLER.has(ws[i + 1]) && !/\d/.test(p)) {
            seenP.add(p);
            const o = pairs.get(p) || { n: 0, ids: [], label: p.replace(/\b\w/g, (c) => c.toUpperCase()) };
            o.n++; if (o.ids.length < 40) o.ids.push(g.id); pairs.set(p, o);
          }
        }
      });
    });
    pairs.forEach((o, p) => { if (o.n >= 2 && !index.keys.has(p)) add(p, { label: o.label, ids: o.ids, series: true }); });
    words.forEach((o, w) => { if (o.n >= 2 && !index.keys.has(w)) add(w, { label: o.label, ids: o.ids, series: true }); });
    systems.forEach((s) => {
      const own = ONLY_OTHER_NAMES.has(s.id) ? [] : [norm(s.name)].concat((s.name || "").split("/").map(norm));
      const names = new Set(own.concat(CONSOLE_NAMES[s.id] || []));
      names.forEach((n) => { if (n && n.length >= 3) index.consoles.set(n, { id: s.id, name: s.name.split(" / ")[0] }); });
    });
    return index;
  }

  /**
   * What a story is about from the player's library: { games: [{ label, ids }], consoles: [{ id, name }] }.
   * Reads the headline and the feed's own tags, not the summary, so a passing mention doesn't count.
   */
  function about(story) {
    const lib = library();
    const out = { games: [], consoles: [] };
    if (!lib.keys.size && !lib.consoles.size) return out;
    const raw = story.t + " | " + String(story.c || "").replace(/\|/g, " | ");
    const ws = norm(raw.replace(/\|/g, " zzbreakzz ")).split(" ");
    // Words written as names (capitalized), for single-word matches: "Metroid" is a game, "control" is a word.
    const named = new Set(raw.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").split(/[^A-Za-z0-9']+/).filter((w) => /^[A-Z0-9]/.test(w)).map(norm));
    const labels = new Set(), consoleIds = new Set();
    for (let i = 0; i < ws.length; i++) {
      for (let n = Math.min(lib.longest, ws.length - i); n >= 1; n--) {
        const phrase = ws.slice(i, i + n).join(" ");
        if (phrase.includes("zzbreakzz")) continue;
        const hit = lib.keys.get(phrase);
        if (hit && !labels.has(hit.label)) {
          // A single word must be written as a name in the headline (capitalized), not as an ordinary word.
          if (n === 1 && !named.has(phrase)) continue;
          labels.add(hit.label);
          out.games.push({ label: hit.label, ids: hit.ids, series: !!hit.series });
          i += n - 1;
          break;
        }
        const c = lib.consoles.get(phrase);
        if (c && !consoleIds.has(c.id)) {
          const next = ws[i + n] || "";
          if (NUMBERED.has(phrase) && /^\d|^(portable|vita|one|series|pro|lite|oled|u)$/.test(next)) continue;
          consoleIds.add(c.id);
          out.consoles.push(c);
          i += n - 1;
          break;
        }
      }
    }
    // A whole title beats a series word: "Super Metroid" rather than "Metroid" too.
    out.games.sort((a, b) => (a.series ? 1 : 0) - (b.series ? 1 : 0));
    return out;
  }

  /* ---------- Stories about the same thing ---------- */

  const STOP = new Set("the a an and or of to in on for with at by from is are was were be its it this that new now has have how why what who you your our out up as after over into more first just will can gets get first says report".split(" "));
  function tokens(t) { return new Set(norm(t).split(" ").filter((w) => (w.length > 2 || /\d/.test(w)) && !STOP.has(w))); }

  /**
   * The stories put together when several sources tell the same news: [{ lead, also: [story...] }], newest first.
   * Two headlines are the same story when most of the shorter one's words are in the other, within three days.
   */
  function cluster(items) {
    const groups = [];
    const tok = items.map((i) => tokens(i.t));
    const used = new Array(items.length).fill(false);
    for (let a = 0; a < items.length; a++) {
      if (used[a]) continue;
      used[a] = true;
      const g = [items[a]];
      for (let b = a + 1; b < items.length; b++) {
        if (used[b] || g.some((x) => x.s === items[b].s) || Math.abs(items[a].d - items[b].d) > 3 * 86400000) continue;
        const A = tok[a], B = tok[b];
        let both = 0;
        B.forEach((w) => { if (A.has(w)) both++; });
        if (both >= 3 && both / Math.min(A.size, B.size) >= 0.6) { used[b] = true; g.push(items[b]); }
      }
      // The lead is the one with a picture and the most to say.
      g.sort((x, y) => (y.i ? 1 : 0) - (x.i ? 1 : 0) || (y.x || "").length - (x.x || "").length);
      groups.push({ lead: g[0], also: g.slice(1), d: Math.max(...g.map((x) => x.d)) });
    }
    return groups.sort((x, y) => y.d - x.d);
  }

  /**
   * Everything the pages draw: the stories the player reads (not muted, from sources that are on), put together,
   * each with what it's about from their library.
   */
  function stories(cache) {
    const s = settings(), on = new Set(sources(s).filter((x) => x.on).map((x) => x.id));
    const items = ((cache && cache.items) || []).filter((i) => on.has(i.s) && !muted(i, s.mute));
    return cluster(items).map((g) => Object.assign(g, { about: about(g.lead), aboutAlso: g.also.map(about) }))
      .map((g) => { g.aboutAlso.forEach((a) => a.games.forEach((x) => { if (!g.about.games.some((y) => y.label === x.label)) g.about.games.push(x); })); return g; });
  }

  /* ---------- The reader ---------- */

  const KEEP = { P: "p", H1: "h2", H2: "h2", H3: "h3", H4: "h4", H5: "h4", BLOCKQUOTE: "blockquote", UL: "ul", OL: "ol", LI: "li", PRE: "pre",
    CODE: "code", EM: "em", I: "em", STRONG: "strong", B: "strong", BR: "br", FIGURE: "figure", FIGCAPTION: "figcaption", IMG: "img", A: "a",
    TABLE: "table", THEAD: "thead", TBODY: "tbody", TR: "tr", TD: "td", TH: "th", HR: "hr", SUP: "sup", SUB: "sub",
    DIV: "div", SECTION: "div", ARTICLE: "div" };
  const DROP = "script, style, noscript, nav, aside, footer, header, form, button, input, select, textarea, svg, canvas, object, embed, " +
    "[class*=share], [class*=social], [class*=related], [class*=newsletter], [class*=subscribe], [class*=comment], [class*=advert], " +
    "[class*=promo], [class*=sidebar], [class*=breadcrumb], [class*=author-bio], [class*=callout], [id*=comment], [aria-hidden=true], [hidden]";
  const BODIES = ["[itemprop=articleBody]", ".markdown-body", ".entry-content", ".post-content", ".article-content", ".article-body",
    ".article__body", ".body-text", ".content-body", ".post-body", ".gh-content", ".story-body", "article .content", "article", "main"];

  /** Removes a page's clutter (menus, sharing, comments), but never something that holds the article's paragraphs. */
  function prune(d) {
    d.querySelectorAll(DROP).forEach((e) => {
      if (e === d.body || e === d.documentElement || !e.isConnected) return;
      if (/^(script|style|noscript|svg)$/i.test(e.tagName) || !e.querySelector("p ~ p ~ p")) e.remove();
    });
    d.querySelectorAll("div, ul, span").forEach((e) => { if (e.isConnected && e.textContent.length < 120 && SHARE.test(e.textContent.replace(/\s+/g, " ").trim())) e.remove(); });
  }

  function lazySrc(img, base) {
    let src = img.getAttribute("data-src") || img.getAttribute("data-lazy-src") || img.getAttribute("data-original") || "";
    const set = img.getAttribute("data-srcset") || img.getAttribute("srcset") || "";
    if (!src && set) {
      // The largest picture of a srcset, up to about the screen's width.
      const opts = set.split(",").map((x) => x.trim().split(/\s+/)).map((p) => ({ u: p[0], w: parseInt(p[1]) || 0 })).filter((p) => p.u);
      const fit = opts.filter((p) => p.w <= 1400).sort((a, b) => b.w - a.w)[0] || opts[0];
      if (fit) src = fit.u;
    }
    src = src || img.getAttribute("src") || "";
    if (!src || /^data:/.test(src)) return "";
    try { return https(new URL(src, base).href); } catch (e) { return ""; }
  }

  /** A clean copy of [root]: only text, headings, lists, quotes, tables and pictures, nothing that runs or links away. */
  function sanitize(root, base, doc) {
    function walk(node, into) {
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 3) { into.appendChild(doc.createTextNode(n.textContent)); continue; }
        if (n.nodeType !== 1) continue;
        if (n.tagName === "IFRAME") {
          const src = n.getAttribute("src") || n.getAttribute("data-src") || "";
          if (/youtube|vimeo|twitch/.test(src)) { const p = doc.createElement("p"); p.className = "embed"; p.textContent = "A video is here on the original page."; into.appendChild(p); }
          continue;
        }
        const tag = KEEP[n.tagName];
        if (!tag) { walk(n, into); continue; }
        if (tag === "img") {
          const src = lazySrc(n, base), w = parseInt(n.getAttribute("width")) || 0;
          if (!src || (w && w < 80) || /(pixel|tracking|gravatar|avatar|emoji|logo|icon)/i.test(src)) continue;
          const img = doc.createElement("img");
          img.src = src; img.alt = ""; img.loading = "lazy";
          into.appendChild(img);
          continue;
        }
        const el = doc.createElement(tag);
        if (tag === "a") { const s = doc.createElement("span"); s.className = "link"; walk(n, s); into.appendChild(s); continue; }
        walk(n, el);
        if ((tag === "p" || tag === "li" || /^h/.test(tag)) && !el.textContent.trim() && !el.querySelector("img")) continue;
        into.appendChild(el);
      }
    }
    const out = doc.createElement("div");
    walk(root, out);
    return out;
  }

  // Lines that come with an article but aren't it: share bars, picture credits, "Read more" and support asks.
  const SHARE = /^((facebook|x|twitter|reddit|pinterest|flipboard|email|e-mail|whatsapp|bluesky|threads|linkedin|copy link|follow us|share( this)?|print)[\s,|·]*)+$/i;
  const JUNK = /^(image|credit|photo|picture|source)\s*:|^(liked it\?|advertisement|read (more|story|next|the full article)|see also|related( articles| stories)?:?|sign up|subscribe|you may also like|more from|mentioned in this article|topics$)|^(updated|published|posted)( on)? \w{3,9}\.? \d{1,2},? \d{4}$/i;

  /** Takes link lists (tags, related stories) and the lines above out of a clean article. */
  function tidy(root) {
    const ratio = (el) => {
      const t = el.textContent.trim().length || 1;
      let l = 0;
      el.querySelectorAll(".link").forEach((a) => { l += a.textContent.trim().length; });
      return l / t;
    };
    // The article isn't in a document yet, so "still there" is whether it's still inside [root].
    root.querySelectorAll("div, ul, ol, p, h2, h3, h4, li, blockquote").forEach((el) => {
      if (!root.contains(el)) return;
      const t = el.textContent.replace(/\s+/g, " ").trim();
      if (!t) { if (el.tagName === "DIV" && !el.querySelector("img")) el.remove(); return; }
      const r = ratio(el);
      // A block that's mostly links and has no real paragraph of its own is a list of other stories or tags.
      const prose = () => [...el.querySelectorAll("p")].some((p) => p.textContent.trim().length > 80 && ratio(p) < 0.5);
      if ((/^(UL|OL)$/.test(el.tagName) && r > 0.7) || (el.tagName === "DIV" && r > 0.55 && !prose()) ||
          (t.length < 160 && r > 0.8 && !/^H/.test(el.tagName)) || (t.length < 160 && (JUNK.test(t) || SHARE.test(t)))) el.remove();
    });
    // Words left loose by a removed bar, such as "Facebook X Reddit" at the top.
    [...root.childNodes].forEach((n) => { if (n.nodeType === 3 && SHARE.test(n.textContent.trim())) n.remove(); });
    while (root.lastElementChild && /^(H2|H3|H4|HR)$/.test(root.lastElementChild.tagName)) root.lastElementChild.remove();
  }

  /** The element holding most of a page's paragraphs: what a page without a known article element calls its text. */
  function densest(d) {
    let best = null, score = 0;
    d.querySelectorAll("p").forEach((p) => {
      const parent = p.parentElement;
      if (!parent || parent.__scored) return;
      parent.__scored = true;
      const s = [...parent.children].filter((c) => c.tagName === "P").reduce((n, c) => n + c.textContent.trim().length, 0);
      if (s > score) { score = s; best = parent; }
    });
    return best;
  }

  /**
   * An article for the reader: { html, image, author, words } or null. [story] says where it is; a page that gives
   * little (a forum post, a site that needs scripts) falls back to the text its feed carries, then to the summary.
   */
  async function article(story) {
    const doc = document.implementation.createHTMLDocument("");
    let body = null, image = "", author = "";
    try {
      const r = await fetch(story.u, { signal: timeout(20000) });
      if (r.ok) {
        const d = new DOMParser().parseFromString(await r.text(), "text/html");
        const meta = (p) => { const m = d.querySelector('meta[property="' + p + '"], meta[name="' + p + '"]'); return m ? m.getAttribute("content") || "" : ""; };
        try { image = meta("og:image") ? https(new URL(meta("og:image"), story.u).href) : ""; } catch (e) { image = ""; }
        author = meta("author") || meta("article:author");
        if (/^https?:/.test(author)) author = "";
        prune(d);
        let root = null;
        for (const sel of BODIES) {
          const el = d.querySelector(sel);
          if (el && el.textContent.trim().length > 400) { root = el; break; }
        }
        root = root || densest(d);
        if (root) { body = sanitize(root, story.u, doc); tidy(body); }
      }
    } catch (e) { /* offline, or the site won't answer: the feed's text below */ }
    if (!body || body.textContent.trim().length < 400) {
      // What the feed itself carries for this story, often the whole article.
      try {
        const src = source(story.s);
        const r = await fetch(src.url, { signal: timeout(15000) });
        const feed = r.ok ? parse(await r.text(), src.url) : null;
        const it = feed && feed.items.find((i) => i.link === story.u);
        if (it && it.html) {
          const d = new DOMParser().parseFromString("<body>" + it.html, "text/html");
          prune(d);
          const fromFeed = sanitize(d.body, story.u, doc);
          tidy(fromFeed);
          if (!body || fromFeed.textContent.trim().length > body.textContent.trim().length) body = fromFeed;
        }
      } catch (e) { /* nothing more to try */ }
    }
    if (!body || !body.textContent.trim()) return null;
    // The page's first picture is usually the one already shown at the top.
    const first = body.querySelector("img");
    const lead = image || story.i;
    // A picture before any of the text is the lead picture again, often at another size: the reader shows that one.
    const before = first && (() => { const r = doc.createRange(); r.setStart(body, 0); r.setEndBefore(first); return r.toString().trim().length < 20; })();
    if (first && lead && (before || first.src.split("?")[0] === lead.split("?")[0])) (first.closest("figure") || first).remove();
    const words = body.textContent.trim().split(/\s+/).length;
    return { html: body.innerHTML, image: lead, author: story.a || author.slice(0, 60), words };
  }

  /** The address opened by "Open the site" when the story's host is one the plugin may open, or "". */
  function openable(url) {
    const h = host(url);
    return SOURCES.some((s) => h === s.site || h.endsWith("." + s.site)) && /^https:/.test(url) ? url : "";
  }

  /* ---------- Adding a feed ---------- */

  /**
   * Finds the feed for what the player typed: a feed's address, or a site's that names its feed. Resolves to
   * { url, name, site, count } or throws with a reason to show.
   */
  async function discover(typed) {
    let url = String(typed || "").trim();
    if (!url) throw new Error("Type a feed or a website's address.");
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    try { url = new URL(url).href; } catch (e) { throw new Error("That isn't a web address."); }
    const tryFeed = async (u) => {
      const r = await fetch(u, { signal: timeout(15000) });
      if (!r.ok) throw new Error("The site answered " + r.status + ".");
      const t = await r.text();
      const f = parse(t, u);
      if (f && f.items.length) return { url: u, name: clip(f.title || host(u), 40), site: host(u), count: f.items.length };
      return { html: t };
    };
    let first;
    try { first = await tryFeed(url); } catch (e) { throw new Error(e.name === "AbortError" ? "The site didn't answer." : e.message || "Can't reach it."); }
    if (first.url) return first;
    // A web page: the feed it names, or the places most sites keep one.
    const d = new DOMParser().parseFromString(first.html, "text/html");
    const named = [...d.querySelectorAll('link[rel~="alternate"][type*="rss"], link[rel~="alternate"][type*="atom"], link[rel~="alternate"][type*="feed"]')]
      .map((l) => { try { return new URL(l.getAttribute("href"), url).href; } catch (e) { return ""; } }).filter(Boolean);
    const guesses = named.concat(["feed", "feed/", "rss", "rss.xml", "atom.xml", "feed.xml", "index.xml", "feeds/latest"].map((p) => new URL(p, url.replace(/[^/]*$/, "")).href));
    for (const g of [...new Set(guesses)].slice(0, 9)) {
      try { const f = await tryFeed(g); if (f.url) return f; } catch (e) { /* the next one */ }
    }
    throw new Error("No news feed there. Try the site's RSS or Atom address.");
  }

  /* ---------- Drawing ---------- */

  /** A source's badge: its initials on its own color. */
  function badge(src, cls) {
    const ini = src.name.replace(/[^A-Za-z0-9 ]/g, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "N";
    return '<span class="badge ' + (cls || "") + '" style="--h:' + src.hue + '">' + esc(ini) + "</span>";
  }

  /** A game's box picture from the player's library, for a story about it. */
  function gameArt(id, w) { try { return mirmire.games.art(id, "box", w || 160); } catch (e) { return ""; } }
  function consoleIcon(id, w) { try { return mirmire.systems.icon(id, w || 96); } catch (e) { return ""; } }

  return {
    SOURCES, GROUPS, esc, ago, clip, host, hash, settings, saveSettings, sources, source, cached, load, read, parse,
    readIds, markRead, saved, isSaved, toggleSave, stories, about, library, article, openable, discover, badge, gameArt, consoleIcon,
  };
})();
