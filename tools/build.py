#!/usr/bin/env python3
"""Checks every plugin in plugins/ and builds what Mirmire downloads: dist/index.json and one ZIP per plugin.

    python3 tools/build.py            check and build into dist/
    python3 tools/build.py --check    check only (what a pull request runs)

No dependencies beyond Python 3.8.
"""
import hashlib
import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLUGINS = ROOT / "plugins"
DIST = ROOT / "dist"

API = 15                      # the newest window.mirmire API a released Mirmire offers
MAX_BYTES = 20 * 1024 * 1024  # Base budget, plus up to this much for scene music
ID = re.compile(r"^[a-z0-9][a-z0-9-]{1,39}$")
HOST = re.compile(r"^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$")
ICON = re.compile(r"^[A-Za-z0-9_./-]{1,80}\.(png|jpe?g|webp)$", re.I)
SIZES = {"small", "wide", "medium", "large", "tall", "full"}
PERMISSIONS = {"internet", "library", "achievements", "ai", "emulators", "system", "romm", "homeassistant", "homecontext"}
SHOT = re.compile(r"^[a-z0-9][a-z0-9-]{1,80}\.(png|jpe?g|webp)$")
MAX_SHOTS = 6                 # how many of its pictures Mirmire shows before a plugin is installed
KINDS = {"widget", "bigpicture"}  # a widget for the Home page (the default), or a whole Big Picture
BIG_PICTURE_API = 4               # the first window.mirmire with Big Picture plugins
KEYS = {"id", "name", "author", "version", "description", "entry", "sizes", "defaultSize", "permissions", "settings", "sites", "api", "icon", "kind", "sounds", "music", "soundtrack", "edgeToEdge", "category", "dialogs", "secondScreen", "nowPlaying"}
# A Big Picture's own menu sounds, named as a theme names them; any it leaves out stay the player's theme's.
SOUNDS = {"opening", "move", "select", "back", "tab", "menu", "favorite", "launch", "edge"}
AUDIO = re.compile(r"^[A-Za-z0-9_./-]{1,80}\.(wav|ogg|mp3)$", re.I)
# Files a plugin's pages can use; anything else (apps, archives, scripts for a computer) doesn't belong in one.
EXTENSIONS = {"html", "htm", "js", "mjs", "css", "json", "svg", "png", "jpg", "jpeg", "gif", "webp",
              "woff2", "ttf", "otf", "mp3", "ogg", "wav", "md", "txt", "glb"}


