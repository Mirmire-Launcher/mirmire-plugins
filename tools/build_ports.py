#!/usr/bin/env python3
"""Builds dist/ports.json: the Android ports Mirmire recognises, and what it needs to know to offer each one.

Ports are games rebuilt as Android apps of their own (recompilations, decompilations, source ports). The list comes
from two catalogs: DroidRecomp's (github.com/MooPuu/droid-recomp, MIT): each port's game, the console the game came
from, its repository and its APK; it has no package names, so this reads each repository's Gradle build for its
applicationId. And Recompa's (recompa.app, github.com/kalasyan/recompa, GPL-3.0), which lists many more ports, each
with its package, its latest release, the APK's SHA-256 and the app's signing certificate: a port both list takes its
release from Recompa, which follows each repository's latest release, and the rest from DroidRecomp. It also finds the ROM each port wants, as Mirmire hashes it, from the No-Intro lists that
libretro-database carries (see ROM hashes below). ports/overrides/<package>.json then replaces any field by hand.

    python3 tools/build_ports.py                      fetch everything, write dist/ports.json
    python3 tools/build_ports.py --out FILE           write somewhere else (the app's bundled copy)
    python3 tools/build_ports.py --catalog FILE       use a DroidRecomp catalog already downloaded
    python3 tools/build_ports.py --recompa FILE       use a Recompa index.json already downloaded
    python3 tools/build_ports.py --check              check ports/overrides only, offline (what a pull request runs)

When either catalog can't be fetched or built, the ports.json already published is kept, so a bad day at DroidRecomp
or GitHub never empties Mirmire's list. No dependencies beyond Python 3.8.

ROM hashes: each port gets the md5s of the releases it takes, as Mirmire's RomHasher computes them (N64 in .z64 byte
order), so the app can tell "this ROM is the one the port wants" from "this is probably the same game". The steps,
each only when the ones before found nothing:
  1. hashes the port states (a SHA-1 or MD5 in DroidRecomp's text or the port's README), looked up in No-Intro;
  2. the release DroidRecomp's "needs" names ("Banjo-Kazooie (USA) v1.0 ROM (.z64)": title, region, revision);
  3. the game's name, preferring USA, World, Europe, then Japan, and the release without a revision.
A port gets hashes only when exactly one release is left (step 1 may give several: a port that lists several ROMs
takes all of them). Disc consoles get none: No-Intro doesn't list discs, and ISO, CHD and RVZ hash differently.
A wrong hash costs little: the app still matches the game by name.
"""
import argparse
import concurrent.futures
import glob
import hashlib
import html
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OVERRIDES = ROOT / "ports" / "overrides"
OUT = ROOT / "dist" / "ports.json"
VERSION = 2
MAX_DROPPED = 0.1  # a build that would drop more than this share of the published ports keeps the published list
THUNDERSTORE = "https://thunderstore.io/c/{}/"

CATALOG = "https://raw.githubusercontent.com/MooPuu/droid-recomp/main/catalog.json"
RECOMPA = "https://recompa.app/index.json"
PUBLISHED = "https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-plugins/dist/ports.json"
# The same libretro-database commit Mirmire's NoIntroVerifier reads, so the build and the app agree on every md5.
NO_INTRO = "https://raw.githubusercontent.com/libretro/libretro-database/5e01cef0d4d264e05f8021d89e6b4a193fd50aa7/metadat/no-intro/"

# DroidRecomp's console ids to Mirmire's. A console Mirmire doesn't have (PC, PS4, arcade) leaves the port with no
# console of origin: it's listed with the app's own icon.
ORIGINS = {"n64": "n64", "x360": "xbox360", "xbox": "xbox", "gc": "gc", "wii": "wii", "wiiu": "wiiu", "switch": "switch",
           "3ds": "n3ds", "nds": "nds", "ps1": "psx", "ps2": "ps2", "ps3": "ps3", "psp": "psp", "vita": "psvita",
           "snes": "snes", "nes": "nes", "gba": "gba", "gbc": "gbc", "gb": "gb", "genesis": "megadrive",
           "saturn": "saturn", "dreamcast": "dreamcast"}
# Recompa's console ids to Mirmire's, as ORIGINS.
RECOMPA_ORIGINS = {"n64": "n64", "xbox360": "xbox360", "xbox": "xbox", "gamecube": "gc", "wii": "wii", "wiiu": "wiiu",
                   "switch": "switch", "3ds": "n3ds", "ds": "nds", "ps1": "psx", "ps2": "ps2", "ps3": "ps3", "psp": "psp",
                   "psvita": "psvita", "snes": "snes", "nes": "nes", "gba": "gba", "gbc": "gbc", "gb": "gb",
                   "genesis": "megadrive", "32x": "sega32x", "saturn": "saturn", "dreamcast": "dreamcast", "dos": "dos"}
# Mirmire's cartridge consoles that have a No-Intro list, by the list's name (Systems.kt's libretroName).
DATS = {"n64": "Nintendo - Nintendo 64", "snes": "Nintendo - Super Nintendo Entertainment System",
        "nes": "Nintendo - Nintendo Entertainment System", "gb": "Nintendo - Game Boy", "gbc": "Nintendo - Game Boy Color",
        "gba": "Nintendo - Game Boy Advance", "nds": "Nintendo - Nintendo DS", "megadrive": "Sega - Mega Drive - Genesis"}

PATHS = ["android/app/build.gradle", "android/app/build.gradle.kts", "app/build.gradle", "app/build.gradle.kts",
         "android-project/app/build.gradle", "android/build.gradle", "android/build.gradle.kts",
         "platform/android/app/build.gradle", "platforms/android/app/build.gradle", "src/android/app/build.gradle",
         "Android/app/build.gradle", "Android/app/build.gradle.kts", "build.gradle", "build.gradle.kts"]
APP_ID = re.compile(r"""applicationId\s*=?\s*\(?\s*["']([A-Za-z][\w]*(?:\.[A-Za-z_][\w]*)+)["']""")
FLAVOR = re.compile(r"""\b(\w+)\s*\{[^{}]*?applicationId\s*=?\s*\(?\s*["']([A-Za-z][\w]*(?:\.[A-Za-z_][\w]*)+)["']""")
NAMESPACE = re.compile(r"""namespace\s*=?\s*\(?\s*["']([A-Za-z][\w]*(?:\.[A-Za-z_][\w]*)+)["']""")
# Ids that say nothing about which game the app is: templates and engines' defaults.
GENERIC = re.compile(r"^(org\.libsdl\.|com\.example\.|org\.godotengine\.|com\.unity3d\.|com\.mycompany\.|org\.love2d\.)")
# Apps that take game files rather than being one game: they're emulators or launchers to Mirmire, not ports.
NOT_A_PORT = {"dev.nxnative.android", "dev.nxnative.android.peanuts", "dev.bananative.android"}

