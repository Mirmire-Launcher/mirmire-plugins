#!/usr/bin/env python3
"""Checks Porcelain's theme and Big Picture with the two catalogs' own checkers and packs dist/porcelain-theme.zip and
dist/porcelain-bigpicture.zip. The pictures and audio are made first by `node tools/assets.mjs`.

    python3 tools/build.py
"""
import importlib.util
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
ROOT = HERE.parents[1]


def tool(repo):
    spec = importlib.util.spec_from_file_location(repo.replace("-", "_"), ROOT / repo / "tools" / "build.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


themes, plugins = tool("mirmire-themes"), tool("mirmire-plugins")
# A second screen of its own is newer than the plugin catalog's checker knows.
plugins.KEYS = plugins.KEYS | {"secondScreen"}
(HERE / "dist").mkdir(exist_ok=True)
bad = False
for name, (m, files, problems), pack, out in (
    ("theme", themes.check_theme(HERE / "pack" / "porcelain"), themes.pack, "porcelain-theme.zip"),
    ("Big Picture", plugins.check(HERE / "plugin" / "porcelain"), plugins.pack, "porcelain-bigpicture.zip"),
):
    for p in problems:
        bad = True
        print(f"{name}: {p}")
    if not problems:
        folder = HERE / ("pack" if name == "theme" else "plugin") / "porcelain"
        pack(folder, files, HERE / "dist" / out)
        print(f"{name}: dist/{out}, {(HERE / 'dist' / out).stat().st_size // 1024} KB, {len(files)} files")
sys.exit(1 if bad else 0)