def check(folder: Path):
    """Returns (manifest, files, problems) for one plugin folder."""
    problems = []
    manifest_file = folder / "plugin.json"
    if not manifest_file.is_file():
        return None, [], ["plugin.json is missing"]
    try:
        m = json.loads(manifest_file.read_text(encoding="utf-8"))
    except ValueError as e:
        return None, [], [f"plugin.json isn't valid JSON: {e}"]
    if not isinstance(m, dict):
        return None, [], ["plugin.json must be an object"]

    def text(key, required=False, limit=400):
        v = m.get(key)
        if v is None:
            if required:
                problems.append(f'"{key}" is missing')
        elif not isinstance(v, str) or not v.strip() or len(v) > limit:
            problems.append(f'"{key}" must be text of at most {limit} characters')
        return v if isinstance(v, str) else None

    def names(key, allowed=None):
        v = m.get(key, [])
        if not isinstance(v, list) or any(not isinstance(x, str) for x in v):
            problems.append(f'"{key}" must be a list of text')
            return []
        if allowed is not None:
            for x in v:
                if x not in allowed:
                    problems.append(f'"{key}" has "{x}"; use {", ".join(sorted(allowed))}')
        return v

    for key in m:
        if key not in KEYS:
            problems.append(f'"{key}" isn\'t a plugin.json field')
    pid = text("id", required=True, limit=40)
    if pid is not None and not ID.match(pid):
        problems.append('"id" must be lowercase letters, numbers and dashes')
    if pid is not None and pid != folder.name:
        problems.append(f'the folder must be named after the id: plugins/{pid}/')
    text("name", required=True, limit=40)
    text("author", required=True, limit=80)
    text("description", required=True)
    for key in ("version", "api"):
        v = m.get(key, 1)
        if not isinstance(v, int) or isinstance(v, bool) or v < 1:
            problems.append(f'"{key}" must be a whole number, 1 or more')
    if isinstance(m.get("api", 1), int) and m.get("api", 1) > API:
        problems.append(f'"api" is {m["api"]}, but Mirmire offers {API}')
    kind = m.get("kind", "widget")
    if kind not in KINDS:
        problems.append(f'"kind" must be one of {", ".join(sorted(KINDS))}')
    elif kind == "bigpicture":
        # An older Mirmire would take it for a widget; "api" makes it say the plugin needs a newer Mirmire instead.
        if isinstance(m.get("api", 1), int) and m.get("api", 1) < BIG_PICTURE_API:
            problems.append(f'a Big Picture needs "api": {BIG_PICTURE_API} or more')
        if "sizes" in m or "defaultSize" in m:
            problems.append('"sizes" and "defaultSize" are for widgets; a Big Picture fills the screen')
    # The heading Mirmire lists a widget under in Settings › Plugins; a Big Picture is always under Big Picture.
    if "category" in m:
        if kind == "bigpicture":
            problems.append('"category" is for widgets; a Big Picture is listed under Big Picture')
        else:
            text("category", limit=30)
    sizes = names("sizes", SIZES) if "sizes" in m else ["wide"]
    if not sizes:
        problems.append('"sizes" needs at least one size')
    if "defaultSize" in m and m["defaultSize"] not in sizes:
        problems.append('"defaultSize" must be one of "sizes"')
    permissions = names("permissions", PERMISSIONS)
    sites = names("sites")
    for site in sites:
        if not HOST.match(site):
            problems.append(f'"sites" has "{site}"; give a host name such as "example.com"')
    if sites and "internet" not in permissions:
        problems.append('"sites" needs the "internet" permission')

    sounds, music = m.get("sounds", {}), m.get("music", [])
    if not isinstance(sounds, dict) or any(not isinstance(v, str) for v in sounds.values()):
        problems.append('"sounds" must be an object of sound name to file, such as {"move": "sounds/move.wav"}')
        sounds = {}
    if not isinstance(music, list) or any(not isinstance(v, str) for v in music) or len(music) > 8:
        problems.append('"music" must be a list of up to 8 files')
        music = []
    if "edgeToEdge" in m and (not isinstance(m["edgeToEdge"], bool) or kind != "bigpicture"):
        problems.append('"edgeToEdge" is true or false, for a Big Picture only')
    if "dialogs" in m and (m["dialogs"] != "glass" or kind != "bigpicture"):
        problems.append('"dialogs" is "glass", for a Big Picture only')
    if "secondScreen" in m and (not isinstance(m["secondScreen"], str) or not m["secondScreen"].endswith(".html") or kind != "bigpicture"):
        problems.append('"secondScreen" is a page for a handheld\'s second screen, such as "companion.html", for a Big Picture only')
    if "nowPlaying" in m and (not isinstance(m["nowPlaying"], str) or not m["nowPlaying"].endswith(".html") or kind != "bigpicture"):
        problems.append('"nowPlaying" is a page for the second screen while a game runs, such as "beside.html", for a Big Picture only')
    soundtrack = m.get("soundtrack", {})
    if not isinstance(soundtrack, dict) or not all(isinstance(v, str) for v in soundtrack.values()):
        problems.append('"soundtrack" must map scene names or dates to audio files')
        soundtrack = {}
    if soundtrack and m.get("api", 1) < 12:
        problems.append('Scene soundtracks require API 12')
    if (sounds or music or soundtrack) and kind != "bigpicture":
        problems.append('"sounds" and "music" are for a Big Picture; a widget has none')
    for name in sounds:
        # Any other name is an effect the plugin plays itself, with mirmire.bigPicture.sound(name) (API 13).
        if name not in SOUNDS and not re.fullmatch(r"[a-z][a-z0-9-]{0,31}", name):
            problems.append(f'"sounds" has "{name}"; use {", ".join(sorted(SOUNDS))}, or an effect name in lowercase')
    if len(set(sounds) - SOUNDS) > 8:
        problems.append('"sounds" may have up to 8 effects of the plugin\'s own')
    for path in list(sounds.values()) + music + list(set(soundtrack.values())):
        if not AUDIO.match(path) or ".." in path:
            problems.append(f'{path}: sounds and music are WAV, OGG or MP3 files in the folder')
        elif not (folder / path).is_file():
            problems.append(f"{path} isn't in the folder")

    icon = m.get("icon")
    if icon is not None:
        if not isinstance(icon, str) or not ICON.match(icon) or ".." in icon:
            problems.append('"icon" must name a PNG, JPEG or WebP picture in the folder')
        elif not (folder / icon).is_file():
            problems.append(f'"icon" names {icon}, which isn\'t in the folder')
        elif (folder / icon).stat().st_size > 256 * 1024:
            problems.append('"icon" is over 256 KB; 192×192 pixels is plenty')

    files = sorted(p for p in folder.rglob("*") if p.is_file())
    total = 0
    for f in files:
        rel = f.relative_to(folder).as_posix()
        if f.is_symlink():
            problems.append(f"{rel} is a link; add the file itself")
        if any(part.startswith(".") for part in f.relative_to(folder).parts):
            problems.append(f"{rel} is a hidden file; remove it")
        elif f.suffix.lower().lstrip(".") not in EXTENSIONS:
            problems.append(f"{rel}: .{f.suffix.lstrip('.')} files can't go in a plugin")
        total += f.stat().st_size
    total -= min(MAX_BYTES, sum(f.stat().st_size for f in files if f.relative_to(folder).as_posix() in soundtrack.values()))
    if total > MAX_BYTES:
        problems.append(f"the plugin is {total // 1024} KB; the limit is {MAX_BYTES // 1024} KB")
    for key in ("entry", "settings", "secondScreen", "nowPlaying"):
        page = m.get(key, "index.html" if key == "entry" else None)
        if isinstance(page, str) and not (folder / page).is_file():
            problems.append(f'"{key}" names {page}, which isn\'t in the folder')
    return m, files, problems


