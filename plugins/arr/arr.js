// Sonarr, Radarr, Lidarr, Jellyseerr (or Overseerr, or Seerr), Prowlarr, qBittorrent and SABnzbd: what the widget, its
// options page and its full page share.
// Each app is read through its own API with its API key, with mirmire.http(). It only reads: nothing is searched for,
// grabbed, requested, approved, paused or deleted.
"use strict";
const ARR = (() => {
  function read(key, fallback) {
    try { const v = mirmire.storage.get(key); return v == null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
  }
  function write(key, value) { mirmire.storage.set(key, value == null ? null : JSON.stringify(value)); }

  /** The apps, in the order they're shown. `api` is the path of the API under the app's address. */
  const APPS = {
    sonarr: { name: "Sonarr", port: 8989, api: "/api/v3", what: "TV shows" },
    radarr: { name: "Radarr", port: 7878, api: "/api/v3", what: "Movies" },
    lidarr: { name: "Lidarr", port: 8686, api: "/api/v1", what: "Music" },
    seerr: { name: "Jellyseerr", port: 5055, api: "/api/v1", what: "Requests · Jellyseerr, Overseerr or Seerr" },
    prowlarr: { name: "Prowlarr", port: 9696, api: "/api/v1", what: "Indexers" },
    qbittorrent: { name: "qBittorrent", port: 8080, api: "/api/v2", what: "Torrents" },
    sabnzbd: { name: "SABnzbd", port: 8080, api: "", what: "Usenet" },
  };
  const ORDER = ["sonarr", "radarr", "lidarr", "seerr", "prowlarr", "qbittorrent", "sabnzbd"];
  /** Jellyseerr's name and logo follow what answers: Overseerr is 1.x, Jellyseerr 2.x, Seerr (their successor) 3 and later. */
  function seerrKind(version) { const m = parseInt(version, 10); return m >= 3 ? "seerr" : m === 1 ? "overseerr" : "jellyseerr"; }
  function name(id, s) {
    if (id !== "seerr") return APPS[id].name;
    const k = ((s || settings()).seerr || {}).kind;
    return k === "seerr" ? "Seerr" : k === "overseerr" ? "Overseerr" : "Jellyseerr";
  }

  /** { sonarr: { url, key }, … }: each app's address and API key. Kept on the device; each key goes only to its own app. */
  function settings() { return read("settings", {}); }
  function saveSettings(s) { write("settings", s); }
  /** The apps that have an address and a key. */
  function configured(s) { s = s || settings(); return ORDER.filter((id) => s[id] && s[id].url && s[id].key); }

  /** "192.168.1.20", "nas.lan:8989/sonarr/", "http://x/api/v3" → "http://192.168.1.20:8989". Bare, it's http on the app's own port. */
  function normalize(address, id) {
    let a = String(address || "").trim().replace(/[?#].*$/, "").replace(/\/+$/, "").replace(/\/api(\/v\d)?$/i, "").replace(/\/+$/, "");
    if (!a) return "";
    const bare = !/^https?:\/\//i.test(a);
    if (bare) a = "http://" + a;
    try {
      const u = new URL(a);
      if (bare && !/^http:\/\/(\[[^\]]+\]|[^\/:]+):\d+/i.test(a)) u.port = String(APPS[id].port);
      return u.origin + u.pathname.replace(/\/+$/, "");
    } catch (e) { return ""; }
  }

  function fail(message, status) { const e = new Error(message); e.status = status; return e; }

  // ------------------------------------------------------------------ The APIs: GET only, with the key in a header.
  async function get(id, path, cfg) {
    cfg = cfg || settings()[id];
    const app = APPS[id];
    let url, headers = { Accept: "application/json" };
    if (id === "sabnzbd") url = cfg.url + "/api?output=json&apikey=" + encodeURIComponent(cfg.key) + "&" + path;
    // A recent qBittorrent takes an API key as a bearer token, so no sign-in (and no cookie) is needed.
    else if (id === "qbittorrent") { url = cfg.url + app.api + path; headers.Authorization = "Bearer " + cfg.key; }
    else { url = cfg.url + app.api + path; headers["X-Api-Key"] = cfg.key; }
    const r = await mirmire.http(url, { headers, timeout: 15, selfSigned: true });
    if (r.status === 401 || r.status === 403) throw fail("Wrong API key", 401);
    if (!r.ok && !r.body) throw fail(r.status ? app.name + " said " + r.status : r.error || "Can't reach " + app.name, r.status);
    let j = null;
    try { j = r.json(); } catch (e) { /* not JSON */ }
    if (j == null || typeof j !== "object") throw fail("That address answers, but it isn't " + app.name, r.status || 1);
    if (id === "sabnzbd" && j.status === false) throw fail(/key/i.test(j.error || "") ? "Wrong API key" : j.error || "SABnzbd said no", /key/i.test(j.error || "") ? 401 : 1);
    if (!r.ok) throw fail(app.name + " said " + r.status, r.status);
    return j;
  }

  /** Checks one app with what the options page has: { version } or throws. */
  async function check(id, cfg) {
    if (id === "sabnzbd") {
      const q = await get(id, "mode=queue&limit=1", cfg);
      if (!q.queue) throw fail("That address answers, but it isn't SABnzbd", 1);
      const v = await get(id, "mode=version", cfg).catch(() => ({}));
      return { version: v.version || "" };
    }
    if (id === "qbittorrent") {
      const tr = await get(id, "/transfer/info", cfg);
      if (!tr.connection_status) throw fail("That address answers, but it isn't qBittorrent", 1);
      const v = await mirmire.http(cfg.url + "/api/v2/app/version", { headers: { Authorization: "Bearer " + cfg.key }, timeout: 10, selfSigned: true });
      return { version: v.ok ? String(v.body).replace(/^v/, "") : "" };
    }
    if (id === "seerr") {
      const me = await get(id, "/auth/me", cfg);
      if (!me.id) throw fail("That address answers, but it isn't Jellyseerr", 1);
      const st = await get(id, "/status", cfg).catch(() => ({}));
      return { version: st.version || "", kind: seerrKind(st.version) };
    }
    const st = await get(id, "/system/status", cfg);
    if (!st.version) throw fail("That address answers, but it isn't " + APPS[id].name, 1);
    if (st.appName && st.appName.toLowerCase() !== id) throw fail("That's " + st.appName + ", not " + APPS[id].name, 1);
    return { version: st.version, name: st.instanceName || "" };
  }

  // ------------------------------------------------------------------ Reading everything.
  const DAY = 86400000;
  function iso(t) { return new Date(t).toISOString(); }
  function startOfToday() { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }
  /** "1.02:03:04" or "00:12:34" → seconds. */
  function seconds(span) {
    const m = String(span || "").match(/^(?:(\d+)\.)?(\d+):(\d+):(\d+)/);
    return m ? (+m[1] || 0) * 86400 + +m[2] * 3600 + +m[3] * 60 + +m[4] : null;
  }
  function epCode(e) { return e ? "S" + String(e.seasonNumber).padStart(2, "0") + "E" + String(e.episodeNumber).padStart(2, "0") : ""; }
  function page(j) { return j && Array.isArray(j.records) ? j : { records: Array.isArray(j) ? j : [], totalRecords: Array.isArray(j) ? j.length : 0 }; }
  function quality(q) { return (q && q.quality && q.quality.name) || ""; }
  /** What the queue says a download is doing, in a word. */
  function queueState(r) {
    const st = String(r.trackedDownloadState || "").toLowerCase(), s = String(r.status || "").toLowerCase();
    if (st === "importpending" || st === "importing") return "importing";
    if (st === "importblocked" || st === "failedpending" || st === "failed" || r.trackedDownloadStatus === "error" || s === "failed") return "error";
    if (s === "paused") return "paused";
    if (s === "queued" || s === "delay") return "queued";
    if (s === "completed") return "importing";
    if (r.trackedDownloadStatus === "warning" || s === "warning" || s === "downloadclientunavailable") return "warning";
    return "downloading";
  }
  function queueMessage(r) {
    const m = [];
    (r.statusMessages || []).forEach((x) => (x.messages || []).forEach((t) => m.push(t)));
    return r.errorMessage || m[0] || "";
  }

  async function sonarr(full, start, out) {
    const q = page(await get("sonarr", "/queue?page=1&pageSize=50&includeSeries=true&includeEpisode=true&includeUnknownSeriesItems=true"));
    q.records.forEach((r) => out.queue.push({
      app: "sonarr", id: r.id, title: r.series ? r.series.title : r.title, sub: r.episode ? epCode(r.episode) + " · " + (r.episode.title || "") : r.title,
      size: r.size || 0, left: r.sizeleft || 0, eta: seconds(r.timeleft), state: queueState(r), message: queueMessage(r), client: r.downloadClient || "",
      protocol: r.protocol || "", quality: quality(r.quality), downloadId: r.downloadId || "", poster: r.seriesId ? "/MediaCover/" + r.seriesId + "/poster-250.jpg" : "" }));
    if (!full) return;
    const [cal, hist, miss, health, disks] = await Promise.all([
      get("sonarr", "/calendar?start=" + iso(start) + "&end=" + iso(start + 14 * DAY) + "&includeSeries=true&unmonitored=false"),
      get("sonarr", "/history?page=1&pageSize=20&sortKey=date&sortDirection=descending&eventType=3&includeSeries=true&includeEpisode=true").catch(() => null),
      get("sonarr", "/wanted/missing?page=1&pageSize=12&sortKey=episodes.airDateUtc&sortDirection=descending&includeSeries=true&monitored=true").catch(() => null),
      get("sonarr", "/health").catch(() => []),
      get("sonarr", "/diskspace").catch(() => []),
    ]);
    (Array.isArray(cal) ? cal : []).forEach((e) => {
      if (!e.airDateUtc || !e.series) return;
      out.upcoming.push({ app: "sonarr", title: e.series.title, sub: epCode(e) + (e.title && e.title !== "TBA" ? " · " + e.title : ""), at: Date.parse(e.airDateUtc),
        what: e.series.network || "", hasFile: !!e.hasFile, timed: true, runtime: e.runtime || e.series.runtime || 0, poster: "/MediaCover/" + e.seriesId + "/poster-250.jpg" });
    });
    // A season pack is one download and many episodes: shown once, as "Season 2 · 10 episodes".
    const seen = {};
    page(hist).records.forEach((r) => {
      const k = r.downloadId && r.downloadId + ":" + r.seriesId;
      if (k && seen[k]) { const s = seen[k]; s.n++; s.sub = "Season " + (r.episode ? r.episode.seasonNumber : "") + " · " + s.n + " episodes"; return; }
      const e = r.episode;
      const item = { app: "sonarr", title: r.series ? r.series.title : r.sourceTitle, sub: e ? epCode(e) + (e.title ? " · " + e.title : "") : "", n: 1, at: Date.parse(r.date),
        quality: quality(r.quality), size: +(r.data && r.data.size) || 0, poster: r.seriesId ? "/MediaCover/" + r.seriesId + "/poster-250.jpg" : "" };
      if (k) seen[k] = item;
      out.recent.push(item);
    });
    const m = page(miss);
    out.missing.sonarr = { total: m.totalRecords || 0, items: m.records.map((e) => ({ title: e.series ? e.series.title : "", sub: epCode(e) + (e.title ? " · " + e.title : ""),
      at: Date.parse(e.airDateUtc) || 0, poster: "/MediaCover/" + e.seriesId + "/poster-250.jpg" })) };
    addHealth("sonarr", health, out); addDisks("sonarr", disks, out);
  }

  async function radarr(full, start, out) {
    const q = page(await get("radarr", "/queue?page=1&pageSize=50&includeMovie=true&includeUnknownMovieItems=true"));
    q.records.forEach((r) => out.queue.push({
      app: "radarr", id: r.id, title: r.movie ? r.movie.title : r.title, sub: r.movie ? [r.movie.year, quality(r.quality)].filter(Boolean).join(" · ") : r.title,
      size: r.size || 0, left: r.sizeleft || 0, eta: seconds(r.timeleft), state: queueState(r), message: queueMessage(r), client: r.downloadClient || "",
      protocol: r.protocol || "", quality: quality(r.quality), downloadId: r.downloadId || "", poster: r.movieId ? "/MediaCover/" + r.movieId + "/poster-250.jpg" : "" }));
    if (!full) return;
    const [cal, hist, miss, health, disks] = await Promise.all([
      get("radarr", "/calendar?start=" + iso(start) + "&end=" + iso(start + 60 * DAY) + "&unmonitored=false"),
      get("radarr", "/history?page=1&pageSize=12&sortKey=date&sortDirection=descending&eventType=3&includeMovie=true").catch(() => null),
      get("radarr", "/wanted/missing?page=1&pageSize=100&sortKey=movieMetadata.sortTitle&sortDirection=ascending&monitored=true").catch(() => null),
      get("radarr", "/health").catch(() => []),
      get("radarr", "/diskspace").catch(() => []),
    ]);
    (Array.isArray(cal) ? cal : []).forEach((m) => {
      // A film comes out more than once: in cinemas, then to buy or rent, then on disc. Each date in range is listed.
      [["inCinemas", "In cinemas"], ["digitalRelease", "Digital release"], ["physicalRelease", "On disc"]].forEach(([k, label]) => {
        const at = Date.parse(m[k]);
        if (!(at >= start && at < start + 60 * DAY)) return;
        out.upcoming.push({ app: "radarr", title: m.title, sub: label + (m.year ? " · " + m.year : ""), what: label, at, hasFile: !!m.hasFile, timed: false,
          runtime: m.runtime || 0, poster: "/MediaCover/" + m.id + "/poster-250.jpg" });
      });
    });
    page(hist).records.forEach((r) => out.recent.push({ app: "radarr", title: r.movie ? r.movie.title : r.sourceTitle, sub: String((r.movie && r.movie.year) || ""),
      at: Date.parse(r.date), quality: quality(r.quality), size: +(r.data && r.data.size) || 0, poster: r.movieId ? "/MediaCover/" + r.movieId + "/poster-250.jpg" : "" }));
    // Radarr also counts films that aren't out yet as missing: only those that can be had are.
    const m = page(miss), avail = m.records.filter((x) => x.isAvailable !== false);
    out.missing.radarr = { total: m.totalRecords > m.records.length ? Math.max(avail.length, m.totalRecords - (m.records.length - avail.length)) : avail.length,
      items: avail.slice(0, 12).map((x) => ({ title: x.title, sub: [x.year, x.studio].filter(Boolean).join(" · "), at: 0, poster: "/MediaCover/" + x.id + "/poster-250.jpg" })) };
    addHealth("radarr", health, out); addDisks("radarr", disks, out);
  }

  async function lidarr(full, start, out) {
    const q = page(await get("lidarr", "/queue?page=1&pageSize=50&includeArtist=true&includeAlbum=true&includeUnknownArtistItems=true"));
    q.records.forEach((r) => out.queue.push({
      app: "lidarr", id: r.id, title: r.album ? r.album.title : r.title, sub: r.artist ? r.artist.artistName : r.title,
      size: r.size || 0, left: r.sizeleft || 0, eta: seconds(r.timeleft), state: queueState(r), message: queueMessage(r), client: r.downloadClient || "",
      protocol: r.protocol || "", quality: quality(r.quality), downloadId: r.downloadId || "", poster: r.albumId ? "/MediaCover/Albums/" + r.albumId + "/cover-250.jpg" : "" }));
    if (!full) return;
    const [cal, hist, miss, health, disks] = await Promise.all([
      get("lidarr", "/calendar?start=" + iso(start) + "&end=" + iso(start + 60 * DAY) + "&includeArtist=true&unmonitored=false"),
      get("lidarr", "/history?page=1&pageSize=10&sortKey=date&sortDirection=descending&eventType=8&includeArtist=true&includeAlbum=true").catch(() => null),
      get("lidarr", "/wanted/missing?page=1&pageSize=12&sortKey=albums.releaseDate&sortDirection=descending&includeArtist=true&monitored=true").catch(() => null),
      get("lidarr", "/health").catch(() => []),
      get("lidarr", "/diskspace").catch(() => []),
    ]);
    (Array.isArray(cal) ? cal : []).forEach((a) => {
      const at = Date.parse(a.releaseDate);
      if (!at) return;
      out.upcoming.push({ app: "lidarr", title: a.title, sub: [a.artist && a.artist.artistName, a.albumType].filter(Boolean).join(" · "), what: a.albumType || "Album", at,
        hasFile: !!(a.statistics && a.statistics.trackFileCount), timed: false, poster: "/MediaCover/Albums/" + a.id + "/cover-250.jpg" });
    });
    page(hist).records.forEach((r) => out.recent.push({ app: "lidarr", title: r.album ? r.album.title : r.sourceTitle, sub: r.artist ? r.artist.artistName : "",
      at: Date.parse(r.date), quality: quality(r.quality), size: 0, poster: r.albumId ? "/MediaCover/Albums/" + r.albumId + "/cover-250.jpg" : "" }));
    const m = page(miss);
    out.missing.lidarr = { total: m.totalRecords || 0, items: m.records.map((a) => ({ title: a.title, sub: [a.artist && a.artist.artistName, (a.releaseDate || "").slice(0, 4)].filter(Boolean).join(" · "),
      at: Date.parse(a.releaseDate) || 0, poster: "/MediaCover/Albums/" + a.id + "/cover-250.jpg" })) };
    addHealth("lidarr", health, out); addDisks("lidarr", disks, out);
  }

  async function prowlarr(full, start, out) {
    if (!full) return;
    const [indexers, status, health] = await Promise.all([
      get("prowlarr", "/indexer"), get("prowlarr", "/indexerstatus").catch(() => []), get("prowlarr", "/health").catch(() => [])]);
    const list = Array.isArray(indexers) ? indexers : [];
    const failing = (Array.isArray(status) ? status : []).filter((s) => s.disabledTill && Date.parse(s.disabledTill) > Date.now())
      .map((s) => (list.find((i) => i.id === s.indexerId) || {}).name || "Indexer " + s.indexerId);
    out.prowlarr = { indexers: list.length, enabled: list.filter((i) => i.enable).length, failing, names: list.filter((i) => i.enable).map((i) => i.name).slice(0, 12) };
    addHealth("prowlarr", health, out);
  }

  async function sabnzbd(full, start, out) {
    const j = await get("sabnzbd", "mode=queue&start=0&limit=30");
    const q = j.queue || {};
    const mb = (x) => (parseFloat(x) || 0) * 1048576;
    out.sab = { speed: (parseFloat(q.kbpersec) || 0) * 1024, left: mb(q.mbleft), paused: !!q.paused, eta: seconds(q.timeleft), jobs: +q.noofslots || 0,
      free: (parseFloat(q.diskspace1) || 0) * 1073741824, total: (parseFloat(q.diskspacetotal1) || 0) * 1073741824, version: q.version || "" };
    (q.slots || []).forEach((s) => out.clientSlots.push({
      app: "sabnzbd", id: s.nzo_id, title: s.filename, sub: [s.cat && s.cat !== "*" ? s.cat : "", s.priority && s.priority !== "Normal" ? s.priority : ""].filter(Boolean).join(" · ") || "Usenet",
      size: mb(s.mb), left: mb(s.mbleft), eta: seconds(s.timeleft), client: "SABnzbd", protocol: "usenet", quality: "", downloadId: s.nzo_id, poster: "",
      state: /paused/i.test(s.status) || q.paused ? "paused" : /queued|grabbing|fetching|propagat/i.test(s.status) ? "queued" : /download/i.test(s.status) ? "downloading" : "warning", message: s.status !== "Downloading" ? s.status : "" }));
  }

  async function qbittorrent(full, start, out) {
    const [tr, list] = await Promise.all([get("qbittorrent", "/transfer/info"), get("qbittorrent", "/torrents/info?sort=added_on&reverse=true")]);
    const all = Array.isArray(list) ? list : [];
    // Only what's still to finish: what's downloading, waiting, stopped part-way or being checked.
    const busy = all.filter((x) => x.progress < 1 && !/^(uploading|stalledUP|queuedUP|forcedUP|pausedUP|stoppedUP)$/.test(x.state));
    out.qbit = { speed: tr.dl_info_speed || 0, up: tr.up_info_speed || 0, torrents: all.length, seeding: all.filter((x) => /UP$/.test(x.state) || x.state === "uploading").length,
      connected: tr.connection_status !== "disconnected" };
    busy.forEach((x) => out.clientSlots.push({
      app: "qbittorrent", id: x.hash, title: x.name, sub: [x.category, x.num_seeds != null ? x.num_seeds + (x.num_seeds === 1 ? " seed" : " seeds") : ""].filter(Boolean).join(" · ") || "Torrent",
      size: x.size || 0, left: x.amount_left || 0, eta: x.eta > 0 && x.eta < 8640000 ? x.eta : null, client: "qBittorrent", protocol: "torrent", quality: "", downloadId: x.hash, poster: "",
      state: /^(pausedDL|stoppedDL)$/.test(x.state) ? "paused" : /^(queuedDL|checkingDL|checkingResumeData|moving|allocating)$/.test(x.state) ? "queued"
        : /^(error|missingFiles)$/.test(x.state) ? "error" : x.state === "stalledDL" || x.state === "metaDL" ? "warning" : "downloading",
      message: x.state === "stalledDL" ? "Stalled: no one to download from" : x.state === "metaDL" ? "Getting the torrent's details" : /error|missingFiles/.test(x.state) ? "qBittorrent reports an error" : "" }));
  }

  // Jellyseerr's request status (1 waiting, 2 approved, 3 declined, 4 failed, 5 done) and its media's status
  // (3 processing, 4 partly in, 5 in the library), in words.
  function requestState(r) {
    const m = (r.media && r.media.status) || 0;
    if (r.status === 1) return "pending";
    if (r.status === 3) return "declined";
    if (r.status === 4) return "failed";
    if (m === 5) return "available";
    if (m === 4) return "partly";
    return "approved";
  }
  async function seerr(full, start, out) {
    if (!full) return;
    const [count, list] = await Promise.all([get("seerr", "/request/count"), get("seerr", "/request?take=16&skip=0&sort=added&filter=all")]);
    // The request only names the film or show by its TMDB id; its title is asked once and kept.
    const titles = read("titles", {});
    await Promise.all((list.results || []).map(async (r) => {
      const m = r.media || {}, k = m.mediaType + ":" + m.tmdbId;
      if (!m.tmdbId || titles[k]) return;
      const d = await get("seerr", "/" + (m.mediaType === "tv" ? "tv" : "movie") + "/" + m.tmdbId).catch(() => null);
      if (d) titles[k] = { t: d.title || d.name || "", y: String(d.releaseDate || d.firstAirDate || "").slice(0, 4), p: d.posterPath || "" };
    }));
    const keys = Object.keys(titles);
    if (keys.length > 300) keys.slice(0, keys.length - 300).forEach((k) => delete titles[k]);
    write("titles", titles);
    out.requests = {
      pending: count.pending || 0, approved: count.approved || 0, processing: count.processing || 0, available: count.available || 0, total: count.total || 0,
      items: (list.results || []).map((r) => {
        const m = r.media || {}, d = titles[m.mediaType + ":" + m.tmdbId] || {};
        const who = r.requestedBy ? r.requestedBy.displayName || r.requestedBy.username || "" : "";
        return { app: "seerr", id: r.id, title: d.t || (m.mediaType === "tv" ? "A show" : "A film"), year: d.y || "", type: m.mediaType === "tv" ? "tv" : "movie",
          seasons: (r.seasons || []).map((s) => s.seasonNumber), who, at: Date.parse(r.createdAt) || 0, state: requestState(r), is4k: !!r.is4k,
          // Its own cache of TMDB's posters, when "Cache images" is on in Jellyseerr; never TMDB itself.
          poster: d.p ? "/imageproxy/tmdb/t/p/w300_and_h450_face" + d.p : "" };
      }),
    };
  }

  function addHealth(id, list, out) {
    (Array.isArray(list) ? list : []).forEach((h) => out.health.push({ app: id, type: String(h.type || "warning").toLowerCase(), message: h.message || "", wiki: h.wikiUrl || "", source: h.source || "" }));
  }
  function addDisks(id, list, out) {
    (Array.isArray(list) ? list : []).forEach((d) => {
      if (!d.totalSpace) return;
      // The same disk is seen by every app: it's the same free and total space, whatever its path in each.
      const same = out.disks.find((x) => x.total === d.totalSpace && Math.abs(x.free - d.freeSpace) < 64 * 1048576);
      if (same) { if (same.apps.indexOf(id) < 0) same.apps.push(id); return; }
      out.disks.push({ path: d.path, label: d.label || "", free: d.freeSpace, total: d.totalSpace, apps: [id] });
    });
  }

  const READERS = { sonarr, radarr, lidarr, seerr, prowlarr, qbittorrent, sabnzbd };
  let lastFull = 0;

  /**
   * Reads every app. With full, also the calendar, history, missing, health and disks (each minute or two); without,
   * only the queues, kept with what was read last time.
   */
  async function load(full) {
    const prev = cached(), s = settings(), ids = configured(s), start = startOfToday();
    if (!prev || !prev.full) full = true;
    if (full == null) full = Date.now() - lastFull > 90000;
    const out = { at: Date.now(), full: true, apps: {}, queue: [], clientSlots: [], upcoming: [], recent: [], missing: {}, health: [], disks: [], prowlarr: null, sab: null, qbit: null, requests: null };
    await Promise.all(ids.map(async (id) => {
      try { await READERS[id](full, start, out); out.apps[id] = { ok: true }; }
      catch (e) { out.apps[id] = { ok: false, error: e.message, status: e.status || 0 }; }
    }));
    if (!ids.length) throw fail("Nothing connected", 0);
    if (ids.every((id) => !out.apps[id].ok)) {
      const e = out.apps[ids[0]];
      throw fail(e.error, e.status);
    }
    if (!full && prev) {
      // Keep what only a full read brings, for the apps that answered or not.
      ["upcoming", "recent", "missing", "health", "disks", "prowlarr", "requests"].forEach((k) => (out[k] = prev[k]));
    } else lastFull = Date.now();
    // A download qBittorrent or SABnzbd is doing for Sonarr, Radarr or Lidarr is shown once, as theirs.
    const ids2 = {};
    out.queue.forEach((q) => { if (q.downloadId) ids2[q.downloadId.toLowerCase()] = true; });
    out.clientSlots.forEach((q) => { if (!ids2[String(q.downloadId).toLowerCase()]) out.queue.push(q); });
    delete out.clientSlots;
    out.queue.sort((a, b) => rank(a) - rank(b) || (a.eta == null ? 1e12 : a.eta) - (b.eta == null ? 1e12 : b.eta));
    out.upcoming.sort((a, b) => a.at - b.at || a.title.localeCompare(b.title));
    out.recent.sort((a, b) => b.at - a.at);
    out.recent = out.recent.slice(0, 24);
    out.health.sort((a, b) => (a.type === "error" ? 0 : 1) - (b.type === "error" ? 0 : 1));
    // How fast the queue is going, from how much less is left than last time.
    // Several widgets (and the page) share what was read last: one read a moment after another says little, so the
    // speed is measured over at least eight seconds, from the read it was last measured from, and smoothed.
    const base = prev && (prev.base || (prev.queue ? { at: prev.at, queue: prev.queue.map((q) => ({ app: q.app, id: q.id, left: q.left })) } : null));
    out.rate = prev && prev.rate != null && out.at - prev.at < 60000 ? prev.rate : null;
    out.base = base && out.at - base.at < 300000 ? base : null;
    if (out.base && out.at - out.base.at >= 8000) {
      let less = 0, both = false;
      out.queue.forEach((q) => { const p = out.base.queue.find((x) => x.app === q.app && x.id === q.id); if (p) { both = true; less += Math.max(0, p.left - q.left); } });
      const now = both ? less / ((out.at - out.base.at) / 1000) : null;
      out.rate = now == null ? null : out.rate == null ? now : out.rate * 0.4 + now * 0.6;
      out.base = null;
    }
    if (!out.base) out.base = { at: out.at, queue: out.queue.map((q) => ({ app: q.app, id: q.id, left: q.left })) };
    // The download clients know their own speed: that's used when there's one.
    if (out.sab || out.qbit) out.rate = ((out.sab && out.sab.speed) || 0) + ((out.qbit && out.qbit.speed) || 0);
    write("cache", out);
    return out;
  }
  function rank(q) { return { downloading: 0, importing: 1, warning: 2, error: 2, queued: 3, paused: 4 }[q.state] ?? 5; }
  function cached() { return read("cache", null); }

  /** Everything still to come: the queue's total left, how fast, and the overall progress (0–1). */
  function requestsPending(d) { return (d && d.requests && d.requests.pending) || 0; }
  function queueTotals(d) {
    const q = (d && d.queue) || [];
    const size = q.reduce((a, x) => a + x.size, 0), left = q.reduce((a, x) => a + x.left, 0);
    return { count: q.length, active: q.filter((x) => x.state === "downloading").length, size, left, done: size ? 1 - left / size : 0 };
  }
  function missingTotal(d) { return Object.values((d && d.missing) || {}).reduce((a, m) => a + (m.total || 0), 0); }
  function problems(d) {
    const h = (d && d.health) || [];
    return { errors: h.filter((x) => x.type === "error").length, warnings: h.filter((x) => x.type !== "error").length };
  }

  // ------------------------------------------------------------------ Posters, from the app itself (never from the web).
  const posters = {}, waiting = {};
  /** A poster as a data: address, or null until it's here; `then` is called once when it arrives. */
  function poster(app, path, then) {
    if (!path) return null;
    const k = app + path;
    if (posters[k] !== undefined) return posters[k];
    if (!waiting[k]) {
      waiting[k] = [];
      const cfg = settings()[app];
      if (!cfg) return null;
      const headers = app === "sabnzbd" ? {} : { "X-Api-Key": cfg.key };
      mirmire.http(cfg.url + path, { headers, as: "dataUrl", timeout: 15, selfSigned: true })
        .then((r) => { posters[k] = r.ok && /^data:image/.test(r.body) ? r.body : null; })
        .catch(() => { posters[k] = null; })
        .then(() => { const w = waiting[k]; delete waiting[k]; w.forEach((f) => f()); });
    }
    if (then) waiting[k].push(then);
    return null;
  }

  // ------------------------------------------------------------------ Words and pictures.
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]); }
  function bytes(n) {
    if (n == null) return "–";
    const u = ["B", "KB", "MB", "GB", "TB", "PB"], i = Math.min(u.length - 1, Math.floor(Math.log(Math.max(n, 1)) / Math.log(1024)));
    const v = n / Math.pow(1024, i);
    return (v >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)) + " " + u[i];
  }
  function speed(n) { return n ? bytes(n) + "/s" : "–"; }
  function pct(x, of) { return of ? Math.round((x / of) * 100) : 0; }
  function eta(s) {
    if (s == null) return "";
    if (s < 60) return "<1 min";
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    return d ? d + " d " + h + " h" : h ? h + " h " + m + " min" : m + " min";
  }
  function ago(t) {
    const s = (Date.now() - t) / 1000;
    if (s < 60) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    if (s < 86400 * 7) return Math.round(s / 86400) + " d ago";
    return new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });
  }
  function clock(t) { return new Date(t).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  /** "Today", "Tomorrow", "Friday", "Dec 18". */
  function day(t) {
    const d = Math.floor((t - startOfToday()) / DAY);
    if (d === 0) return "Today";
    if (d === 1) return "Tomorrow";
    if (d === -1) return "Yesterday";
    if (d > 1 && d < 7) return new Date(t).toLocaleDateString([], { weekday: "long" });
    return new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });
  }
  /** When an upcoming item airs or comes out: "Today 9:00 PM", "Fri 8:00 PM", "Dec 18". */
  function when(u) {
    const d = Math.floor((u.at - startOfToday()) / DAY);
    const date = d > 1 && d < 7 ? new Date(u.at).toLocaleDateString([], { weekday: u.timed ? "short" : "long" }) : day(u.at);
    return u.timed ? date + " " + clock(u.at) : date;
  }
  function host(url) { try { return new URL(url).host; } catch (e) { return url || ""; } }
  /** Whether an episode is airing now, has aired (and is waiting for its download), or is still to come. */
  function airing(u) {
    const end = u.at + (u.runtime || 30) * 60000;
    if (u.hasFile) return "have";
    if (Date.now() >= u.at && Date.now() < end) return "on";
    return Date.now() >= end ? "aired" : "soon";
  }

  /** Each app's own logo, from logos/, used to say which app something comes from. */
  function logo(id) {
    const k = id === "seerr" ? (settings().seerr || {}).kind || "jellyseerr" : id;
    return "logos/" + (k === "overseerr" ? "seerr" : k) + ".svg";
  }
  function glyph(id, cls) { return '<img class="' + (cls || "glyph") + ' logo" src="' + logo(id) + '" alt="">'; }

  const ICON_PATHS = {
    down: '<path d="M12 4v11M7 10.5l5 5 5-5"/><path d="M5 20h14"/>',
    calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
    missing: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 8.5l7 7M15.5 8.5l-7 7"/>',
    disk: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    added: '<path d="M4 12.5l5 5L20 6.5"/>',
    warn: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.5h.01"/>',
    request: '<path d="M5 4h14v12H9l-4 4z"/><path d="M12 7.5v5M9.5 10h5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/>',
  };
  function icon(name) {
    return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON_PATHS[name] || "") + "</svg>";
  }

  return { APPS, ORDER, name, seerrKind, logo, settings, saveSettings, configured, normalize, check, load, cached, requestsPending, queueTotals, missingTotal, problems, poster,
    esc, bytes, speed, pct, eta, ago, clock, day, when, host, airing, glyph, icon };
})();