PACKAGE = re.compile(r"^[A-Za-z][\w]*(\.[A-Za-z_][\w]*)+$")
SYSTEM = re.compile(r"^[a-z0-9]{2,20}$")
MD5 = re.compile(r"^[0-9a-f]{32}$")
FILE_MODES = {"picker", "folder", "none", "pc"}
# "pc": the port is set up from a computer first ("steps" says how); Mirmire can't do it for the player.
FILE_FIELDS = {"mode", "path", "steps", "build"}
# "build", for a "pc" port: how Mirmire Dock does the computer's part for the player (README, "Built on a computer").
BUILD_FIELDS = {"version", "platforms", "steps", "output", "game", "to", "into", "minutes", "then"}
BUILD_PLATFORMS = {"macos-arm64", "macos-x64", "windows-x64", "windows-arm64", "linux-x64", "linux-arm64"}
BUILD_DOWNLOAD = {"id", "url", "sha256", "size", "unpack", "strip", "path"}
BUILD_UNPACK = {"zip", "tar", "appimage"}
BUILD_STEP = {"run", "once", "label"}
# "downloads": Download/Mirmire/Ports/<package>/, which Mirmire writes itself. "data": the port's own
# Android/data/<package>/files/, which only shell access reaches ("into" says where the game and the output go there).
BUILD_TO = {"downloads", "data"}
BUILD_INTO = {"game", "output"}
BUILD_INTO_PATH = re.compile(r"^[A-Za-z0-9_.+-]+(/[A-Za-z0-9_.+-]+){0,3}$")
BUILD_ID = re.compile(r"^[a-z][a-z0-9_]{0,23}$")
# What Dock fills in besides the downloads' ids.
BUILD_WORDS = {"game", "work", "cache", "jobs", "version"}
BUILD_PLACEHOLDER = re.compile(r"\{([^{}]*)\}")
# The releases a port takes, as No-Intro names regions.
REGIONS_OK = {"USA", "Europe", "Japan", "World", "Australia", "Brazil", "Korea", "China", "Asia"}
# How a port takes texture packs: through its own import (Mirmire leaves the pack in Downloads) or from a folder.
PACK_HOWS = {"import", "folder"}
PACK_FIELDS = {"how", "path", "formats", "kind", "root", "skip", "thunderstore", "match", "list", "note", "then"}
PACK_ENTRY = {"name", "by", "version", "size", "url", "page", "about", "manual"}
# A pack that's a folder of files (a Citra/Azahar texture pack) rather than single pack files.
PACK_KINDS = {"files", "tree"}
# The copies of a game a port accepts, by fingerprint: of the file's first "size" bytes, or of a 3DS dump's main partition.
DUMP_PARTS = {"file", "main"}
DUMP_ENTRY = {"name", "size", "sha1", "sha256", "part", "note"}
HEX40 = re.compile(r"^[0-9a-f]{40}$")
# A Thunderstore package that's a texture pack, by its name or description (Thunderstore has no category for them).
TEXTURES = re.compile(r"texture|\bhd\b|reloaded|\.rtz|retexture|upscal", re.I)
MAX_PACKS = 12
# Fields an override may set, and what each must be.
FIELDS = {"package": str, "title": str, "system": str, "repo": str, "apk": str, "cover": str, "version": str, "needs": str,
          "roms": list, "files": dict, "saves": str, "fps": int, "controller": bool, "minSdk": int, "abi": list, "updated": str,
          "packs": dict, "sha256": str, "signer": str, "emulator": bool, "dumps": list,
          "regions": list}
# What Recompa knows better than DroidRecomp, for a port both list from the same repository: its latest release.
RELEASE_FIELDS = ("apk", "version", "sha256", "signer", "abi", "minSdk", "updated")
HEX64 = re.compile(r"^[0-9a-f]{64}$")
# Android versions as DroidRecomp writes them ("Android 9.0+ (ARM64)") to API levels.
SDKS = {"5": 21, "5.1": 22, "6": 23, "7": 24, "7.1": 25, "8": 26, "8.1": 27, "9": 28, "10": 29, "11": 30, "12": 31,
        "13": 33, "14": 34, "15": 35, "16": 36}

# Releases a port never wants: unfinished, rereleased in another product, or not the retail game.
NOT_RETAIL = re.compile(r"\((?:[^)]*\b)?(?:Beta|Proto|Demo|Sample|Kiosk|LodgeNet|Virtual Console|Switch Online|"
                        r"Collection|Aftermarket|Pirate|Unl|GameCube|Video|NES Conversion|Limited Run|Debug|Hack)\b", re.I)
REGIONS = ["USA", "World", "Europe", "Japan"]
HEX40_IN_TEXT = re.compile(r"\b[0-9a-fA-F]{40}\b")
HEX32 = re.compile(r"(?<![0-9a-fA-F])[0-9a-fA-F]{32}(?![0-9a-fA-F])")


def fetch(url, timeout=30, tries=4):
    """The text at [url], or None when it isn't there. A missing file (404) is an answer; anything else (a timeout,
    GitHub's rate limit, a server error) is tried again, as a missed build file would drop a port from the list."""
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "mirmire-ports-catalog"}), timeout=timeout) as r:
                return r.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                return None
        except Exception:
            pass
        time.sleep(2 ** attempt)
    return None


# --- No-Intro ------------------------------------------------------------------------------------------------------

GAME = re.compile(r'game \(\s*name "([^"]+)"(.*?)\n\)', re.S)
ROM = re.compile(r"\trom \( (.*?) \)\n")
ATTR = re.compile(r'(\w+) (?:"([^"]*)"|(\S+))')


def parse_dat(text):
    """A No-Intro list as [(game name, {name, md5, sha1, ...})], one row per ROM file. N64 lists each game in .z64,
    .v64 and .n64 byte orders; only .z64 is kept, as that's what Mirmire hashes."""
    rows = []
    for name, body in GAME.findall(text + "\n"):
        for rom in ROM.findall(body + "\n"):
            attrs = {k: (a or b) for k, a, b in ATTR.findall(rom)}
            if attrs.get("name", "").lower().endswith((".v64", ".n64")) or "md5" not in attrs:
                continue
            attrs["md5"] = attrs["md5"].lower()
            attrs["sha1"] = attrs.get("sha1", "").lower()
            rows.append((name, attrs))
    return rows


def key(title):
    """A name reduced to what identifies the game: "The Legend of Zelda: Majora's Mask" and "Legend of Zelda, The -
    Majora's Mask" are the same, and so are "Pokémon Gold" and "Pokemon - Gold Version"."""
    t = html.unescape(title).lower().replace("é", "e").replace("&", "and")
    t = re.sub(r"^the\s+", "", t)
    t = re.sub(r",\s*the\b", "", t)
    t = re.sub(r"\bversion\b", "", t)
    return re.sub(r"[^a-z0-9]", "", t)


