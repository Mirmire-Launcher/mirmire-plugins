#!/usr/bin/env python3
"""Porcelain's consoles with their moving parts, from Mirmire Cartouche.

For each console in CONSOLES: exports its model with every lid, tray, flap and switch a node of its own, and its game's
medium (cartridge, disc or card), with Cartouche's own exporter (scripts/export_console.gd, run by Godot, headless);
packs them (textures at 1024 pixels as WebP, meshopt geometry, every triangle, name and node kept); and writes
plugin/porcelain/models/parts.json: how each part moves, where the game sits, and the console's launch steps
(its launch.json, as docs/adding-a-launch-animation.md of Mirmire Cartouche describes them).

The nine consoles Cartouche has no moving parts for (OTHERS) get theirs from tools/others.mjs, which cuts them out of
Cartouche's model files and writes their loading steps (tools/others.spec.mjs); they are packed the same way.

Usage: tools/consoles.py [console ...]     Needs Godot 4.7 (GODOT, or ~/Applications/Godot.app) and npx.
"""
import json, os, struct, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
CARTOUCHE = HERE.parent.parent / "mirmire-cartouche"
MODELS = HERE / "plugin" / "porcelain" / "models"
GODOT = os.environ.get("GODOT") or str(Path.home() / "Applications/Godot.app/Contents/MacOS/Godot")
# Each console's folder in Cartouche, and the medium its games come on.
CONSOLES = {
    "nes": "nes_cart", "snes": "snes_pal_cart", "n64": "n64_cart", "gb": "gb_cart", "gbc": "gbc_cart", "gba": "gba_cart",
    "mastersystem": "master_cart", "megadrive": "genesis_cart", "psx": "ps1_cd", "dreamcast": "dreamcast_gd",
    "ds_lite": "nds_card", "psp": "psp_umd", "ps2_fat": "ps2_dvd", "gc": "gc_mini_dvd", "wii": "wii_dvd",
    "switch": "switch_card", "xbox": "xbox_dvd", "xbox360": "xbox360_dvd",
}
# A medium Cartouche may ship but others may not (its author's licence is to Cartouche alone, see its LICENSE.txt):
# Porcelain draws a plain cartridge of the same size instead, [width, height, thickness] in the models' units.
PLAIN = {"n64_cart": [1.16, 0.75, 0.18]}
# Consoles Cartouche has no moving parts for: Porcelain cuts its own (tools/others.mjs).
OTHERS = ("3ds_xl", "atari2600", "atarilynx", "ngpc", "ps3", "psvita", "saturn", "steam_deck", "wiiu")
TEXTURE = "1024"            # the widest a texture is kept, in pixels: what the models' own textures are
PLAYED = ("dur", "ease", "hold", "parts", "disc", "console", "fx")


def export(folder, out):
    if (out / f"{folder}.glb").is_file():
        return
    subprocess.run([GODOT, "--headless", "--path", str(CARTOUCHE / "app"), "-s", str(CARTOUCHE / "scripts/godot_tool.gd"), "--",
                    str(CARTOUCHE / "scripts/export_console.gd"), folder, str(out)], check=True, capture_output=True, timeout=300)
    if not (out / f"{folder}.glb").is_file():
        sys.exit(f"{folder}: Godot wrote no model")


def small(source, target, whole=False):
    target.parent.mkdir(parents=True, exist_ok=True)
    # A few models hold a mesh the meshopt encoder refuses: those keep plain geometry, which is small anyway.
    for packing in ("meshopt", "false"):
        done = subprocess.run(["npx", "--yes", "@gltf-transform/cli", "optimize", str(source), str(target), "--compress", packing,
                               "--texture-compress", "webp", "--texture-size", TEXTURE, "--simplify", "false"] +
                              # A console with parts keeps each as a node of its own; one without is flattened and joined.
                              ([] if whole else ["--join", "false", "--flatten", "false", "--instance", "false", "--palette", "false",
                                                 "--prune", "false"]),
                              capture_output=True, timeout=600)
        if done.returncode == 0:
            return
    sys.exit(f"{source.name}: {done.stdout.decode()[-300:]}")


def shown(glb):
    data = glb.read_bytes()
    root = json.loads(data[20:20 + struct.unpack("<I", data[12:16])[0]])
    node = root["nodes"][root["scenes"][0]["nodes"][0]]
    if "translation" in node or "rotation" in node or "matrix" in node:
        sys.exit(f"{glb.name}: its root is moved or turned, not only larger")
    return node.get("scale", [1])[0]


def main():
    wanted = sys.argv[1:] or list(CONSOLES) + list(OTHERS)
    raw = Path(os.environ.get("RAW") or tempfile.mkdtemp())
    path = MODELS / "parts.json"
    parts = json.loads(path.read_text()) if path.is_file() else {"consoles": {}, "media": {}}
    for console in wanted:
        if console in OTHERS:
            # Cartouche has these in one piece: tools/others.mjs cuts their moving parts out and writes their steps.
            subprocess.run(["node", str(HERE / "tools" / "others.mjs"), console], check=True)
            small(HERE / ".raw" / f"{console}.parts.glb", MODELS / f"{console}.glb")
            for cart in (HERE / ".raw").glob(f"{console}_cart.glb"):
                small(cart, MODELS / "media" / cart.name)
            parts = json.loads(path.read_text())
            print(console, "with Porcelain's own parts")
            continue
        medium = CONSOLES[console]
        for folder, to in ((console, MODELS / f"{console}.glb"), (medium, MODELS / "media" / f"{medium}.glb")):
            export(folder, raw)
            if folder in PLAIN:
                to.unlink(missing_ok=True)
            else:
                small(raw / f"{folder}.glb", to)
        model = json.loads((raw / f"{console}.model.json").read_text())
        launch = json.loads((CARTOUCHE / "app/carousel/consoles" / console / "launch.json").read_text())
        parts["consoles"][console] = {
            "medium": medium, "presented": model["presented"]["rotation"], "seat": model["seat"], "approach": model["approach"],
            "parts": model["moving_parts"], "choice": launch["choice"],
            "steps": [{k: s[k] for k in PLAYED if k in s} for s in launch["steps"]],
        }
        about = json.loads((raw / f"{medium}.model.json").read_text())
        # A medium's model stands larger than life in Cartouche's row of games: "shown" is how much, to undo on the seat.
        parts["media"][medium] = {"media": about["media"], "title_area": about["title_area"], "shown": shown(raw / f"{medium}.glb")}
        if medium in PLAIN:
            parts["media"][medium]["plain"] = PLAIN[medium]
        print(console, "with", medium)
    path.write_text(json.dumps(parts, separators=(",", ":")) + "\n")
    print(f"{path}: {path.stat().st_size // 1024} KB")


main()
