// Plex: how to sign in, and how to read what's playing, what's new and how big the library is.
"use strict";
const SERVER = (() => {
  const PORT = 32400, TV = "https://plex.tv";
  function device() {
    let id = MEDIA.read("device", "");
    if (!id) { id = "mirmire-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); MEDIA.write("device", id); }
    return id;
  }
  /** Plex wants to know which app and device a request is from; the token goes in X-Plex-Token. */
  function headers(s, token) {
    const t = token !== undefined ? token : s && s.token;
    const h = { "X-Plex-Product": "Mirmire", "X-Plex-Client-Identifier": device(), "X-Plex-Device-Name": "Mirmire", "X-Plex-Platform": "Android", "X-Plex-Version": String(mirmire.version) };
    if (t) h["X-Plex-Token"] = t;
    return h;
  }
  async function tv(path, o) {
    o = o || {};
    const r = await mirmire.http(TV + path, { method: o.method || "GET", headers: Object.assign({ Accept: "application/json" }, headers(null, o.token)), timeout: 12 });
    if (!r.ok) { const e = new Error(r.status ? "plex.tv said " + r.status : r.error || "Can't reach plex.tv"); e.status = r.status; throw e; }
    return r.json();
  }

  /** Is there a Plex here? { name, version, id, open }: open means it answers without signing in (only on some home setups). */
  async function detect(server) {
    const idr = await MEDIA.api("/identity", { server, token: "" });
    const c = idr && idr.MediaContainer;
    if (!c || !c.machineIdentifier) throw new Error("That address answers, but it isn't Plex Media Server");
    const root = await MEDIA.api("/", { server, token: "" }).catch(() => null);
    return { name: (root && root.MediaContainer.friendlyName) || "", version: c.version || "", id: c.machineIdentifier, open: !!root };
  }

  // Signing in, Plex's way: this device asks plex.tv for a four-letter code, you enter it at plex.tv/link, and plex.tv
  // gives the device a token. The server then gets its own access token from your account's list of servers.
  function startPin() { return tv("/api/v2/pins", { method: "POST", token: "" }); }
  async function pollPin(pin, serverId) {
    const p = await tv("/api/v2/pins/" + pin.id, { token: "" });
    if (!p || !p.authToken) return null;
    let token = p.authToken, user = "";
    try {
      const me = await tv("/api/v2/user", { token });
      user = me.username || me.title || "";
      const list = await tv("/api/v2/resources?includeHttps=1&includeRelay=0", { token });
      const mine = (list || []).find((r) => r.clientIdentifier === serverId);
      if (mine && mine.accessToken) token = mine.accessToken;
    } catch (e) { /* the account token works on a server you own */ }
    return { token, user };
  }

  async function load(s) {
    const root = await MEDIA.api("/");
    const c = root.MediaContainer;
    const [sessions, recent, sections] = [
      await MEDIA.api("/status/sessions").catch(() => null),
      await MEDIA.api("/library/recentlyAdded?X-Plex-Container-Start=0&X-Plex-Container-Size=16").catch(() => null),
      await MEDIA.api("/library/sections").catch(() => null),
    ];
    const totals = { movie: 0, show: 0, episode: 0, artist: 0, track: 0 };
    for (const d of (sections && sections.MediaContainer.Directory) || []) {
      const size = async (type) => ((await MEDIA.api("/library/sections/" + d.key + "/all?X-Plex-Container-Start=0&X-Plex-Container-Size=0" + (type ? "&type=" + type : "")).catch(() => null)) || { MediaContainer: {} }).MediaContainer.totalSize || 0;
      if (d.type === "movie") totals.movie += await size();
      else if (d.type === "show") { totals.show += await size(); totals.episode += await size(4); }
      else if (d.type === "artist") totals.track += await size(10);
    }
    return {
      name: c.friendlyName || s.name, version: c.version || s.version,
      streams: ((sessions && sessions.MediaContainer.Metadata) || []).map((m) => {
        const p = m.Player || {}, ep = m.type === "episode";
        return { user: (m.User && m.User.title) || "", device: p.title || p.device || "", client: p.product || "",
          title: ep ? m.grandparentTitle : m.title, subtitle: ep ? episode(m) : m.year || "", kind: kind(m.type),
          poster: ep ? m.grandparentThumb || m.thumb : m.thumb, position: m.viewOffset || 0, duration: m.duration || 0,
          paused: p.state === "paused", transcode: !!m.TranscodeSession };
      }),
      latest: ((recent && recent.MediaContainer.Metadata) || []).map((m) => {
        const ep = m.type === "episode", season = m.type === "season";
        return { title: ep || season ? m.parentTitle && season ? m.parentTitle : m.grandparentTitle || m.parentTitle || m.title : m.title,
          subtitle: ep ? episode(m) : season ? m.title : m.year || "", kind: kind(m.type),
          poster: ep ? m.grandparentThumb || m.thumb : m.thumb, added: (m.addedAt || 0) * 1000 };
      }),
      counts: [["movie", totals.movie, "Movies"], ["tv", totals.show, "Shows"], ["episode", totals.episode, "Episodes"], ["music", totals.track, "Songs"]].filter((x) => x[1]),
    };
  }
  function episode(m) { return (m.parentIndex != null ? "S" + m.parentIndex : "") + (m.index != null ? "E" + m.index : "") + (m.title ? " · " + m.title : ""); }
  function kind(t) { return t === "episode" || t === "show" || t === "season" ? "tv" : t === "track" || t === "album" ? "music" : "movie"; }

  /** A poster, scaled on the server so only what's shown is sent. */
  function image(s, thumb, width) {
    return s.server + "/photo/:/transcode?width=" + Math.round(width) + "&height=" + Math.round(width * 1.5) + "&minSize=1&upscale=1&url=" + encodeURIComponent(thumb);
  }

  return { name: "Plex", logo: "logo.svg", PORT, headers, detect, startPin, pollPin, load, image };
})();