def in_region(name, region):
    return re.search(r"\((?:[^)]*, )?" + region + r"(?:,[^)]*)?\)", name) is not None


def release_of(needs, game):
    """What [needs] says about the release: its title (or [game]'s when needs only says "retail files"), the regions
    it names and the revision ("v1.1" is "(Rev 1)", "v1.0" is the first release), or None for each it doesn't say."""
    title = re.split(r"\(|\bROM\b|\brom\b|\bv\d|\b(?:N64|SNES|NES|GBA|GBC|GB|DS)\b", needs or "")[0].strip()
    title = re.sub(r"^(?:Original|Legally owned)\s+", "", title)
    title = re.sub(r"\s+(?:game assets.*|retail.*)$", "", title, flags=re.I).strip(" :-")
    if not title or re.search(r"files|required|retail|assets", title, re.I):
        title = game
    regions = [r for r in REGIONS if re.search(r"\b" + r + r"\b", needs or "")]
    rev = re.search(r"\bv1\.(\d)\b", needs or "")
    return title, regions, int(rev.group(1)) if rev else None


def pick(rows, needs, game):
    """The No-Intro rows of the one release [needs] (or [game]) names, or [] when none or several are left."""
    title, regions, rev = release_of(needs, game)
    want = key(title)
    found = {}
    for name, attrs in rows:
        if not want or NOT_RETAIL.search(name) or key(name.split(" (")[0]) != want:
            continue
        found.setdefault(name, []).append(attrs)
    names = list(found)
    if regions:
        names = [n for n in names if any(in_region(n, r) for r in regions)]
    else:
        # A region the port didn't name: the most likely retail release, and never an unofficial one (Taiwan, China).
        for r in REGIONS:
            if any(in_region(n, r) for n in names):
                names = [n for n in names if in_region(n, r)]
                break
        else:
            names = []
    if rev is not None:
        names = [n for n in names if ("(Rev %d)" % rev in n) or (rev == 0 and "(Rev" not in n)]
    elif len(names) > 1:
        names = [n for n in names if "(Rev" not in n] or names
    if len(names) != 1:
        return []
    return [(names[0], a) for a in found[names[0]]]


def stated(rows, text):
    """No-Intro rows whose SHA-1 or MD5 [text] mentions: the ROMs a port lists in its README."""
    sha1s = {h.lower() for h in HEX40_IN_TEXT.findall(text or "")}
    md5s = {h.lower() for h in HEX32.findall(text or "")}
    if not sha1s and not md5s:
        return []
    hit = [(n, a) for n, a in rows if a["sha1"] in sha1s or a["md5"] in md5s]
    return [] if len(hit) > 8 else hit  # a list of every release isn't a statement about this port


def roms_for(rows, entry, readme):
    """The [{"md5", "name", "from"}] [entry] takes, by the steps in the module's notes."""
    if not rows:
        return []
    found = stated(rows, " ".join([entry.get("needs") or "", entry.get("description") or "", readme or ""]))
    source = "readme"
    if not found:
        found, source = pick(rows, entry.get("needs"), entry.get("game") or entry.get("name") or ""), "nointro"
    seen, roms = set(), []
    for name, attrs in found:
        if attrs["md5"] not in seen:
            seen.add(attrs["md5"])
            roms.append({"md5": attrs["md5"], "name": name, "from": source})
    return roms


# --- DroidRecomp ---------------------------------------------------------------------------------------------------

def package_of(repo):
    """The app id [repo] builds, and whether its build file says so outright (False: it was picked from several by
    the namespace, which a fork of the same code shares)."""
    for path in PATHS:
        text = fetch(f"https://raw.githubusercontent.com/{repo}/HEAD/{path}", timeout=20)
        ids = APP_ID.findall(text) if text else []
        if len(set(ids)) == 1:
            return ids[0], True
        if ids:
            # A build with flavors, one per game ("vcs { applicationId 'x.vcs' }"): the flavor the repository is
            # named after ("PSPRecomp-VCS-Android") is the one it releases.
            words = set(re.split(r"[^a-z0-9]+", repo.split("/")[-1].lower()))
            named = {i for f, i in FLAVOR.findall(text) if f.lower() in words}
            if len(named) == 1:
                return named.pop(), True
            # Otherwise (a debug or preview variant), the main app is the one named like the code's namespace.
            # With no such one, which id a release uses can't be told from here.
            namespace = NAMESPACE.search(text)
            return (namespace.group(1), False) if namespace and namespace.group(1) in ids else (None, False)
        namespace = NAMESPACE.search(text) if text and "app/" in path else None
        if namespace and "applicationId" not in text.replace("applicationIdSuffix", ""):
            return namespace.group(1), True  # an app with no applicationId: Android uses the namespace
        if namespace and re.search(r"applicationId\b[^\n]*['\"]" + re.escape(namespace.group(1)) + r"['\"]", text):
            return namespace.group(1), False  # chosen in code ("preview ? 'x.test' : 'x'"): most likely the namespace
    return None, False


def readme_of(repo):
    for name in ("README.md", "readme.md", "README.MD", "Readme.md"):
        text = fetch(f"https://raw.githubusercontent.com/{repo}/HEAD/{name}", timeout=20)
        if text:
            return text
    return ""


def apk_of(entry):
    for url in (entry.get("direct_apk_url"), entry.get("apk_url")):
        if url and url.lower().endswith(".apk") and url.startswith("https://"):
            return url
    return None


def version_of(apk, entry):
    """The release tag the APK comes from ("android-v0.1.2"); DroidRecomp's own version field can trail it."""
    tag = re.search(r"/releases/download/([^/]+)/", apk or "")
    return urllib.parse.unquote(tag.group(1)) if tag else (entry.get("version") or None)


def min_sdk(text):
    v = re.search(r"(\d+(?:\.\d)?)", text or "")
    if not v:
        return None
    n = v.group(1)
    return SDKS.get(n) or SDKS.get(n[:-2] if n.endswith(".0") else n)


def port_of(pkg, entry, readme, dats):
    system = ORIGINS.get(entry.get("origin"))
    apk = apk_of(entry)
    port = {"package": pkg, "title": html.unescape(entry.get("game") or entry.get("name") or "").strip()}
    if system:
        port["system"] = system
    port["repo"] = entry.get("repo")
    if apk:
        port["apk"] = apk
    cover = entry.get("cover_cdn")
    if isinstance(cover, str) and cover.startswith("https://"):
        port["cover"] = cover  # the game's box art, from DroidRecomp's site
    port["version"] = version_of(apk, entry)
    port["needs"] = (entry.get("needs") or "").strip() or None
    roms = roms_for(dats.get(system) or [], entry, readme)
    if roms:
        port["roms"] = roms
    fps = (entry.get("graphics") or {}).get("fps_target")
    if isinstance(fps, int) and fps > 0:
        port["fps"] = fps
    inp = entry.get("input") or {}
    if isinstance(inp.get("controller"), bool):
        port["controller"] = inp["controller"]
    port["minSdk"] = min_sdk(entry.get("min_android"))
    port["abi"] = [a for a in entry.get("architectures") or [] if isinstance(a, str)] or None
    updated = entry.get("updated_at") or entry.get("release_date")
    port["updated"] = updated if isinstance(updated, str) and re.match(r"^\d{4}-\d{2}-\d{2}$", updated) else None
    return {k: v for k, v in port.items() if v is not None}