def pack(folder: Path, files, target: Path):
    """A ZIP that comes out the same for the same files, so its checksum only changes when the plugin does."""
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            info = zipfile.ZipInfo(f.relative_to(folder).as_posix(), date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = 0o644 << 16
            z.writestr(info, f.read_bytes())


def screenshots(ids):
    """Each plugin's pictures: screenshots/<id>.jpg and <id>-anything.jpg, in the order the README shows them."""
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    found = {}
    for f in sorted((ROOT / "screenshots").glob("*")) if (ROOT / "screenshots").is_dir() else []:
        if not SHOT.match(f.name):
            continue
        owner = max((i for i in ids if f.stem == i or f.stem.startswith(i + "-")), key=len, default=None)
        if owner:
            found.setdefault(owner, []).append(f)
    def place(f):
        at = readme.find(f"screenshots/{f.name}")
        return (at if at >= 0 else len(readme), f.name)
    return {i: sorted(files, key=place)[:MAX_SHOTS] for i, files in found.items()}


def main():
    only_check = "--check" in sys.argv[1:]
    folders = sorted(p for p in PLUGINS.iterdir() if p.is_dir()) if PLUGINS.is_dir() else []
    entries, failed = [], False
    if not only_check:
        (DIST / "icons").mkdir(parents=True, exist_ok=True)
        (DIST / "screenshots").mkdir(exist_ok=True)
        for old in list(DIST.glob("*.zip")) + list((DIST / "icons").iterdir()) + list((DIST / "screenshots").iterdir()):
            old.unlink()
    shots = screenshots([f.name for f in folders])
    for folder in folders:
        m, files, problems = check(folder)
        if problems:
            failed = True
            print(f"plugins/{folder.name}:")
            for p in problems:
                print(f"  - {p}")
            continue
        print(f"plugins/{folder.name}: ok")
        if only_check:
            continue
        target = DIST / f"{m['id']}.zip"
        pack(folder, files, target)
        data = target.read_bytes()
        icon = None
        if m.get("icon"):
            icon = f"icons/{m['id']}{Path(m['icon']).suffix.lower()}"
            (DIST / icon).write_bytes((folder / m["icon"]).read_bytes())
        for f in shots.get(m["id"], []):
            (DIST / "screenshots" / f.name).write_bytes(f.read_bytes())
        entries.append({
            "id": m["id"], "name": m["name"], "author": m["author"], "version": m.get("version", 1),
            "description": m["description"], "permissions": m.get("permissions", []), "sites": m.get("sites", []),
            "api": m.get("api", 1), "kind": m.get("kind", "widget"), "category": m.get("category"), "icon": icon, "screenshots": [f"screenshots/{f.name}" for f in shots.get(m["id"], [])], "zip": target.name, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
        })
    if failed:
        sys.exit(1)
    if not only_check:
        (DIST / "index.json").write_text(json.dumps({"plugins": entries}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"dist/index.json: {len(entries)} plugin(s)")


if __name__ == "__main__":
    main()
