#!/usr/bin/env python3
"""A stand-in for Mirmire, to try the Big Picture in a browser: sample games, and the keyboard as the controller
(arrows, Enter = A, Esc = B, X, Y, Q and E = L1 and R1, 1 and 3 = L2 and R2, Tab = Select).

    python3 tools/preview.py 8799            then open http://localhost:8799/
    http://localhost:8799/companion.html     the second screen's page
    add ?dark=1 for a dark theme, ?empty=1 for no games
"""
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
PLUGIN = HERE / "plugin" / "porcelain"
ASSETS = HERE.parents[1] / "docs" / "theme-maker" / "assets"
COVERS = ["butano", "croom", "libbet", "thwaite", "tobu", "ucity"]

MOCK = r"""<script>
(function () {
  var q = new URLSearchParams(location.search), dark = q.has("dark");
  var systems = [["nes", "Nintendo Entertainment System", 23], ["snes", "Super Nintendo", 41], ["gb", "Game Boy", 9], ["gba", "Game Boy Advance", 17],
    ["n64", "Nintendo 64", 6], ["megadrive", "Sega Genesis", 14], ["psp", "PlayStation Portable", 3], ["switch", "Nintendo Switch", 3], ["ps2", "PlayStation 2", 5], ["gc", "GameCube", 4], ["nds", "Nintendo DS", 8],
    ["dreamcast", "Dreamcast", 3], ["gamegear", "Game Gear", 2], ["n3ds", "Nintendo 3DS", 3]];
  var words = ["Concentration", "Room", "Thwaite", "Tobu", "Libbet", "Magic", "Floor", "City", "Butano", "Racer", "Quest", "Garden", "Night", "Robot", "Island", "Star"];
  var games = [], id = 1;
  if (!q.has("empty")) systems.forEach(function (s, si) {
    for (var i = 0; i < s[2]; i++, id++) games.push({ id: id, title: words[(id * 7) % 16] + " " + words[(id * 3 + si) % 16] + (i % 5 === 0 ? " and the Very Long Subtitle" : ""),
      system: s[0], systemName: s[1], favorite: id % 9 === 0, lastPlayed: id % 6 === 0 ? 1.7e12 + id * 1e6 : 0, playTimeMinutes: id % 6 === 0 ? id * 3 : 0,
      onDevice: id % 4 !== 0, rating: (id % 5) + 0.5, year: 1985 + id % 20, genre: "Platformer", video: false, manual: false, appIcon: q.has("apps") && i % 2 === 0 });   // ?apps: every other game is an app, with its icon and name
  });
  var downloads = {};
  // The two pages, open in two tabs, talk as they do in Mirmire.
  var wire = new BroadcastChannel("porcelain");
  wire.onmessage = function (e) { window.dispatchEvent(new CustomEvent("mirmire:message", { detail: e.data })); };
  if (q.has("game")) window.addEventListener("load", function () { window.dispatchEvent(new CustomEvent("mirmire:message", { detail: { type: "state", game: Number(q.get("game")), console: q.get("console") || "", night: dark } })); });
  var colors = dark ? { primary: "#35BDF2", background: "#14181C" } : { primary: "#1BA5DE", background: "#EEF2F5" };
  window.mirmire = {
    version: 13, size: "bigpicture", host: "mirmire", theme: { dark: dark, colors: colors }, safeArea: { top: 0, right: 0, bottom: 0, left: 0 },
    storage: { get: function (k) { return localStorage.getItem("p:" + k); }, set: function (k, v) { v == null ? localStorage.removeItem("p:" + k) : localStorage.setItem("p:" + k, v); } },
    games: {
      all: function () { return games.slice(); },
      recent: function (n) { return games.filter(function (g) { return g.lastPlayed; }).sort(function (a, b) { return b.lastPlayed - a.lastPlayed; }).slice(0, n); },
      get: function (i) { var g = games.find(function (g) { return g.id === i; }); return g && Object.assign({ description: "A sample game for trying the page. You run, you jump, you find the door, and somewhere along the way it starts to feel like an afternoon well spent.", developer: "Sample Works", publisher: "Sample House", released: String(g.year), players: "1-2", playCount: 4, achievements: 24, achievementsEarned: 7 }, g); },
      art: function (i, kind) { return "/__art/" + i + "/" + kind; },
      open: function (i) { console.log("open", i); note("Opens the game's page: " + i); },
      play: function (i) { console.log("play", i); note("Starts game " + i); },
      favorite: function (i, on) { games.find(function (g) { return g.id === i; }).favorite = on; },
      download: function (i) { downloads[i] = { state: "running", done: 0 }; },
      downloading: function (i) { var d = downloads[i]; if (!d) return null; d.done = Math.min(1, d.done + 0.12); if (d.done >= 1) { d.state = "done"; games.find(function (g) { return g.id === i; }).onDevice = true; } return d; },
      cancelDownload: function (i) { delete downloads[i]; }
    },
    systems: { all: function () { return systems.filter(function (s) { return games.some(function (g) { return g.system === s[0]; }); }).map(function (s) { return { id: s[0], name: s[1], games: s[2], onDevice: s[2] }; }); },
      icon: function (i) { return "/__icon/" + i; } },
    bigPicture: { menu: function () { note("Mirmire's menu"); }, settings: function () { note("Settings"); }, search: function () { note("Search"); }, exit: function () { note("Exit"); },
      select: function (i) { localStorage.setItem("p:__selected", i == null ? "" : String(i)); },
      post: function (o) { wire.postMessage(JSON.parse(JSON.stringify(o))); }, switchPlayer: function () { note("Switch player"); }, sound: function () {}, pauseMusic: function () {},
      home: function () { return { name: "Link", animations: true, opening: false, configured: true, unit: "c", tempC: 7, code: 2 }; } },
    system: { stats: function () { return { battery: { level: 82, charging: false } }; } }
  };
  function note(t) { var n = document.createElement("div"); n.textContent = t; n.style.cssText = "position:absolute;left:50%;top:8px;transform:translateX(-50%);background:#000c;color:#fff;padding:6px 12px;border-radius:8px;font:13px sans-serif;z-index:999"; document.body.appendChild(n); setTimeout(function () { n.remove(); }, 1500); }
  var root = document.documentElement.style;
  root.setProperty("--primary", colors.primary); root.setProperty("--background", colors.background);
  var keys = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "a", Escape: "b", x: "x", y: "y", q: "l1", e: "r1", "1": "l2", "3": "r2", Tab: "select" };
  window.addEventListener("keydown", function (ev) {
    var b = keys[ev.key]; if (!b) return; ev.preventDefault();
    var e = new CustomEvent("mirmire:button", { detail: { button: b, repeat: ev.repeat }, cancelable: true });
    window.dispatchEvent(e);
    if (!e.defaultPrevented && b === "b") note("B wasn't used: Mirmire's menu opens");
  });
})();
</script>"""


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(PLUGIN), **k)

    def send_file(self, path, kind):
        data = path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        path = self.path.split("?")[0]
        if path.startswith("/__art/"):
            _, _, gid, kind = path.split("/")
            name = COVERS[int(gid) % len(COVERS)]
            if kind in ("marquee", "spine", "back"):
                return self.send_error(404)
            shot = kind in ("screenshot", "fanart", "title", "mix")
            return self.send_file(ASSETS / "games" / (f"{name}-shot.png" if shot else f"{name}-cover.jpg"), "image/png" if shot else "image/jpeg")
        if path.startswith("/__icon/"):
            f = ASSETS / "icons" / (path.split("/")[2] + ".png")
            return self.send_file(f, "image/png") if f.is_file() else self.send_error(404)
        if path == "/__render":
            return self.send_file(HERE / "tools" / "render.html", "text/html; charset=utf-8")
        if path == "/__parts":      # tools/parts.html: a model's nodes, each its own colour
            return self.send_file(HERE / "tools" / "parts.html", "text/html; charset=utf-8")
        if path.startswith("/__raw/"):  # models being worked on, from .raw (see tools/others.mjs)
            f = HERE / ".raw" / path.split("/")[2]
            return self.send_file(f, "model/gltf-binary") if f.is_file() and f.suffix == ".glb" else self.send_error(404)
        if path == "/__loads":
            return self.send_file(HERE / "tools" / "loads.html", "text/html; charset=utf-8")
        if path in ("/", "/index.html", "/companion.html"):
            f = PLUGIN / ("index.html" if path == "/" else path[1:])
            if not f.is_file():
                return self.send_error(404)
            html = f.read_text(encoding="utf-8").replace("<head>", "<head>" + MOCK, 1).encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(html)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            return self.wfile.write(html)
        return super().do_GET()

    def do_POST(self):
        """tools/render.html hands in each console's picture."""
        import base64, re
        name = self.path.rsplit("/", 1)[-1]
        if not self.path.startswith("/__save/") or not re.fullmatch(r"[a-z0-9_]{1,40}", name):
            return self.send_error(404)
        body = self.rfile.read(int(self.headers.get("Content-Length", "0"))).decode()
        (PLUGIN / "consoles").mkdir(exist_ok=True)
        (PLUGIN / "consoles" / (name + ".png")).write_bytes(base64.b64decode(body.split(",", 1)[1]))
        self.send_response(204)
        self.end_headers()

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer.request_queue_size = 128   # a page of tiles asks for many pictures at once
    ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8799), Handler).serve_forever()