# --- Recompa -------------------------------------------------------------------------------------------------------

def recompa_ports(index, dats):
    """The ports in Recompa's index.json, by package: one per app, so a game with several forks gives one port per
    fork that's an app of its own (forks of one app share its package; the first listed, its main one, is kept)."""
    ports = {}
    for game in index.get("ports") or []:
        # Recompa's "emulator" entries are one game each, packaged with an emulator of its own (Majora ReMasked, the
        # Persona apps): to Mirmire they're that game's app like any port. An entry without a game would be an emulator.
        if game.get("type") == "emulator" and not game.get("game"):
            continue
        system = RECOMPA_ORIGINS.get(game.get("original_platform"))
        req = game.get("requirements") or {}
        art = game.get("art") or {}
        forks = sorted(game.get("forks") or [], key=lambda f: f.get("channel") == "beta")  # stable releases first
        for fork in forks:
            pkg = fork.get("package")
            if not pkg or not PACKAGE.match(pkg) or GENERIC.match(pkg) or pkg in NOT_A_PORT or pkg in ports:
                continue
            title = html.unescape(game.get("game") or game.get("name") or "").strip()
            if not title:
                continue
            release = fork.get("release") or {}
            asset = release.get("asset") or {}
            url = asset.get("url") or ""
            port = {"package": pkg, "title": title, "system": system, "repo": fork.get("repo")}
            if game.get("type") == "emulator":
                port["emulator"] = True  # the original game, run by an emulator built into the app
            if url.startswith("https://") and url.split("?")[0].lower().endswith(".apk"):
                port["apk"] = url  # a ZIP holding the APK isn't something Mirmire installs
                port["version"] = release.get("tag")
                sha = (asset.get("sha256") or "").lower()
                port["sha256"] = sha if HEX64.match(sha) else None
            signer = (fork.get("signer_sha256") or "").lower()
            port["signer"] = signer if HEX64.match(signer) else None
            for cover in (art.get("igdb_cover"), art.get("cover")):
                if isinstance(cover, str) and cover.startswith("https://"):
                    port["cover"] = cover  # IGDB's box art, else SteamGridDB's
                    break
            abi = asset.get("abis") or req.get("abi")
            port["abi"] = [a for a in abi if isinstance(a, str)] or None if isinstance(abi, list) else None
            port["minSdk"] = req.get("min_sdk") if isinstance(req.get("min_sdk"), int) else None
            published = release.get("published_at") or ""
            port["updated"] = published[:10] if re.match(r"^\d{4}-\d{2}-\d{2}", published) else None
            roms = roms_for(dats.get(system) or [], {"game": title, "description": game.get("description")}, "")
            port["roms"] = roms or None
            ports[pkg] = {k: v for k, v in port.items() if v is not None}
    return ports


def merge(ports, recompa):
    """DroidRecomp's [ports] with Recompa's added: a port only Recompa lists comes in as it is; one both list keeps
    DroidRecomp's game, hashes and box art, and takes the release from Recompa when both follow the same repository."""
    out = dict(ports)
    for pkg, theirs in recompa.items():
        ours = out.get(pkg)
        if not ours:
            out[pkg] = theirs
            continue
        merged = dict(ours)
        if (ours.get("repo") or "").lower() == (theirs.get("repo") or "").lower():
            for k in RELEASE_FIELDS:
                if theirs.get(k) is not None:
                    merged[k] = theirs[k]
        for k, v in theirs.items():
            merged.setdefault(k, v)  # what DroidRecomp didn't have: a cover, a signer, hashes
        out[pkg] = merged
    return out


# --- Texture packs -------------------------------------------------------------------------------------------------

def store_packs(community, listing, match=None):
    """The texture packs in one Thunderstore community's package list, best rated first."""
    wanted = re.compile(match, re.I) if match else TEXTURES
    found = []
    for p in listing or []:
        versions = p.get("versions") or []
        if not versions or p.get("is_deprecated") or p.get("has_nsfw_content"):
            continue
        v = versions[0]
        if not wanted.search(p.get("name", "") + " " + v.get("description", "")):
            continue
        url = v.get("download_url") or ""
        if not url.startswith("https://"):
            continue
        found.append((p.get("rating_score", 0), {
            "name": p["name"].replace("_", " "), "by": p.get("owner"), "version": v.get("version_number"),
            "size": v.get("file_size"), "url": url,
            "page": p.get("package_url") or THUNDERSTORE.format(community) + "p/" + str(p.get("owner")) + "/" + p["name"] + "/",
            "about": (v.get("description") or "").strip() or None}))
    found.sort(key=lambda f: -f[0])
    return [{k: v for k, v in e.items() if v is not None} for _, e in found[:MAX_PACKS]]


def packs_of(spec, stores):
    """What the catalog says about a port's texture packs: how it takes them, and the packs, from its Thunderstore
    community ([stores]: community -> package list, None when it didn't load) and any listed by hand."""
    community = spec.get("thunderstore")
    out = {k: spec[k] for k in ("how", "path", "formats", "kind", "root", "skip", "note", "then") if spec.get(k) is not None}
    out.setdefault("formats", ["rtz"])
    listed = list(spec.get("list") or [])
    if community:
        out["more"] = THUNDERSTORE.format(community)
        listed += store_packs(community, stores.get(community), spec.get("match"))
    out["list"] = listed
    return out


