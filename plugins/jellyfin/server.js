// Jellyfin: how to sign in, and how to read what's playing, what's new and how big the library is.
"use strict";
const SERVER = (() => {
  const PORT = 8096;
  function device() {
    let id = MEDIA.read("device", "");
    if (!id) { id = "mirmire-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); MEDIA.write("device", id); }
    return id;
  }
  /** Jellyfin wants to know which app and device a request is from, and takes the token in the same header. */
  function headers(s, token) {
    const t = token !== undefined ? token : s && s.token;
    return { Authorization: 'MediaBrowser Client="Mirmire", Device="Mirmire", DeviceId="' + device() + '", Version="' + mirmire.version + '"' + (t ? ', Token="' + t + '"' : "") };
  }

  /** Is there a Jellyfin here? { name, version, quickConnect }. /System/Info/Public needs no sign-in. */
  async function detect(server) {
    const info = await MEDIA.api("/System/Info/Public", { server, token: "" });
    if (!info || !info.Version || !/jellyfin/i.test(info.ProductName || "Jellyfin")) throw new Error("That address answers, but it isn't Jellyfin");
    const qc = await MEDIA.api("/QuickConnect/Enabled", { server, token: "" }).catch(() => false);
    return { name: info.ServerName || "", version: info.Version, quickConnect: qc === true };
  }

  // Quick Connect: Jellyfin shows nothing; this device asks for a six-digit code, and you enter it in Jellyfin under
  // your profile › Quick Connect. Then this device trades the secret for a token of its own.
  function startQuickConnect(server) { return MEDIA.api("/QuickConnect/Initiate", { server, token: "", method: "POST" }); }
  async function pollQuickConnect(server, secret) {
    const st = await MEDIA.api("/QuickConnect/Connect?secret=" + encodeURIComponent(secret), { server, token: "" });
    if (!st || !st.Authenticated) return null;
    const r = await MEDIA.api("/Users/AuthenticateWithQuickConnect", { server, token: "", method: "POST", body: { Secret: secret } });
    return { token: r.AccessToken, user: (r.User && r.User.Name) || "" };
  }
  async function signIn(server, user, password) {
    const r = await MEDIA.api("/Users/AuthenticateByName", { server, token: "", method: "POST", body: { Username: user, Pw: password } });
    return { token: r.AccessToken, user: (r.User && r.User.Name) || user };
  }

  const TICK = 10000;   // Jellyfin counts time in 100 ns ticks
  async function load(s) {
    const me = await MEDIA.api("/Users/Me");
    const [info, sessions, latest, counts] = [
      await MEDIA.api("/System/Info").catch(() => null),
      await MEDIA.api("/Sessions?ActiveWithinSeconds=960").catch(() => []),
      await MEDIA.api("/Users/" + me.Id + "/Items/Latest?Limit=16&Fields=ProductionYear,DateCreated&EnableImageTypes=Primary&ImageTypeLimit=1").catch(() => []),
      await MEDIA.api("/Items/Counts").catch(() => ({})),
    ];
    return {
      name: (info && info.ServerName) || s.name, version: (info && info.Version) || s.version,
      streams: (sessions || []).filter((x) => x.NowPlayingItem).map((x) => {
        const n = x.NowPlayingItem, p = x.PlayState || {}, series = n.SeriesName;
        return { user: x.UserName || "", device: x.DeviceName || "", client: x.Client || "",
          title: series || n.Name, subtitle: series ? episode(n) : n.ProductionYear || "", kind: kind(n.Type),
          poster: n.SeriesId && n.SeriesPrimaryImageTag ? n.SeriesId : n.PrimaryImageItemId || n.Id,
          position: (p.PositionTicks || 0) / TICK, duration: (n.RunTimeTicks || 0) / TICK, paused: !!p.IsPaused,
          transcode: p.PlayMethod === "Transcode" };
      }),
      latest: (latest || []).map((n) => ({ title: n.SeriesName || n.Name, subtitle: n.SeriesName ? episode(n) : n.ProductionYear || "",
        kind: kind(n.Type), poster: n.SeriesId && n.Type === "Episode" ? n.SeriesId : n.Id, added: n.DateCreated ? Date.parse(n.DateCreated) : 0 })),
      counts: [["movie", counts.MovieCount, "Movies"], ["tv", counts.SeriesCount, "Shows"], ["episode", counts.EpisodeCount, "Episodes"],
        ["music", counts.SongCount, "Songs"], ["book", counts.BookCount, "Books"]].filter((c) => c[1]),
    };
  }
  function episode(n) { return (n.ParentIndexNumber != null ? "S" + n.ParentIndexNumber : "") + (n.IndexNumber != null ? "E" + n.IndexNumber : "") + (n.Name ? " · " + n.Name : ""); }
  function kind(t) { return t === "Episode" || t === "Series" ? "tv" : t === "Audio" || t === "MusicAlbum" ? "music" : t === "Book" ? "book" : "movie"; }

  /** A poster, sized on the server so only what's shown is sent. */
  function image(s, id, width) { return s.server + "/Items/" + encodeURIComponent(id) + "/Images/Primary?fillWidth=" + Math.round(width) + "&quality=85"; }

  return { name: "Jellyfin", logo: "logo.png", PORT, headers, detect, startQuickConnect, pollQuickConnect, signIn, load, image };
})();
