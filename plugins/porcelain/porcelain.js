// Porcelain's main screen: pages of square tiles, a dock of round buttons, folders that open as windows, and a game that
// comes up to fill the screen when it starts. The second screen's page is companion.html.
(function () {
  var m = window.mirmire, D = document, root = D.documentElement;
  var $ = function (id) { return D.getElementById(id); };
  var stage = $("stage"), wrap = $("wrap"), track = $("track"), label = $("label"), panel = $("panel");
  stage.appendChild(label);                     // the bubble also points at the dock, outside the pages

  // Pictures for what words would say (paths from Material Icons, Apache 2.0).
  var ICONS = {
    consoles: "M21.58 16.09l-1.09-7.66C20.21 6.46 18.52 5 16.53 5H7.47C5.48 5 3.79 6.46 3.51 8.43l-1.09 7.66C2.2 17.63 3.39 19 4.94 19c.68 0 1.32-.27 1.8-.75L9 16h6l2.25 2.25c.48.48 1.13.75 1.8.75 1.56 0 2.75-1.37 2.53-2.91zM11 11H9v2H8v-2H6v-1h2V8h1v2h2v1zm4-1c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm2 3c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1z",
    heart: "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z",
    star: "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z",
    clock: "M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z",
    here: "M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM10 17l-3.5-3.5 1.41-1.41L10 14.17 15.18 9l1.41 1.41L10 17z",
    away: "M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM17 13l-5 5-5-5h3V9h4v4h3z",
    search: "M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
    all: "M4 11h5V5H4v6zm0 7h5v-6H4v6zm6 0h5v-6h-5v6zm6 0h5v-6h-5v6zm-6-7h5V5h-5v6zm6-6v6h5V5h-5z",
    recent: "M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z",
    settings: "M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z",
    trophy: "M19 5h-2V3H7v2H5c-1.1 0-2 .9-2 2v1c0 2.55 1.92 4.63 4.39 4.94.63 1.5 1.98 2.63 3.61 2.96V19H7v2h10v-2h-4v-3.1c1.63-.33 2.98-1.46 3.61-2.96C19.08 12.63 21 10.55 21 8V7c0-1.1-.9-2-2-2zM5 8V7h2v3.82C5.84 10.4 5 9.3 5 8zm14 0c0 1.3-.84 2.4-2 2.82V7h2v1z",
    play: "M8 5v14l11-7z", book: "M18 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 4h5v8l-2.5-1.5L6 12V4z",
    info: "M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"
  };
  function icon(name, color) { return '<svg class="i ' + (color || "") + '" viewBox="0 0 24 24"><path d="' + ICONS[name] + '"/></svg>'; }
  function played(min) { var h = Math.floor(min / 60), r = min % 60; return (h ? h + " h " : "") + (r || !h ? r + " min" : ""); }
  function appIcon(g) { return !!g && (g.appIcon === true || /\/stream-icons\//.test(g.cover || "")); }

  var games = [], consoles = [];
  var home = { items: [], index: 0, page: 0 }, folder = { items: [], index: 0, page: 0, of: null };
  var view = "home", zone = "grid", dockAt = 2, cameFrom = "grid";
  var over = null;                              // "sheet" or "splash" while one is up
  var Wg = 0, Hg = 0, unit = 16, pages = {};
  var MODELS = window.PORCELAIN_MODELS || {};
  var calm = false;
  var DOCK = [
    { id: "favorites", name: "Favorites", icon: "heart" }, { id: "recent", name: "Recently played", icon: "recent" },
    { id: "consoles", name: "Consoles", icon: "consoles", big: true },   // the main page itself: always a way back to it
    { id: "all", name: "All games", icon: "all" },
    { id: "search", name: "Search", icon: "search" }, { id: "settings", name: "Settings", icon: "settings" }
  ];
  var HOME = 2;   // where Consoles is in the dock
  function cur() { return view === "home" ? home : folder; }

  // ---------------------------------------------------------------- the library

  function load(keep) {
    games = m.games.all().sort(function (a, b) { return a.title.localeCompare(b.title); });
    consoles = m.systems.all();
    // The home pages are the consoles alone; the last games played are behind the dock's clock.
    home.items = consoles.map(function (s) { return { key: "c:" + s.id, console: s }; });
    if (keep && keep.home) home.index = Math.max(0, home.items.findIndex(function (it) { return it.key === keep.home; }));
    if (view === "folder") fill(folder.of, keep && keep.game);
    $("empty").textContent = "No games yet. Press Start, then All settings, to add a library.";
    $("empty").classList.toggle("show", !games.length);
  }
  function gamesOf(f) {
    if (f.id === "recent") return games.filter(function (g) { return g.lastPlayed; }).sort(function (a, b) { return b.lastPlayed - a.lastPlayed; }).slice(0, 60);
    if (f.id === "favorites") return games.filter(function (g) { return g.favorite; });
    if (f.system) return games.filter(function (g) { return g.system === f.system; });
    return games;
  }
  function fill(f, game) {
    folder.of = f;
    folder.items = gamesOf(f).map(function (g) { return { key: "g:" + g.id, game: g }; });
    folder.index = Math.max(0, folder.items.findIndex(function (it) { return it.game.id === game; }));
  }
  function folderFor(id) {
    if (!id) return null;
    var d = DOCK.find(function (b) { return b.id === id; });
    if (d) return d.id === "consoles" ? null : { id: d.id, name: d.name, icon: d.icon };
    var s = consoles.find(function (c) { return "console:" + c.id === id; });
    return s ? { id: id, name: s.name, system: s.id } : null;
  }

  // ---------------------------------------------------------------- laying the pages out

  function layout() {
    var W = root.clientWidth, H = root.clientHeight;
    unit = Math.max(10, Math.min(H / 26, W / 40));
    root.style.fontSize = unit + "px";
    root.classList.toggle("narrow", W < unit * 44);
    root.classList.toggle("tall", W < H);
    root.classList.add("still");
    Wg = wrap.clientWidth; Hg = wrap.clientHeight;
    [home, folder].forEach(function (p) {
      var inFolder = p === folder, tall = Wg < Hg;
      var room = unit * 2.5, availH = Hg - room - unit * (inFolder ? 1.3 : .7), availW = Wg - unit * (inFolder ? 6.4 : 6.4);
      var gx = inFolder ? .3 : .34, gy = .26;
      p.cols = tall ? 4 : 5; p.rows = 3;
      var side = inFolder && !tall ? 2.15 : 0;    // the stand beside an open folder's tiles, in tiles
      // A wide screen's tiles are as tall as three rows allow, which leaves room beside them: as many more fit in a
      // row as that room takes, up to eight.
      if (!tall) p.cols = Math.max(5, Math.min(8, Math.floor((availW / (availH / (p.rows + gy * (p.rows - 1))) - side + gx) / (1 + gx))));
      var t = availW / (p.cols + gx * (p.cols - 1) + side);
      if (tall) p.rows = Math.max(2, Math.floor((availH / t + gy) / (1 + gy)));
      t = Math.min(t, availH / (p.rows + gy * (p.rows - 1)));
      p.tile = t; p.gx = t * gx; p.gy = t * gy; p.per = p.cols * p.rows;
      p.w = p.cols * t + (p.cols - 1) * p.gx; p.h = p.rows * t + (p.rows - 1) * p.gy;
      p.side = side * t;
      p.x0 = (Wg - p.w - p.side) / 2 + p.side; p.y0 = room + (availH - p.h) / 2;
    });
    root.classList.toggle("plinth", folder.side > 0);
    $("plinth").style.cssText = "left:" + (folder.x0 - folder.side) + "px;top:" + folder.y0 + "px;width:" + (folder.side - folder.gx) + "px;height:" + folder.h + "px";
    var pad = unit * 1.1;
    panel.style.cssText = "left:" + (folder.x0 - folder.side - pad * 1.5) + "px;top:" + (folder.y0 - pad) + "px;width:" + (folder.w + folder.side + pad * 3) + "px;height:" + (folder.h + pad * 2) + "px";
    redraw();
    setTimeout(function () { root.classList.remove("still"); }, 30);
  }

  function count(p) { return Math.max(1, Math.ceil(p.items.length / p.per)); }

  /** Throws the pages away and draws the open one and its neighbours again. */
  function redraw() {
    track.innerHTML = ""; pages = {};
    var p = cur();
    p.index = Math.max(0, Math.min(p.items.length - 1, p.index));
    p.page = Math.floor(Math.max(0, p.index) / p.per);
    root.classList.toggle("folder", view === "folder");
    drawPages(); mark();
  }

  /** The tiles on screen arrive again, in a wave: when the menu opens, and when a folder opens or closes. */
  function arrive() {
    if (calm) return;
    track.classList.remove("arrive"); void track.offsetWidth; track.classList.add("arrive");
    clearTimeout(arrive.t); arrive.t = setTimeout(function () { track.classList.remove("arrive"); }, 900);
  }

  function drawPages() {
    var p = cur(), n = count(p);
    track.style.transform = "translateX(" + (-p.page * Wg) + "px)";
    Object.keys(pages).forEach(function (k) { if (Math.abs(k - p.page) > 1) { pages[k].remove(); delete pages[k]; } });
    for (var k = Math.max(0, p.page - 1); k <= Math.min(n - 1, p.page + 1); k++) if (!pages[k]) pages[k] = pageEl(p, k);
    var dots = $("dots");
    dots.innerHTML = n > 12 ? "" : new Array(n + 1).join("<i></i>");
    if (dots.children[p.page]) dots.children[p.page].className = "on";
    dots.classList.toggle("few", n < 2);
    $("prev").classList.toggle("off", p.page === 0);
    $("next").classList.toggle("off", p.page >= n - 1);
  }

  function pageEl(p, k) {
    var el = D.createElement("div");
    el.className = "page";
    el.style.cssText = "left:" + k * Wg + "px;width:" + Wg + "px";
    for (var s = 0; s < p.per; s++) {
      var i = k * p.per + s, it = p.items[i], t = D.createElement("div");
      t.className = "tile";
      t.style.cssText = "left:" + (p.x0 + (s % p.cols) * (p.tile + p.gx)) + "px;top:" + (p.y0 + Math.floor(s / p.cols) * (p.tile + p.gy)) + "px;width:" + p.tile + "px;height:" + p.tile +
        "px;font-size:" + p.tile * .22 + "px";
      t.style.setProperty("--n", (s % p.cols) + Math.floor(s / p.cols));   // tiles arrive corner first, in a wave
      if (!it) t.className += " slot";
      else { t.dataset.i = i; dress(t, it, p.tile); }
      el.appendChild(t);
    }
    track.appendChild(el);
    return el;
  }

  /** What's on a tile: a game's box, or a console's picture under a folder's tab. */
  function dress(t, it, size) {
    var inner = t.appendChild(D.createElement("div")), px = Math.min(600, Math.round(size * (window.devicePixelRatio || 1)));
    inner.className = "in";
    var name = inner.appendChild(D.createElement("span")), img = new Image();
    name.className = "name";
    var words = name.appendChild(D.createElement("span"));   // its own box, so a long title can stop at a few lines
    if (it.game) {
      var g = it.game, app = appIcon(g);
      words.textContent = g.title;
      t.className += (g.onDevice ? "" : " away") + (app ? " app" : "");
      img.onload = function () {
        var r = img.naturalWidth / img.naturalHeight;
        if (!app) { name.remove(); if (r < .8 || r > 1.25) img.className = "whole"; }   // a tall or wide box is shown whole, not cropped square
        img.classList.add("in");                                                        // shown only once it has its fit
      };
      img.src = m.games.art(g.id, "box", px);
      if (g.favorite) t.insertAdjacentHTML("beforeend", '<i class="tag l">' + icon("heart", "heart") + "</i>");
      if (!g.onDevice) t.insertAdjacentHTML("beforeend", '<i class="tag r">' + icon("away") + "</i>");
    } else {
      var s = it.console;
      t.className += " console";
      words.textContent = s.name;
      inner.insertAdjacentHTML("afterbegin", '<i class="tab"></i>');
      img.onload = function () { name.remove(); img.classList.add("in"); };
      if (MODELS[s.id]) { t.className += " real"; img.src = "consoles/" + MODELS[s.id] + ".png"; }
      else img.src = m.systems.icon(s.id, px);
      t.insertAdjacentHTML("beforeend", '<i class="count">' + s.games + "</i>");
    }
    img.onerror = function () { img.remove(); };
    inner.appendChild(img);
  }

  function tileAt(i) { return track.querySelector('.tile[data-i="' + i + '"]'); }

  // ---------------------------------------------------------------- the cursor

  var later = {};
  function soon(key, ms, fn) { clearTimeout(later[key]); later[key] = setTimeout(fn, ms); }

  /** Puts the ring and the name bubble on whatever is selected, and tells Mirmire and the second screen. */
  function mark() {
    var p = cur(), on = D.querySelectorAll(".tile.on, .rb.on");
    for (var k = 0; k < on.length; k++) on[k].classList.remove("on");
    var it = p.items[p.index], el, text = "";
    if (zone === "dock") { el = $("round").children[dockAt]; text = DOCK[dockAt].name; }
    else if (it) { el = tileAt(p.index); text = it.game ? it.game.title : it.console.name; }
    else if (view === "folder") text = "";
    if (el) el.classList.add("on");
    turning(it, el);
    point(el, text);
    hints(zone === "grid" ? it : null);
    var g = zone === "grid" && it && it.game;
    soon("place", 180, function () {
      m.bigPicture.select(g ? g.id : null);
      save();
      tell();
    });
  }

  /** The one console that turns: the selected folder's, on its tile, or the open folder's, on its stand. */
  function turning(it, el) {
    var live = D.querySelectorAll(".live");
    for (var k = 0; k < live.length; k++) live[k].classList.remove("live");
    var C = window.Console3D;
    if (!C) return;
    var host = null, id = "";
    if (view === "folder") { if (folder.of.system && folder.side) { host = $("stand"); id = folder.of.system; } }
    else if (zone === "grid" && it && it.console && el) { host = el.querySelector(".in"); id = it.console.id; }
    if (!host || !MODELS[id]) { C.show(null); return; }
    var mark = host === $("stand") ? host : el;
    C.show(host, id, { still: calm, done: function () { mark.classList.add("live"); } });
  }
  window.addEventListener("console3d", function () { mark(); });

  function point(el, text) {
    if (!el || !text || over) { label.classList.remove("show"); return; }
    label.firstChild.textContent = text;
    var x = 0, y = 0, n = el;
    while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    if (el.classList.contains("tile")) x -= cur().page * Wg;
    var w = label.offsetWidth, h = label.offsetHeight, cx = x + el.offsetWidth / 2;
    var left = Math.max(unit * .4, Math.min(stage.clientWidth - w - unit * .4, cx - w / 2));
    var top = y - h - el.offsetWidth * .05 - unit * .85;
    label.classList.toggle("under", top < 0);
    if (top < 0) top = y + el.offsetHeight + el.offsetWidth * .05 + unit * .85;
    label.style.transform = "translate(" + left + "px," + top + "px)";
    label.style.setProperty("--tip", (cx - left) + "px");
    label.classList.add("show");
  }

  function hints(it) {
    var l = "";
    if (it && it.game) l = "<span><b>A</b>Start</span><span><b>Y</b>Details</span><span><b>X</b>" + icon("heart", "heart") + "</span>";
    else if (it) l = "<span><b>A</b>Open</span>";
    else if (zone === "dock") l = "<span><b>A</b>Open</span>";
    if (view === "folder") l += "<span><b>B</b>Close</span>";
    $("hintl").innerHTML = l;
    $("hintr").innerHTML = "<span><b>L</b><b>R</b>Page</span><span><b>Select</b>Search</span>";
  }

  function select(i) {
    var p = cur();
    if (!p.items.length) { mark(); return; }
    p.index = Math.max(0, Math.min(p.items.length - 1, i));
    var page = Math.floor(p.index / p.per);
    if (page !== p.page) { p.page = page; drawPages(); }
    mark();
  }

  function turn(by) {
    var p = cur(), page = p.page + by;
    if (page < 0 || page >= count(p)) return false;
    zone = "grid";
    select(Math.min(p.items.length - 1, page * p.per + (p.index % p.per)));
    return true;
  }

  function move(b) {
    var p = cur(), i = p.index, slot = i % p.per, col = slot % p.cols, row = Math.floor(slot / p.cols), n = p.items.length;
    if (!n) { if (b === "down") toDock(); return; }
    if (b === "left") { if (col > 0) select(i - 1); else if (p.page > 0) select(Math.min(n - 1, (p.page - 1) * p.per + row * p.cols + p.cols - 1)); }
    else if (b === "right") {
      if (col < p.cols - 1 && i + 1 < n) select(i + 1);
      else if (p.page < count(p) - 1) select(Math.min(n - 1, (p.page + 1) * p.per + row * p.cols));
    }
    else if (b === "up") { if (row > 0) select(i - p.cols); }
    else if (b === "down") {
      if (row < p.rows - 1 && i + p.cols < n) select(i + p.cols);
      else if (row < p.rows - 1 && Math.floor((n - 1) / p.per) === p.page && Math.floor(((n - 1) % p.per) / p.cols) > row) select(n - 1);
      else toDock(col);
    }
  }
  function toDock(col) {
    zone = "dock";
    if (col != null) dockAt = Math.round(col / Math.max(1, cur().cols - 1) * (DOCK.length - 1));
    mark();
  }

  /** L2 and R2 in a folder kept in ABC order: the next or the previous first letter. Elsewhere, a few pages at once. */
  function leap(by) {
    var p = cur(), n = p.items.length;
    if (!n) return;
    if (view !== "folder" || folder.of.id === "recent") { select(by > 0 ? Math.min(n - 1, p.index + p.per * 3) : Math.max(0, p.index - p.per * 3)); return; }
    var letter = function (i) { var c = p.items[i].game.title.charAt(0).toUpperCase(); return c >= "A" && c <= "Z" ? c : "#"; };
    var i = p.index, at = letter(i);
    if (by > 0) { while (i < n - 1 && letter(i) === at) i++; }
    else { while (i > 0 && letter(i) === at) i--; at = letter(i); while (i > 0 && letter(i - 1) === at) i--; }
    select(i);
  }

  // ---------------------------------------------------------------- folders

  var zoom = $("zoom");
  function box(el) { var r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; }
  /** The pane at [r], as a move and a stretch of where it lies ([base]): nothing is laid out again while it travels. */
  function put(r, opacity, base) {
    zoom.style.transform = "translate(" + (r.left - base.left) + "px," + (r.top - base.top) + "px) scale(" + r.width / base.width + "," + r.height / base.height + ")";
    zoom.style.opacity = opacity;
  }
  /** A pane that grows from one place to another, to carry the eye; then [done]. */
  function carry(from, to, done) {
    if (calm || !from || !to) { done(); return; }
    var base = from.width * from.height > to.width * to.height ? from : to;     // laid out at the larger, so it stays sharp
    if (base.width < 1 || base.height < 1) { done(); return; }
    zoom.classList.remove("go");
    zoom.style.left = base.left + "px"; zoom.style.top = base.top + "px"; zoom.style.width = base.width + "px"; zoom.style.height = base.height + "px";
    put(from, .9, base);
    zoom.offsetWidth;
    zoom.classList.add("go"); put(to, 1, base);
    setTimeout(function () { zoom.style.opacity = 0; done(); }, 250);   // faded first: [done] may carry again
  }

  function openFolder(f, el, game) {
    if (!f) return;
    cameFrom = zone;
    var from = el && box(el);
    fill(f, game);
    carry(from, box(panel), function () {
      view = "folder"; zone = "grid";
      crumb(f);
      $("empty").textContent = f.id === "favorites" ? "No favorites yet. Press X on a game to add it." : "Nothing here yet.";
      $("empty").classList.toggle("show", !folder.items.length);
      redraw(); arrive();
    });
  }
  /** The open folder's name and picture: along the top, and on the stand beside its games. */
  function crumb(f) {
    $("crumbname").textContent = $("pname").textContent = f.name;
    $("crumbcount").textContent = folder.items.length;
    $("pcount").textContent = folder.items.length + (folder.items.length === 1 ? " game" : " games");
    var ic = $("crumbicon"), st = $("standimg");
    ic.style.display = f.system ? "" : "none";
    if (f.system) ic.src = m.systems.icon(f.system, 96);
    $("stand").className = f.system ? (MODELS[f.system] ? "real" : "") : "glyph";
    st.style.display = f.system ? "" : "none";
    if (f.system) st.src = MODELS[f.system] ? "consoles/" + MODELS[f.system] + ".png" : m.systems.icon(f.system, 300);
    var old = $("stand").querySelector("svg"); if (old) old.remove();
    if (!f.system) $("stand").insertAdjacentHTML("beforeend", icon(f.icon || "all"));
  }
  /** Where the open section goes back to: its own button in the dock, or the middle one for a console's folder. */
  function homeOf(f) {
    var i = DOCK.findIndex(function (b) { return b.id === f.id; });
    return $("round").children[i < 0 ? HOME : i];
  }
  /** The open section shrinks into [to] (a place on screen), its tiles gone at once; then [done]. */
  function shrink(to, done) {
    var from = box(panel);
    root.classList.add("swap");
    carry(from, to, function () { root.classList.remove("swap"); done(); });
  }
  function closeFolder() {
    var from = !calm && box(panel), fromDock = cameFrom === "dock", was = folder.of;
    view = "home"; zone = fromDock ? "dock" : "grid";
    $("empty").classList.remove("show");
    load({ home: home.items[home.index] && home.items[home.index].key });
    $("empty").classList.toggle("show", !games.length);
    redraw(); arrive();
    // The window closes back into what it opened from: its console's tile, or its button in the dock.
    var to = fromDock ? homeOf(was) : tileAt(home.index);
    if (from && to) carry(from, box(to), function () {});
  }

  function act(it, el) {
    if (!it) return;
    if (el && !calm) { el.classList.add("press"); setTimeout(function () { el.classList.remove("press"); }, 170); }
    if (it.game) launch(it.game, el);
    else openFolder(folderFor("console:" + it.console.id), el);
  }
  function dock(i) {
    var b = DOCK[i], el = $("round").children[i];
    if (b.id === "search") m.bigPicture.search();
    else if (b.id === "settings") m.bigPicture.settings();
    else if (b.id === "consoles") {
      // The main page: whatever section is open closes back into this button, and the cursor goes to the consoles.
      dockAt = i;
      if (view === "folder") { cameFrom = "dock"; closeFolder(); }
      zone = "grid"; mark(); save();
    }
    else if (view === "folder" && folder.of.id === b.id) return;
    else {
      var open = function () { if (view === "folder") view = "home"; zone = "dock"; dockAt = i; openFolder(folderFor(b.id), el); };
      // Another section is open: it shrinks down into its own button first, then the new one opens from its button.
      if (view === "folder" && !calm) shrink(box(homeOf(folder.of)), open); else open();
    }
  }

  function favorite(g) {
    g.favorite = !g.favorite;
    m.games.favorite(g.id, g.favorite);
    if (view === "folder" && folder.of.id === "favorites") { fill(folder.of, g.id); crumb(folder.of); $("empty").classList.toggle("show", !folder.items.length); }
    redraw();
  }

  // ---------------------------------------------------------------- a game's card

  var sheetGame = null, sheetAt = 0, sheetDo = [];
  function sheet(g) {
    var full = m.games.get(g.id) || g;
    sheetGame = g; over = "sheet"; sheetAt = 0;
    label.classList.remove("show");
    $("sheetart").src = m.games.art(g.id, "box", 600);
    $("sheettitle").textContent = g.title;
    var facts = [g.systemName, full.released || (g.year ? String(g.year) : ""), g.genre, full.developer].filter(Boolean).map(function (t) {
      var s = D.createElement("span"); s.textContent = t; return s.outerHTML;
    });
    if (g.rating) facts.push("<span>" + icon("star", "star") + g.rating.toFixed(1) + "</span>");
    if (g.playTimeMinutes) facts.push("<span>" + icon("clock") + played(g.playTimeMinutes) + "</span>");
    if (full.achievements) facts.push("<span>" + icon("trophy", "star") + (full.achievementsEarned || 0) + " / " + full.achievements + "</span>");
    facts.push("<span>" + icon(g.onDevice ? "here" : "away", g.onDevice ? "here" : "") + (g.onDevice ? "On this device" : "Not downloaded") + "</span>");
    $("sheetmeta").innerHTML = facts.join("");
    $("sheettext").textContent = full.description || "";
    sheetButtons();
    $("sheet").hidden = false;
    tell();
  }
  function sheetButtons() {
    var g = sheetGame;
    sheetDo = [
      { text: g.onDevice ? "Start" : "Download and start", icon: "play", main: true, run: function () { closeSheet(); launch(g); } },
      { text: g.favorite ? "Remove favorite" : "Favorite", icon: "heart", color: "heart", run: function () { favorite(g); sheetButtons(); } }
    ];
    if (g.manual && m.games.manual) sheetDo.push({ text: "Manual", icon: "book", run: function () { m.games.manual(g.id); } });
    sheetDo.push({ text: "More in Mirmire", icon: "info", run: function () { m.games.open(g.id); } });
    $("sheetbuttons").innerHTML = sheetDo.map(function (b, i) {
      return '<button class="sb' + (b.main ? " main" : "") + (i === sheetAt ? " on" : "") + '" data-sb="' + i + '">' + icon(b.icon, b.main ? "" : b.color) + "<span></span></button>";
    }).join("");
    sheetDo.forEach(function (b, i) { $("sheetbuttons").children[i].lastChild.textContent = b.text; });
  }
  function closeSheet() { $("sheet").hidden = true; over = null; sheetGame = null; mark(); }

  // ---------------------------------------------------------------- a game starting

  var starting = null;
  function launch(g, el, carried) {
    if (el && !calm) { over = "splash"; label.classList.remove("show"); carry(box(el), { left: 0, top: 0, width: root.clientWidth, height: root.clientHeight }, function () { over = null; launch(g, null, true); }); return; }
    over = "splash"; starting = { game: g };
    label.classList.remove("show");
    var art = $("splashart");
    art.style.visibility = "";
    art.onerror = function () { art.style.visibility = "hidden"; };
    art.src = m.games.art(g.id, "box", 600);
    $("splashtitle").textContent = g.title;
    $("splashbar").className = "";
    $("splashbar").firstChild.style.width = "";
    $("splashhint").innerHTML = "<b>B</b> Cancel";
    // Behind the pane that grew over the page it is simply there: fading in as that fades out would show the tiles between.
    $("splash").className = carried ? "direct" : "";
    $("splash").hidden = false;
    // The game is loaded for real where there's a model of its console: shown over it, then put in.
    var C = window.Console3D;
    if (!calm && C && C.stage) {
      var noise = function (name) { try { if (m.bigPicture.sound) m.bigPicture.sound(name); } catch (e) {} };
      starting.stage = C.stage($("splashstage"), g.system, m.games.art(g.id, "box", 400), {
        real: function () { $("splash").classList.add("real"); },
        ready: function () { arm(g); },
        seated: function () { noise("insert"); },
        power: function () { noise("power"); },
        close: function () { $("splash").classList.add("close"); },
        leaving: function () { $("splash").classList.add("leaving"); },
        done: function () { go(g); }
      });
      if (starting.stage) $("splash").className = carried ? "staged direct" : "staged";
    }
    tell();
    if (!g.onDevice && m.games.download) {
      $("splashsub").textContent = "Downloading…";
      $("splashbar").className = "real";
      $("splashbar").firstChild.style.width = "0%";
      m.games.download(g.id);
      starting.loading = setInterval(function () {
        var d = m.games.downloading(g.id);
        if (!d) return;
        $("splashbar").firstChild.style.width = Math.round((d.done || 0) * 100) + "%";
        if (d.state === "done") { clearInterval(starting.loading); starting.loading = 0; g.onDevice = true; ready(g); }
        else if (d.state === "failed") { clearInterval(starting.loading); starting.loading = 0; $("splashsub").textContent = d.error || "The download didn't finish."; $("splashhint").innerHTML = "<b>B</b> Back"; }
        else $("splashsub").textContent = d.state === "waiting" ? "Waiting to download…" : "Downloading… " + Math.round((d.done || 0) * 100) + "%";
      }, 500);
    } else {
      $("splashsub").textContent = g.systemName || "";
      ready(g);
    }
  }
  /** The game is on the device: into the console it goes, and then it starts. Without a console to show, after a moment. */
  function ready(g) {
    if (!starting || starting.game !== g) return;
    $("splashbar").className = "";
    $("splashsub").textContent = g.systemName || "";
    if (starting.stage) { starting.going = true; starting.stage.insert(); arm(g); }
    else starting.timer = setTimeout(function () { go(g); }, calm ? 0 : 1100);
  }
  /** Starts the game anyway if the scene never ends: counted from when the scene is ready (its model can take a
   *  moment to read), for its whole length and half as much again, so no scene is cut short. */
  function arm(g) {
    if (!starting || starting.game !== g || !starting.going || starting.gone) return;
    clearTimeout(starting.timer);
    var long = starting.stage && starting.stage.length ? starting.stage.length * 1500 + 3000 : 0;   // a slow device plays it slower
    starting.timer = setTimeout(function () { go(g); }, Math.max(6000, long));
  }
  /** Hands the game to Mirmire. The screen stays up until the game covers it; when the player is back, it's gone. */
  function go(g) {
    if (!starting || starting.game !== g || starting.gone) return;
    clearTimeout(starting.timer);
    starting.gone = true;
    $("splashbar").className = ""; $("splashbar").firstChild.style.width = "";
    $("splashsub").textContent = g.systemName || "";
    $("splashhint").textContent = "";
    m.games.play(g.id);
    starting.timer = setTimeout(endSplash, 9000);
  }
  function endSplash() {
    if (!starting) return;
    clearTimeout(starting.timer);
    if (starting.loading) { clearInterval(starting.loading); if (m.games.cancelDownload) m.games.cancelDownload(starting.game.id); }
    if (starting.stage) starting.stage.stop();
    var gone = starting.gone;
    starting = null; over = null;
    var sp = $("splash");
    if (gone || calm) sp.hidden = true;
    else {            // cancelled: it fades away rather than cutting to the tiles
      sp.classList.add("closing");
      clearTimeout(endSplash.t);
      endSplash.t = setTimeout(function () { if (!starting) { sp.hidden = true; sp.classList.remove("closing"); } }, 220);
    }
    mark();
  }
  D.addEventListener("visibilitychange", function () { if (!D.hidden && starting && starting.gone) endSplash(); });

  // ---------------------------------------------------------------- buttons

  window.addEventListener("mirmire:button", function (e) {
    var b = e.detail.button, p = cur(), it = p.items[p.index];
    if (intro) { introOver(); arrive(); return; }        // the opening ends at the first press, which does nothing else
    if (over === "splash" && !starting) { /* on its way up */ }
    else if (over === "splash") {
      if (b === "b") { if (starting && starting.gone) return; endSplash(); }
      else if (b === "a" && starting && !starting.loading && !starting.stage) go(starting.game);
    } else if (over === "sheet") {
      if (b === "up" || b === "left") { sheetAt = Math.max(0, sheetAt - 1); sheetButtons(); }
      else if (b === "down" || b === "right") { sheetAt = Math.min(sheetDo.length - 1, sheetAt + 1); sheetButtons(); }
      else if (b === "a") sheetDo[sheetAt].run();
      else if (b === "x") { favorite(sheetGame); sheetButtons(); }
      else if (b === "b" || b === "y") closeSheet();
    } else if (b === "l1") turn(-1);
    else if (b === "r1") turn(1);
    else if (b === "l2") { zone = "grid"; leap(-1); }
    else if (b === "r2") { zone = "grid"; leap(1); }
    else if (b === "select") m.bigPicture.search();
    else if (zone === "dock") {
      if (b === "left") { dockAt = Math.max(0, dockAt - 1); mark(); }
      else if (b === "right") { dockAt = Math.min(DOCK.length - 1, dockAt + 1); mark(); }
      else if (b === "up") { zone = "grid"; mark(); }
      else if (b === "a") dock(dockAt);
      else if (b === "b") { if (view === "folder") closeFolder(); else { zone = "grid"; mark(); } }
      else if (b !== "down") return;
    } else if (b === "left" || b === "right" || b === "up" || b === "down") move(b);
    else if (b === "a") act(it, tileAt(p.index));
    else if (b === "y") { if (it && it.game) sheet(it.game); }
    else if (b === "x") { if (it && it.game) favorite(it.game); }
    else if (b === "b") {
      if (view === "folder") closeFolder();
      else if (p.index > 0) select(0);
      else return;                              // nowhere to go back to: Mirmire opens its menu
    } else return;
    e.preventDefault();
  });

  // ---------------------------------------------------------------- fingers

  var swiped = false, down = null;
  wrap.addEventListener("pointerdown", function (e) { down = { x: e.clientX, y: e.clientY }; swiped = false; });
  wrap.addEventListener("pointerup", function (e) {
    if (!down) return;
    var dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
    if (Math.abs(dx) > unit * 2.5 && Math.abs(dx) > Math.abs(dy) * 1.5) { swiped = true; turn(dx < 0 ? 1 : -1); }
  });
  D.addEventListener("click", function (e) {
    if (swiped) { swiped = false; return; }
    var t = e.target, tile = t.closest(".tile[data-i]"), rb = t.closest(".rb"), sb = t.closest("[data-sb]");
    if (over === "splash") { if (starting && !starting.gone) endSplash(); }
    else if (over === "sheet") { if (sb) { sheetAt = Number(sb.dataset.sb); sheetDo[sheetAt].run(); } else if (!t.closest(".card")) closeSheet(); }
    else if (t.closest("#prev")) turn(-1);
    else if (t.closest("#next")) turn(1);
    else if (t.closest("#player")) { if (m.bigPicture.switchPlayer) m.bigPicture.switchPlayer(); else m.bigPicture.menu(); }
    else if (rb) { var i = Array.prototype.indexOf.call($("round").children, rb); if (zone === "dock" && dockAt === i || true) { zone = "dock"; dockAt = i; mark(); dock(i); } }
    else if (tile) {
      var n = Number(tile.dataset.i), p = cur();
      if (zone === "grid" && n === p.index) act(p.items[n], tile); else { zone = "grid"; select(n); }
    }
    else if (view === "folder" && !t.closest("#panel") && t.closest("#wrap")) closeFolder();
  });
  // Hold a game for its card.
  var held = 0;
  wrap.addEventListener("pointerdown", function (e) {
    var tile = e.target.closest(".tile[data-i]");
    clearTimeout(held);
    if (tile) held = setTimeout(function () {
      var it = cur().items[Number(tile.dataset.i)];
      if (it && it.game && down) { swiped = true; zone = "grid"; select(Number(tile.dataset.i)); sheet(it.game); }
    }, 550);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { wrap.addEventListener(n, function () { clearTimeout(held); }); });

  // ---------------------------------------------------------------- the strip along the top

  function tick() {
    var now = new Date(), t = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    $("clock").innerHTML = t.replace(":", "<b>:</b>");
    $("date").textContent = now.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  }
  function power() {
    var b = null;
    try { b = m.system && m.system.stats().battery; } catch (e) {}
    var el = $("battery");
    if (!b || b.level == null) { el.className = ""; return; }
    el.className = "on" + (b.charging ? " charging" : b.level <= 15 ? " low" : "");
    el.firstChild.style.width = Math.max(8, b.level * .84) + "%";
  }
  function who() {
    var h = null;
    try { h = m.bigPicture.home && m.bigPicture.home(); } catch (e) {}
    $("player").classList.toggle("none", !h || !h.name);
    calm = (h && h.animations === false) || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    root.classList.toggle("calm", calm);
    if (!h || !h.name) return;
    $("who").textContent = h.name;
    $("face").textContent = h.avatar ? "" : h.name.charAt(0).toUpperCase();
    $("face").style.backgroundImage = h.avatar ? 'url("' + h.avatar + '")' : "";
  }
  function look() { root.classList.toggle("night", !!(m.theme && m.theme.dark)); }

  // ---------------------------------------------------------------- remembering, and the second screen

  function save() {
    var p = cur(), it = p.items[p.index];
    m.storage.set("place", JSON.stringify({ view: view, folder: view === "folder" ? folder.of.id : "", game: view === "folder" && it ? it.game.id : 0,
      home: home.items[home.index] ? home.items[home.index].key : "", zone: zone, dock: dockAt, from: cameFrom }));
  }
  /** Tells the second screen's page what's selected. On a Mirmire without that page, this does nothing. */
  function tell() {
    if (!m.bigPicture.post) return;
    var p = cur(), it = zone === "grid" ? p.items[p.index] : null, g = sheetGame || (starting && starting.game) || (it && it.game) || null;
    m.bigPicture.post({ type: "state", view: view, folder: view === "folder" ? folder.of.name : "", game: g ? g.id : 0,
      console: it && it.console ? it.console.id : "", starting: over === "splash", night: root.classList.contains("night") });
  }
  // What a tap on the second screen asks for.
  window.addEventListener("mirmire:message", function (e) {
    var d = e.detail || {}, g = games.find(function (x) { return x.id === d.game; });
    if (d.type === "hello") { tell(); return; }
    if (d.type !== "do" || over === "splash") return;
    if (over === "sheet") closeSheet();
    if (d.action === "play" && g) launch(g);
    else if (d.action === "favorite" && g) { favorite(g); tell(); }
    else if (d.action === "details" && g) sheet(g);
    else if (d.action === "folder") { if (view === "folder") closeFolder(); zone = "dock"; dockAt = Math.max(0, DOCK.findIndex(function (b) { return b.id === d.folder; })); mark(); dock(dockAt); }
    else if (d.action === "search") m.bigPicture.search();
    else if (d.action === "settings") m.bigPicture.settings();
    else if (d.action === "menu") m.bigPicture.menu();
  });

  // ---------------------------------------------------------------- starting up

  $("round").innerHTML = DOCK.map(function (b) { return '<button class="rb' + (b.big ? " big" : "") + '">' + icon(b.icon) + "</button>"; }).join("");
  window.addEventListener("resize", layout);
  window.addEventListener("mirmire:safearea", layout);
  window.addEventListener("mirmire:library", function () {
    var p = cur(), it = p.items[p.index];
    load({ home: home.items[home.index] && home.items[home.index].key, game: view === "folder" && it ? it.game.id : 0 });
    if (view === "folder") crumb(folder.of);      // its count too: the library may have arrived after the section opened
    redraw(); arrive();
  });
  window.addEventListener("mirmire:theme", look);
  window.addEventListener("mirmire:home", who);
  setInterval(tick, 10000); setInterval(power, 60000);
  look(); who(); tick(); power();

  var place = {};
  try { place = JSON.parse(m.storage.get("place")) || {}; } catch (e) {}
  layout();
  load({ home: place.home });
  var back = place.view === "folder" && folderFor(place.folder);
  if (back) {
    view = "folder"; cameFrom = place.from === "dock" ? "dock" : "grid"; dockAt = place.dock == null ? 2 : place.dock;
    fill(back, place.game);
    crumb(back);
    $("empty").classList.toggle("show", !folder.items.length);
  } else if (place.zone === "dock") { zone = "dock"; dockAt = place.dock == null ? 2 : place.dock; }
  layout();

  // The opening, once as the page loads: the mark, then the tiles arrive behind it. Any button or touch ends it early.
  var intro = $("intro");
  function introOver() {
    if (!intro) return;
    var el = intro; intro = null;
    el.hidden = true; el.remove();
    D.removeEventListener("pointerdown", introOver, true);
  }
  if (calm) introOver();
  else {
    intro.hidden = false;
    D.addEventListener("pointerdown", introOver, true);
    setTimeout(function () { if (intro) arrive(); }, 1450);
    setTimeout(introOver, 2100);
  }
})();