def build(catalog, packages, readmes, dats, overrides, guessed=frozenset(), stores=None, recompa=None):
    """The ports list. [packages] is each repository's app id; [guessed] the repositories whose id was picked by
    namespace rather than stated (see package_of)."""
    apps = [a for a in catalog["apps"] if "github.com/" in a.get("repo_url", "") and a.get("repo")]
    by_package = {}
    for a in apps:
        pkg = packages.get(a["repo"])
        if not pkg or GENERIC.match(pkg) or pkg in NOT_A_PORT:
            continue
        by_package.setdefault(pkg, []).append(a)
    ports = {}
    for pkg, entries in by_package.items():
        # Two repositories with one id: a fork whose id was only guessed gives way to the one that states it.
        if len({e["repo"] for e in entries}) > 1:
            stated_here = [e for e in entries if e["repo"] not in guessed]
            entries = stated_here if len({e["repo"] for e in stated_here}) == 1 else entries
        # One repository listed for several games (a collection, or an engine): the package doesn't say which game.
        if len(entries) == 1:
            ports[pkg] = port_of(pkg, entries[0], readmes.get(entries[0]["repo"], ""), dats)
    ports = merge(ports, recompa or {})
    for pkg, override in overrides.items():
        found = ports.get(pkg, {})
        # An override's release (a newer one than the catalogs knew) gives way once they list a later one.
        if override.get("version") and (found.get("updated") or "") > (override.get("updated") or ""):
            override = {k: v for k, v in override.items() if k not in RELEASE_FIELDS}
        merged = {**found, **override, "package": pkg}
        # "roms": [] turns the automatic hashes off; any other field set to null removes it.
        ports[pkg] = {k: v for k, v in merged.items() if v is not None and v != []}
        if isinstance(ports[pkg].get("packs"), dict):
            ports[pkg]["packs"] = packs_of(ports[pkg]["packs"], stores or {})
        # A build recipe is for one release: what it makes may not suit another, so a later one goes without it.
        files = ports[pkg].get("files")
        if isinstance(files, dict) and isinstance(files.get("build"), dict) and files["build"].get("version") != ports[pkg].get("version"):
            print(f"  {pkg:<44} build   for {files['build'].get('version')}, not {ports[pkg].get('version')}: left out")
            ports[pkg]["files"] = {k: v for k, v in files.items() if k != "build"}
    return [ports[p] for p in sorted(ports) if ports[p].get("title")]


# --- Newer releases, from GitHub ---------------------------------------------------------------------------------
#
# The catalogs follow ports' releases a while after they're out (Recompa listed one port's last release three days
# late), so each port's own repository is asked for its latest release too. A newer one is taken only when it can be
# checked as Recompa's are: its APK is downloaded, hashed, and signed with the same certificate as the release before
# (a port whose certificate changed keeps its old release, as Mirmire would refuse that update anyway).

GRAPHQL = "https://api.github.com/graphql"
GH_BATCH = 50          # repositories per GraphQL query
MAX_NEW_RELEASES = 30  # APKs downloaded per build, at most: the rest wait for the next build
MAX_APK = 400 * 1024 * 1024


def github_repo(port):
    """owner/name of the GitHub repository a port's APK is released from, or None."""
    m = re.match(r"^https://github\.com/([\w.-]+/[\w.-]+)/releases/download/", port.get("apk") or "")
    return m.group(1) if m else None


def latest_releases(repos, token):
    """Each repository's latest release ({tag, published, assets: {name: url}}), by owner/name; a repository with none,
    or that GitHub didn't answer for, is left out."""
    out = {}
    repos = sorted(set(repos))
    for i in range(0, len(repos), GH_BATCH):
        batch = repos[i:i + GH_BATCH]
        fields = "\n".join(
            f'r{n}: repository(owner: {json.dumps(r.split("/")[0])}, name: {json.dumps(r.split("/")[1])}) '
            '{ nameWithOwner latestRelease { tagName publishedAt releaseAssets(first: 40) { nodes { name downloadUrl size } } } }'
            for n, r in enumerate(batch))
        body = json.dumps({"query": "query {\n" + fields + "\n}"}).encode()
        req = urllib.request.Request(GRAPHQL, data=body, headers={"Authorization": "bearer " + token, "User-Agent": "mirmire-ports-catalog"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = json.loads(r.read().decode()).get("data") or {}
        except Exception as e:
            print(f"GitHub didn't list releases for {len(batch)} repositories: {e}", file=sys.stderr)
            continue
        for n, r in enumerate(batch):
            rel = ((data.get(f"r{n}") or {}).get("latestRelease")) or None
            if rel and rel.get("tagName"):
                out[r] = {"tag": rel["tagName"], "published": (rel.get("publishedAt") or "")[:10],
                          "assets": {a["name"]: (a["downloadUrl"], a.get("size") or 0) for a in (rel.get("releaseAssets") or {}).get("nodes") or []}}
    return out


def newer_asset(port, release):
    """The APK of [release] that's the same build as [port]'s: its file name with the version changed, else the only
    APK there is. None when there's no newer release, or no telling which APK is the one."""
    if release["tag"] == port.get("version") or release["published"] <= (port.get("updated") or ""):
        return None
    apks = {n: u for n, u in release["assets"].items() if n.lower().endswith(".apk")}
    old = urllib.parse.unquote((port.get("apk") or "").rsplit("/", 1)[-1])
    was, now = (port.get("version") or "").lstrip("vV"), release["tag"].lstrip("vV")
    if was and was in old and old.replace(was, now) in apks:
        return old.replace(was, now), apks[old.replace(was, now)]
    if len(apks) == 1:
        return next(iter(apks.items()))
    return None


def build_tool(name):
    """An Android SDK build tool (apksigner, aapt2), newest first, or None when there's no SDK here."""
    for home in (os.environ.get("ANDROID_HOME"), os.environ.get("ANDROID_SDK_ROOT"), str(Path.home() / "Library/Android/sdk")):
        if home:
            found = sorted(glob.glob(os.path.join(home, "build-tools", "*", name)))
            if found:
                return found[-1]
    return shutil.which(name)


def signers_of(printed):
    """The signing certificates' SHA-256 digests apksigner --print-certs gives, however its version words them
    ("Signer #1 certificate SHA-256 digest", older "V2 Signer: certificate SHA-256 digest")."""
    return set(re.findall(r"certificate SHA-256 digest: ([0-9a-f]{64})", printed))


def apk_facts(path):
    """What an APK says of itself: its signing certificate's SHA-256, its package, lowest Android API level and CPU
    types. None when it isn't signed properly or can't be read."""
    facts = {}
    signer = build_tool("apksigner")
    out = subprocess.run([signer, "verify", "--print-certs", path], capture_output=True, text=True, timeout=300)
    if out.returncode != 0:
        print(f"    apksigner: {(out.stderr or out.stdout).strip()[:300]}", file=sys.stderr)
        return None  # not signed properly
    signers = signers_of(out.stdout)
    if len(signers) != 1:
        print(f"    apksigner gave no single signer: {out.stdout.strip()[:300]!r}", file=sys.stderr)
        return None  # several signers: not what Mirmire checks
    facts["signer"] = signers.pop()
    aapt = build_tool("aapt2")
    if not aapt:
        print("    no aapt2", file=sys.stderr)
        return None  # which app it is can't be told
    badging = subprocess.run([aapt, "dump", "badging", path], capture_output=True, text=True, timeout=300).stdout
    package = re.search(r"^package: name='([^']+)'", badging, re.M)
    if not package:
        print(f"    aapt2 couldn't read the package: {badging[:200]!r}", file=sys.stderr)
        return None
    facts["package"] = package.group(1)
    sdk = re.search(r"minSdkVersion:'(\d+)'", badging)
    abi = re.search(r"native-code: (.*)", badging)
    facts["minSdk"] = int(sdk.group(1)) if sdk else None
    facts["abi"] = re.findall(r"'([^']+)'", abi.group(1)) if abi else None
    return facts


def download_facts(url, size):
    """Downloads an APK and returns its sha256 with [apk_facts], or None when it can't be had or checked."""
    if size and size > MAX_APK:
        print(f"    too big to check ({size} bytes)", file=sys.stderr)
        return None
    with tempfile.TemporaryDirectory() as d:
        path = os.path.join(d, "port.apk")
        digest = hashlib.sha256()
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "mirmire-ports-catalog"})
            with urllib.request.urlopen(req, timeout=300) as r, open(path, "wb") as f:
                got = 0
                while chunk := r.read(1 << 20):
                    got += len(chunk)
                    if got > MAX_APK:
                        return None
                    digest.update(chunk)
                    f.write(chunk)
        except Exception as e:
            print(f"    download failed: {e}", file=sys.stderr)
            return None
        facts = apk_facts(path)
        return facts and {**facts, "sha256": digest.hexdigest()}


def update_releases(ports, releases, facts_of=download_facts, limit=MAX_NEW_RELEASES):
    """[ports] with the newer releases in [releases] (by repository) that check out (see the section's note); what
    changed is printed. [facts_of](url, size) downloads and checks an APK."""
    taken = 0
    for port in ports:
        repo = github_repo(port)
        release = releases.get(repo) if repo else None
        asset = newer_asset(port, release) if release else None
        if not asset:
            continue
        if taken >= limit:
            print(f"  {port['package']:<44} newer   {release['tag']} waits for the next build")
            continue
        taken += 1
        name, (url, size) = asset
        facts = facts_of(url, size)
        if not facts:
            print(f"  {port['package']:<44} newer   {release['tag']} couldn't be checked, kept {port.get('version')}")
            continue
        if facts.get("package") != port["package"]:
            print(f"  {port['package']:<44} newer   {release['tag']}'s APK is another app ({facts.get('package')}), kept {port.get('version')}")
            continue
        if port.get("signer") and facts["signer"] != port["signer"]:
            print(f"  {port['package']:<44} newer   {release['tag']} is signed by another certificate, kept {port.get('version')}")
            continue
        print(f"  {port['package']:<44} newer   {port.get('version')} -> {release['tag']}")
        port.update({"apk": url, "version": release["tag"], "sha256": facts["sha256"], "signer": facts["signer"],
                     "updated": release["published"]})
        for k in ("minSdk", "abi"):
            if facts.get(k):
                port[k] = facts[k]
        # As in build(): a recipe is for one release, so the newer one goes without it.
        files = port.get("files")
        if isinstance(files, dict) and isinstance(files.get("build"), dict) and files["build"].get("version") != release["tag"]:
            print(f"  {port['package']:<44} build   for {files['build'].get('version')}, not {release['tag']}: left out")
            port["files"] = {k: v for k, v in files.items() if k != "build"}
    return ports


# --- Overrides -----------------------------------------------------------------------------------------------------

def check_build(build):
    """Problems with a "files.build" recipe, as messages: Dock downloads and runs what it says, so it's checked closely."""
    if not isinstance(build, dict):
        return ["must be an object"]
    problems = []
    if set(build) - BUILD_FIELDS:
        problems.append(f"may only have {sorted(BUILD_FIELDS)}")
    if not isinstance(build.get("version"), str) or not build["version"]:
        problems.append("\"version\" must be the port release it builds for (\"v0.0.7\"): another release drops it")
    platforms = build.get("platforms")
    if not isinstance(platforms, dict) or not platforms:
        problems.append("\"platforms\" must name at least one computer it builds on")
        platforms = {}
    ids_everywhere = None
    for name, downloads in platforms.items():
        if name not in BUILD_PLATFORMS:
            problems.append(f"\"{name}\" isn't one of {sorted(BUILD_PLATFORMS)}")
        if not isinstance(downloads, list) or not downloads:
            problems.append(f"{name}: needs a list of downloads")
            continue
        ids = set()
        for d in downloads:
            if not isinstance(d, dict) or set(d) - BUILD_DOWNLOAD:
                problems.append(f"{name}: each download may only have {sorted(BUILD_DOWNLOAD)}")
                continue
            what = d.get("id")
            if not isinstance(what, str) or not BUILD_ID.match(what) or what in BUILD_WORDS:
                problems.append(f"{name}: a download's \"id\" must be a short lowercase name, not one of {sorted(BUILD_WORDS)}")
            elif what in ids:
                problems.append(f"{name}: \"{what}\" is downloaded twice")
            ids.add(what)
            if not isinstance(d.get("url"), str) or not d["url"].startswith("https://"):
                problems.append(f"{name}: {what}: \"url\" must be an https address")
            if not HEX64.match(str(d.get("sha256", ""))):
                problems.append(f"{name}: {what}: \"sha256\" must be 64 lowercase hex digits: every download is checked")
            if "size" in d and (not isinstance(d["size"], int) or d["size"] <= 0):
                problems.append(f"{name}: {what}: \"size\" must be a number of bytes")
            if d.get("unpack") is not None and d["unpack"] not in BUILD_UNPACK:
                problems.append(f"{name}: {what}: \"unpack\" must be one of {sorted(BUILD_UNPACK)}")
            if "strip" in d and (not isinstance(d["strip"], int) or not 0 <= d["strip"] <= 4 or d.get("unpack") != "tar"):
                problems.append(f"{name}: {what}: \"strip\" is a number of folders, for \"unpack\" tar")
            sub = d.get("path")
            if sub is not None and (not isinstance(sub, str) or not sub or sub.startswith("/") or ".." in sub.split("/") or "\\" in sub
                                    or d.get("unpack") is None):
                problems.append(f"{name}: {what}: \"path\" must be a relative path inside what's unpacked")
        if ids_everywhere is None:
            ids_everywhere = ids
        else:
            ids_everywhere &= ids
    ids_everywhere = ids_everywhere or set()
    def words(text, where):
        for word in BUILD_PLACEHOLDER.findall(text):
            if word not in ids_everywhere and word not in BUILD_WORDS:
                problems.append(f"{where}: {{{word}}} is neither a download every platform has nor one of {sorted(BUILD_WORDS)}")
    steps = build.get("steps")
    if not isinstance(steps, list) or not steps:
        problems.append("\"steps\" must list the commands to run")
        steps = []
    for i, step in enumerate(steps, 1):
        if not isinstance(step, dict) or set(step) - BUILD_STEP or not isinstance(step.get("run"), list) or not step["run"] \
                or not all(isinstance(w, str) and w for w in step["run"]):
            problems.append(f"step {i}: needs \"run\", a program and its arguments as a list of words (and only {sorted(BUILD_STEP)})")
            continue
        if not BUILD_PLACEHOLDER.fullmatch(step["run"][0]) or BUILD_PLACEHOLDER.fullmatch(step["run"][0]).group(1) not in ids_everywhere:
            problems.append(f"step {i}: the program must be one of the downloads, as {{id}}, never one the computer happens to have")
        for w in step["run"]:
            words(w, f"step {i}")
        if "once" in step and not isinstance(step["once"], bool):
            problems.append(f"step {i}: \"once\" is true or false")
    output = build.get("output")
    if not isinstance(output, str) or not output.startswith("{work}/") or ".." in output.split("/"):
        problems.append("\"output\" must be a folder inside {work}")
    if "game" in build and not isinstance(build["game"], bool):
        problems.append("\"game\" is true or false")
    if build.get("to", "downloads") not in BUILD_TO:
        problems.append(f"\"to\" must be one of {sorted(BUILD_TO)}")
    into = build.get("into")
    if into is not None:
        if build.get("to") != "data":
            problems.append("\"into\" is only for \"to\" data: in Download everything goes in the port's folder")
        elif not isinstance(into, dict) or not into or set(into) - BUILD_INTO or not all(
                isinstance(v, str) and (v == "" or (BUILD_INTO_PATH.match(v) and "." not in v.split("/") and ".." not in v.split("/")))
                for v in into.values()):
            problems.append(f"\"into\" names folders inside the port's files folder for {sorted(BUILD_INTO)}, as \"user/msr/recomp-android\"")
    if "minutes" in build and (not isinstance(build["minutes"], int) or build["minutes"] <= 0):
        problems.append("\"minutes\" is a whole number")
    then = build.get("then", [])
    if not isinstance(then, list) or not all(isinstance(x, str) and x.strip() for x in then):
        problems.append("\"then\" must be a list of sentences")
    else:
        for x in then:
            for word in BUILD_PLACEHOLDER.findall(x):
                if word not in ("game", "output"):
                    problems.append(f"then: only {{game}} and {{output}} are filled in, not {{{word}}}")
    return problems


def check_override(path):
    """Problems with one override file, as messages; none when it's fine."""
    problems = []
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:
        return [f"{path.name}: isn't valid JSON ({e})"]
    if not isinstance(data, dict):
        return [f"{path.name}: must be an object"]
    pkg = path.stem
    if not PACKAGE.match(pkg):
        problems.append(f"{path.name}: the file name must be the app's package name")
    if data.get("package", pkg) != pkg:
        problems.append(f"{path.name}: \"package\" doesn't match the file name")
    for k, v in data.items():
        if k not in FIELDS:
            problems.append(f"{path.name}: unknown field \"{k}\"")
        elif v is not None and not isinstance(v, FIELDS[k]):
            problems.append(f"{path.name}: \"{k}\" must be a {FIELDS[k].__name__}")
    if isinstance(data.get("system"), str) and not SYSTEM.match(data["system"]):
        problems.append(f"{path.name}: \"system\" must be a Mirmire console id such as n64")
    for rom in data.get("roms") or []:
        if not isinstance(rom, dict) or not MD5.match(str(rom.get("md5", ""))):
            problems.append(f"{path.name}: each of \"roms\" needs an \"md5\" of 32 lowercase hex digits")
    files = data.get("files")
    if isinstance(files, dict):
        if files.get("mode") not in FILE_MODES:
            problems.append(f"{path.name}: \"files.mode\" must be one of {sorted(FILE_MODES)}")
        if files.get("mode") == "folder" and not isinstance(files.get("path"), str):
            problems.append(f"{path.name}: \"files.mode\" folder needs a \"files.path\"")
        if set(files) - FILE_FIELDS:
            problems.append(f"{path.name}: \"files\" may only have {sorted(FILE_FIELDS)}")
        steps = files.get("steps")
        if steps is not None and (not isinstance(steps, list) or not all(isinstance(x, str) and x.strip() for x in steps)):
            problems.append(f"{path.name}: \"files.steps\" must be a list of sentences")
        if files.get("mode") == "pc" and not steps:
            problems.append(f"{path.name}: \"files.mode\" pc needs \"files.steps\"")
        if "build" in files:
            if files.get("mode") != "pc":
                problems.append(f"{path.name}: \"files.build\" is only for \"files.mode\" pc")
            problems += [f"{path.name}: files.build: {p}" for p in check_build(files["build"])]
    regions = data.get("regions")
    if isinstance(regions, list) and (not regions or not all(r in REGIONS_OK for r in regions)):
        problems.append(f"{path.name}: \"regions\" must list some of {sorted(REGIONS_OK)}")
    for d in data.get("dumps") or []:
        if not isinstance(d, dict) or set(d) - DUMP_ENTRY or not isinstance(d.get("name"), str) \
                or not isinstance(d.get("size"), int) or d["size"] <= 0 or d.get("part", "file") not in DUMP_PARTS \
                or not (HEX40.match(str(d.get("sha1", ""))) or HEX64.match(str(d.get("sha256", "")))):
            problems.append(f"{path.name}: each of \"dumps\" needs a \"name\", a \"size\" in bytes and a lowercase \"sha1\" or "
                            f"\"sha256\"; \"part\" is one of {sorted(DUMP_PARTS)} (and only {sorted(DUMP_ENTRY)})")
    packs = data.get("packs")
    if isinstance(packs, dict):
        if packs.get("kind", "files") not in PACK_KINDS:
            problems.append(f"{path.name}: \"packs.kind\" must be one of {sorted(PACK_KINDS)}")
        if not isinstance(packs.get("skip", []), list) or not all(isinstance(x, str) for x in packs.get("skip", [])):
            problems.append(f"{path.name}: \"packs.skip\" must be a list of folders inside the pack")
        problems += [f"{path.name}: unknown field \"packs.{k}\"" for k in packs if k not in PACK_FIELDS]
        if packs.get("how") not in PACK_HOWS:
            problems.append(f"{path.name}: \"packs.how\" must be one of {sorted(PACK_HOWS)}")
        if packs.get("how") == "folder" and not isinstance(packs.get("path"), str):
            problems.append(f"{path.name}: \"packs.how\" folder needs a \"packs.path\" (from the top of shared storage)")
        if not isinstance(packs.get("formats", []), list) or not all(isinstance(f, str) and re.match(r"^[a-z0-9]{1,8}$", f) for f in packs.get("formats", [])):
            problems.append(f"{path.name}: \"packs.formats\" must be file extensions such as [\"rtz\"]")
        if packs.get("thunderstore") is not None and not re.match(r"^[a-z0-9-]+$", str(packs["thunderstore"])):
            problems.append(f"{path.name}: \"packs.thunderstore\" must be a community id such as banjo-recompiled")
        if packs.get("match") is not None:
            try:
                re.compile(packs["match"])
            except (re.error, TypeError):
                problems.append(f"{path.name}: \"packs.match\" must be a regular expression")
        for e in packs.get("list") or []:
            if not isinstance(e, dict) or not e.get("name") or not str(e.get("url", "")).startswith("https://") or set(e) - PACK_ENTRY:
                problems.append(f"{path.name}: each of \"packs.list\" needs a \"name\" and an https \"url\" (and only {sorted(PACK_ENTRY)})")
    for field in ("apk", "cover"):
        url = data.get(field)
        if isinstance(url, str) and not url.startswith("https://"):
            problems.append(f"{path.name}: \"{field}\" must be an https address")
    return problems


def thunderstore_lists(overrides):
    """Each Thunderstore community an override names, with its package list (None when it didn't load)."""
    names = sorted({o["packs"]["thunderstore"] for o in overrides.values() if isinstance(o.get("packs"), dict) and o["packs"].get("thunderstore")})
    stores = {}
    for name in names:
        text = fetch(THUNDERSTORE.format(name) + "api/v1/package/", timeout=90)
        try:
            stores[name] = json.loads(text) if text else None
        except ValueError:
            stores[name] = None
        if stores[name] is None:
            print(f"Thunderstore's {name} list didn't load: its ports list no packs this time", file=sys.stderr)
    return stores


def load_overrides():
    overrides, problems = {}, []
    for path in sorted(OVERRIDES.glob("*.json")):
        found = check_override(path)
        problems += found
        if not found:
            data = json.loads(path.read_text(encoding="utf-8"))
            for rom in data.get("roms") or []:
                rom.setdefault("from", "override")
            overrides[path.stem] = data
    return overrides, problems


# --- Main ----------------------------------------------------------------------------------------------------------

def write(out, ports, source):
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"version": VERSION, "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                               "source": source, "ports": ports}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def keep_published(out, why):
    """Writes the ports.json already published to [out], so a failed build doesn't take the list away."""
    print(f"Couldn't build the ports catalog ({why}); keeping the published one.", file=sys.stderr)
    text = fetch(PUBLISHED)
    try:
        if text and json.loads(text).get("ports"):
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_text(text, encoding="utf-8")
            return 0
    except ValueError:
        pass
    print("There's no published ports.json to keep either; none is written.", file=sys.stderr)
    return 0


def main():
    args = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    args.add_argument("--check", action="store_true", help="check ports/overrides only, offline")
    args.add_argument("--catalog", type=Path, help="a DroidRecomp catalog.json already downloaded")
    args.add_argument("--recompa", type=Path, help="a Recompa index.json already downloaded")
    args.add_argument("--out", type=Path, default=OUT, help="where to write ports.json (default dist/ports.json)")
    opts = args.parse_args()

    overrides, problems = load_overrides()
    for p in problems:
        print(p, file=sys.stderr)
    if opts.check:
        print(f"{len(overrides)} override(s) checked" + (f", {len(problems)} problem(s)" if problems else ", all fine"))
        return 1 if problems else 0
    if problems:
        return 1

    try:
        text = opts.catalog.read_text(encoding="utf-8") if opts.catalog else fetch(CATALOG)
        catalog = json.loads(text or "")
        repos = sorted({a["repo"] for a in catalog["apps"] if "github.com/" in a.get("repo_url", "") and a.get("repo")})
        with concurrent.futures.ThreadPoolExecutor(8) as pool:
            found = dict(zip(repos, pool.map(package_of, repos)))
            packages = {r: pkg for r, (pkg, _) in found.items() if pkg}
            guessed = {r for r, (pkg, sure) in found.items() if pkg and not sure}
            kept = [r for r in repos if packages.get(r)]
            readmes = dict(zip(kept, pool.map(readme_of, kept)))
            lists = dict(zip(DATS, pool.map(lambda s: fetch(NO_INTRO + urllib.parse.quote(DATS[s] + ".dat"), timeout=60), DATS)))
        dats = {s: parse_dat(t) for s, t in lists.items() if t}
        stores = thunderstore_lists(overrides)
        index = json.loads((opts.recompa.read_text(encoding="utf-8") if opts.recompa else fetch(RECOMPA, timeout=120)) or "")
        recompa = recompa_ports(index, dats)
        if not recompa:
            raise ValueError("Recompa's catalog has no ports")
        missing = sorted(set(DATS) - set(dats))
        if missing:
            print("No-Intro lists that didn't load (those consoles get no hashes this time): " + ", ".join(missing), file=sys.stderr)
        ports = build(catalog, packages, readmes, dats, overrides, guessed, stores, recompa)
        token = os.environ.get("GITHUB_TOKEN")
        print(f"Android tools: {build_tool('apksigner')}, {build_tool('aapt2')}", file=sys.stderr)
        if token and build_tool("apksigner") and build_tool("aapt2"):
            update_releases(ports, latest_releases([r for r in map(github_repo, ports) if r], token))
        else:
            print("Newer releases weren't looked for: that needs GITHUB_TOKEN and the Android SDK's apksigner and aapt2", file=sys.stderr)
    except Exception as e:  # anything at all: the published list stays
        return keep_published(opts.out, e)
    if not ports:
        return keep_published(opts.out, "no ports were found")
    # A port dropped from the list leaves the Ports console of everyone who has it, so a build that loses many at
    # once (GitHub failing for a while, a changed catalog format) keeps the published list instead.
    try:
        published = {p["package"] for p in json.loads(fetch(PUBLISHED) or "{}").get("ports", [])}
    except ValueError:
        published = set()
    dropped = sorted(published - {p["package"] for p in ports})
    if dropped:
        print("Dropped since the published list: " + ", ".join(dropped), file=sys.stderr)
    if published and len(dropped) > len(published) * MAX_DROPPED:
        return keep_published(opts.out, f"{len(dropped)} of {len(published)} published ports would be dropped")

    for p in ports:
        for rom in p.get("roms", []):
            print(f"  {p['package']:<44} {rom['from']:<9} {rom['md5'][:8]}  {rom['name']}")
    cartridge = [p for p in ports if p.get("system") in DATS]
    hashed = [p for p in cartridge if p.get("roms")]
    write(opts.out, ports, "DroidRecomp catalog " + str(catalog.get("catalogVersion", "")) + ", " + str(catalog.get("updatedAt", ""))
          + "; Recompa catalog " + str(index.get("generated_at", "")))
    for p in ports:
        for pack in (p.get("packs") or {}).get("list", []):
            print(f"  {p['package']:<44} pack      {pack['name']} ({round((pack.get('size') or 0) / 1e6)} MB)")
    print(f"{len(ports)} ports ({len(recompa)} from Recompa, {len(overrides)} override(s)); {len(hashed)} of {len(cartridge)} cartridge ports have ROM hashes -> {opts.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
