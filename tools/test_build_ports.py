#!/usr/bin/env python3
"""Offline tests for build_ports.py's matching: python3 tools/test_build_ports.py"""
import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("build_ports", Path(__file__).with_name("build_ports.py"))
bp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bp)


def dat(*games):
    """A No-Intro list with one ROM per (name, md5[, file extension])."""
    out = []
    for g in games:
        name, md5, ext = (g + ("z64",))[:3]
        out.append(f'game (\n\tname "{name}"\n\trom ( name "{name}.{ext}" size 1 crc 0 md5 {md5.upper()} sha1 {(md5 + md5[:8]).upper()} )\n)\n')
    return bp.parse_dat("".join(out))


def md5(n):
    return f"{n:032x}"


N64 = dat(("Banjo-Kazooie (USA)", md5(1)), ("Banjo-Kazooie (USA)", md5(2), "v64"), ("Banjo-Kazooie (USA) (Rev 1)", md5(3)),
          ("Banjo-Kazooie (Europe) (En,Fr,De)", md5(4)), ("Perfect Dark (USA)", md5(5)), ("Perfect Dark (USA) (Rev 1)", md5(6)),
          ("Legend of Zelda, The - Majora's Mask (USA)", md5(7)), ("Legend of Zelda, The - Majora's Mask (USA) (GameCube)", md5(8)),
          ("Star Fox 64 (USA)", md5(9)), ("Star Fox 64 (USA) (LodgeNet)", md5(10)), ("Doraemon 3 - Nobita no Machi SOS! (Japan)", md5(11)))
GBC = dat(("Pokemon Gold (Taiwan) (En)", md5(20)), ("Pokemon - Gold Version (USA, Europe) (SGB Enhanced) (GB Compatible)", md5(21)),
          ("Wario Land 3 (World) (En,Ja)", md5(22)), ("Foo (China)", md5(23)))


def names(rows, needs, game=""):
    return [n for n, _ in bp.pick(rows, needs, game)]


class Pick(unittest.TestCase):
    def test_n64_keeps_only_z64_rows(self):
        self.assertEqual([a["md5"] for _, a in bp.pick(N64, "Banjo-Kazooie (USA) v1.0 ROM (.z64)", "")], [md5(1)])

    def test_revision(self):
        self.assertEqual(names(N64, "Perfect Dark (USA) v1.1 ROM (.z64)"), ["Perfect Dark (USA) (Rev 1)"])
        self.assertEqual(names(N64, "Perfect Dark (USA) v1.0 ROM (.z64)"), ["Perfect Dark (USA)"])
        # No revision named: the first release.
        self.assertEqual(names(N64, "Perfect Dark (USA) ROM (.z64)"), ["Perfect Dark (USA)"])

    def test_name_order_and_rereleases(self):
        self.assertEqual(names(N64, "The Legend of Zelda: Majora's Mask (USA) ROM (.z64)"), ["Legend of Zelda, The - Majora's Mask (USA)"])
        self.assertEqual(names(N64, "Star Fox 64 (USA) v1.0 ROM (.z64)"), ["Star Fox 64 (USA)"])

    def test_retail_files_falls_back_to_the_game_and_usa(self):
        self.assertEqual(names(N64, "Retail / PC Files Required", "Banjo-Kazooie"), ["Banjo-Kazooie (USA)"])
        self.assertEqual(names(N64, "Original Doraemon 3: Nobita no Machi SOS! game assets / retail files"),
                         ["Doraemon 3 - Nobita no Machi SOS! (Japan)"])

    def test_never_an_unofficial_release(self):
        self.assertEqual(names(GBC, "Original Pokémon Gold game assets / retail files"),
                         ["Pokemon - Gold Version (USA, Europe) (SGB Enhanced) (GB Compatible)"])
        self.assertEqual(names(GBC, "Original ROM / Game files required", "Foo"), [])

    def test_world(self):
        self.assertEqual(names(GBC, "Original Wario Land 3 game assets / retail files"), ["Wario Land 3 (World) (En,Ja)"])

    def test_unknown_game(self):
        self.assertEqual(names(N64, "Retail / PC Files Required", "Mystery Game"), [])


class Roms(unittest.TestCase):
    def test_hashes_in_a_readme_win_and_can_be_several(self):
        readme = f"Supported ROMs:\n- US: {md5(5)}\n- US Rev 1: {md5(6)}\nBuilt from commit {'a' * 40}"
        roms = bp.roms_for(N64, {"needs": "Perfect Dark (USA) ROM", "game": "Perfect Dark"}, readme)
        self.assertEqual([(r["md5"], r["from"]) for r in roms], [(md5(5), "readme"), (md5(6), "readme")])

    def test_no_list_no_hashes(self):
        self.assertEqual(bp.roms_for([], {"needs": "Skate 3 (USA)", "game": "Skate 3"}, ""), [])


class Packages(unittest.TestCase):
    GRADLE = """android {
    namespace "com.psprecomp.vcs"
    defaultConfig {
        applicationId "com.psprecomp.vcs"
    }
    productFlavors {
        vcs {
            dimension "game"
            applicationId "com.psprecomp.vcs"
        }
        lcs {
            dimension "game"
            applicationId "com.psprecomp.lcs"
        }
    }
}"""

    def package(self, repo, text):
        real = bp.fetch
        bp.fetch = lambda url, **_: text if url.endswith("android/app/build.gradle") else None
        try:
            return bp.package_of(repo)
        finally:
            bp.fetch = real

    def test_the_flavor_the_repository_is_named_after(self):
        self.assertEqual(self.package("x/PSPRecomp-LCS-Android", self.GRADLE), ("com.psprecomp.lcs", True))
        self.assertEqual(self.package("x/PSPRecomp-VCS-Android", self.GRADLE), ("com.psprecomp.vcs", True))
        # Named after neither: the namespace's, as a guess.
        self.assertEqual(self.package("x/PSPRecomp", self.GRADLE), ("com.psprecomp.vcs", False))

    def test_an_app_without_an_application_id_is_its_namespace(self):
        self.assertEqual(self.package("x/y", "android { namespace = 'com.x.game' }"), ("com.x.game", True))

    def test_an_id_chosen_in_code(self):
        text = "android {\n namespace = 'com.d.cosmo'\n defaultConfig {\n  applicationId = preview ? 'com.d.cosmo.test' : 'com.d.cosmo'\n }\n}"
        self.assertEqual(self.package("x/y", text), ("com.d.cosmo", False))


class Build(unittest.TestCase):
    CATALOG = {"apps": [
        {"repo": "a/banjo", "repo_url": "https://github.com/a/banjo", "game": "Banjo-Kazooie", "origin": "n64",
         "needs": "Banjo-Kazooie (USA) v1.0 ROM (.z64)", "min_android": "Android 9.0+ (ARM64)", "architectures": ["arm64-v8a"],
         "apk_url": "https://github.com/a/banjo/releases/download/android-v0.1.2/Banjo.apk", "version": "android-v0.1.1",
         "graphics": {"fps_target": 120}, "input": {"controller": True},
         "cover_cdn": "https://moopuu.github.io/droid-recomp/covers/banjo.jpg?v=5.3"},
        {"repo": "b/skate", "repo_url": "https://github.com/b/skate", "game": "Skate 3", "origin": "x360", "needs": "Skate 3 disc",
         "cover_cdn": "covers/skate.jpg"},
        {"repo": "c/engine", "repo_url": "https://github.com/c/engine", "game": "One", "origin": "pc"},
        {"repo": "c/engine", "repo_url": "https://github.com/c/engine", "game": "Two", "origin": "pc"},
    ]}
    PACKAGES = {"a/banjo": "com.a.banjo", "b/skate": "com.b.skate", "c/engine": "com.c.engine"}

    def test_fields(self):
        ports = {p["package"]: p for p in bp.build(self.CATALOG, self.PACKAGES, {}, {"n64": N64}, {})}
        banjo = ports["com.a.banjo"]
        self.assertEqual(banjo["version"], "android-v0.1.2")  # the APK's tag, not DroidRecomp's older version
        self.assertEqual((banjo["minSdk"], banjo["fps"], banjo["controller"], banjo["system"]), (28, 120, True, "n64"))
        self.assertEqual([r["md5"] for r in banjo["roms"]], [md5(1)])
        self.assertNotIn("roms", ports["com.b.skate"])  # a disc console
        self.assertEqual(banjo["cover"], "https://moopuu.github.io/droid-recomp/covers/banjo.jpg?v=5.3")
        self.assertNotIn("cover", ports["com.b.skate"])  # not an https address
        self.assertNotIn("com.c.engine", ports)  # one repository for several games

    def test_a_fork_with_a_guessed_id_gives_way(self):
        catalog = {"apps": [
            {"repo": "x/vcs", "repo_url": "https://github.com/x/vcs", "game": "Vice City Stories", "origin": "psp"},
            {"repo": "x/lcs", "repo_url": "https://github.com/x/lcs", "game": "Liberty City Stories", "origin": "psp"}]}
        packages = {"x/vcs": "com.x.vcs", "x/lcs": "com.x.vcs"}
        self.assertEqual([p["title"] for p in bp.build(catalog, packages, {}, {}, {}, guessed={"x/lcs"})], ["Vice City Stories"])
        self.assertEqual(bp.build(catalog, packages, {}, {}, {}), [])  # neither stated: which game it is can't be told

    def test_overrides(self):
        overrides = {"com.a.banjo": {"roms": [], "files": {"mode": "picker"}, "fps": None},
                     "com.someone.new": {"title": "New Port", "system": "snes"}}
        ports = {p["package"]: p for p in bp.build(self.CATALOG, self.PACKAGES, {}, {"n64": N64}, overrides)}
        self.assertNotIn("roms", ports["com.a.banjo"])
        self.assertNotIn("fps", ports["com.a.banjo"])
        self.assertEqual(ports["com.a.banjo"]["files"], {"mode": "picker"})
        self.assertEqual(ports["com.someone.new"], {"package": "com.someone.new", "title": "New Port", "system": "snes"})

    def test_texture_packs(self):
        def pkg(name, desc, score=0, **kw):
            return {"name": name, "owner": "Someone", "rating_score": score, "package_url": "https://thunderstore.io/c/banjo-recompiled/p/Someone/" + name + "/",
                    "versions": [{"version_number": "1.0.0", "description": desc, "file_size": 1000,
                                  "download_url": "https://thunderstore.io/package/download/Someone/" + name + "/1.0.0/"}], **kw}
        listing = [pkg("BK_Reloaded", "Banjo-Kazooie HD texture pack", 17), pkg("Furnace_Fun_Skip", "Skips the quiz"),
                   pkg("Old_HD", "HD textures", 50, is_deprecated=True), pkg("Toon_Font", "Toon font textures", 5)]
        overrides = {"com.a.banjo": {"packs": {"how": "import", "thunderstore": "banjo-recompiled",
                                                "list": [{"name": "By hand", "url": "https://example.org/p.rtz"}]}}}
        ports = {p["package"]: p for p in bp.build(self.CATALOG, self.PACKAGES, {}, {}, overrides, stores={"banjo-recompiled": listing})}
        packs = ports["com.a.banjo"]["packs"]
        self.assertEqual([p["name"] for p in packs["list"]], ["By hand", "BK Reloaded", "Toon Font"])  # best rated first, after the hand-listed
        self.assertEqual((packs["how"], packs["formats"], packs["more"]), ("import", ["rtz"], "https://thunderstore.io/c/banjo-recompiled/"))
        self.assertEqual(packs["list"][1]["url"], "https://thunderstore.io/package/download/Someone/BK_Reloaded/1.0.0/")
        # Thunderstore not loading leaves the hand-listed packs and the link.
        ports = {p["package"]: p for p in bp.build(self.CATALOG, self.PACKAGES, {}, {}, overrides, stores={"banjo-recompiled": None})}
        self.assertEqual([p["name"] for p in ports["com.a.banjo"]["packs"]["list"]], ["By hand"])
        self.assertNotIn("packs", ports["com.b.skate"])

    def test_pack_override_checks(self):
        with tempfile.TemporaryDirectory() as d:
            good = Path(d, "com.a.snap.json")
            good.write_text(json.dumps({"packs": {"how": "folder", "path": "Snap64/texture_packs", "formats": ["rtz"], "thunderstore": "pokemon-snap-recompiled"}}))
            self.assertEqual(bp.check_override(good), [])
            bad = Path(d, "com.a.bad.json")
            bad.write_text(json.dumps({"packs": {"how": "folder", "formats": [".RTZ"], "thunderstore": "Not A Community", "match": "(", "list": [{"name": "x", "url": "http://x"}], "colour": 1}}))
            self.assertEqual(len(bp.check_override(bad)), 6)

    def test_folder_packs_and_dumps(self):
        with tempfile.TemporaryDirectory() as d:
            good = Path(d, "com.a.mm.json")
            good.write_text(json.dumps({
                "dumps": [{"name": "USA Rev 1", "part": "main", "size": 654643200, "sha256": "9c" * 32},
                          {"name": "Europe", "size": 748580864, "sha1": "4d" * 20, "note": "experimental"}],
                "packs": {"how": "folder", "path": "mm3dport/load/textures/0004000000125500", "kind": "tree",
                          "root": "load/textures/0004000000125500", "skip": ["UI/PAL/GER"], "then": "pick the folder in the port.",
                          "list": [{"name": "4K", "url": "https://example.org/4k.zip", "manual": True}]}}))
            self.assertEqual(bp.check_override(good), [])
            bad = Path(d, "com.a.bad.json")
            bad.write_text(json.dumps({
                "dumps": [{"name": "x", "size": 1, "md5": "00"}, {"name": "y", "size": 0, "sha1": "4d" * 20},
                          {"name": "z", "size": 1, "sha256": "9C" * 32}, {"name": "w", "size": 1, "sha1": "4d" * 20, "part": "rom"}],
                "packs": {"how": "folder", "path": "x", "kind": "zip", "skip": "UI"}}))
            self.assertEqual(len(bp.check_override(bad)), 6)
        overrides = {"com.a.banjo": {"packs": {"how": "folder", "path": "p", "kind": "tree", "root": "r", "skip": ["s"], "then": "t"},
                                     "dumps": [{"name": "USA", "size": 1, "sha1": "4d" * 20}]}}
        port = {p["package"]: p for p in bp.build(self.CATALOG, self.PACKAGES, {}, {}, overrides, stores={})}["com.a.banjo"]
        self.assertEqual({k: port["packs"][k] for k in ("kind", "root", "skip", "then")}, {"kind": "tree", "root": "r", "skip": ["s"], "then": "t"})
        self.assertEqual(port["dumps"][0]["name"], "USA")

    def test_override_checks(self):
        with tempfile.TemporaryDirectory() as d:
            good = Path(d, "com.a.banjo.json")
            good.write_text(json.dumps({"roms": [{"md5": md5(1)}], "files": {"mode": "folder", "path": "Banjo"}}))
            self.assertEqual(bp.check_override(good), [])
            bad = Path(d, "com.a.bad.json")
            bad.write_text(json.dumps({"package": "com.other", "roms": [{"md5": "XYZ"}], "files": {"mode": "folder"}, "colour": 1}))
            self.assertEqual(len(bp.check_override(bad)), 4)

    def test_build_recipe_checks(self):
        recipe = {
            "version": "v1",
            "platforms": {"macos-arm64": [{"id": "port", "url": "https://e/p.zip", "sha256": "ab" * 32, "unpack": "zip", "path": "recomp"},
                                          {"id": "python", "url": "https://e/py.tar.gz", "sha256": "cd" * 32, "unpack": "tar", "strip": 1, "path": "bin/python3"}],
                          "windows-x64": [{"id": "port", "url": "https://e/w.zip", "sha256": "ef" * 32, "unpack": "zip"},
                                          {"id": "python", "url": "https://e/py.zip", "sha256": "01" * 32, "unpack": "zip", "path": "python.exe"}]},
            "steps": [{"run": ["{python}", "{port}/build.py", "--setup", "{cache}/kit"], "once": True},
                      {"run": ["{python}", "{port}/build.py", "--dump", "{game}", "--user", "{work}", "--jobs", "{jobs}", "--v", "{version}"]}],
            "output": "{work}/out", "minutes": 5, "then": ["Choose {game}, then {output}."]}
        with tempfile.TemporaryDirectory() as d:
            good = Path(d, "com.a.albw.json")
            good.write_text(json.dumps({"files": {"mode": "pc", "steps": ["By hand."], "build": recipe}}))
            self.assertEqual(bp.check_override(good), [])
        bad = json.loads(json.dumps(recipe))
        bad["platforms"]["windows-x64"][0]["sha256"] = "AB" * 32           # not lowercase: every download is checked
        bad["platforms"]["windows-x64"][1]["url"] = "http://e/py.zip"      # not https
        bad["platforms"]["solaris"] = []                                     # unknown, and empty
        bad["steps"].append({"run": ["python3", "x.py"]})                    # a program the computer happens to have
        bad["steps"].append({"run": ["{python}", "{zig}"]})                  # not downloaded
        bad["output"] = "/tmp/out"
        bad["then"] = ["Choose {work}."]
        self.assertEqual(len(bp.check_build(bad)), 8)
        missing = json.loads(json.dumps(recipe))
        del missing["platforms"]["windows-x64"][1]                          # a step's program one platform lacks
        self.assertTrue(any("{python}" in p for p in bp.check_build(missing)))
        with tempfile.TemporaryDirectory() as d:
            picker = Path(d, "com.a.x.json")
            picker.write_text(json.dumps({"files": {"mode": "picker", "build": recipe}}))
            self.assertEqual(len(bp.check_override(picker)), 1)
        for listed in ("io.github.gminustwo.albw", "io.github.gminustwo.msrnative"):
            self.assertEqual(bp.check_override(Path(__file__).parent.parent / "ports" / "overrides" / f"{listed}.json"), [])
        # Into the port's own folder: "into" places the game and the output there, inside it.
        data = dict(recipe, to="data", into={"game": "user", "output": "user/msr/recomp-android"})
        self.assertEqual(bp.check_build(data), [])
        self.assertEqual(bp.check_build(dict(recipe, to="data")), [])
        self.assertEqual(len(bp.check_build(dict(recipe, into={"game": "user"}))), 1)          # into is only for data
        self.assertEqual(len(bp.check_build(dict(recipe, to="obb"))), 1)
        for wrong in ({"game": "../x"}, {"game": "/sdcard"}, {"saves": "user"}, {"game": "a/./b"}, {}):
            self.assertEqual(len(bp.check_build(dict(recipe, to="data", into=wrong))), 1, wrong)
        # Built for the release it names; a later release found for the port goes without it.
        def built(version):
            override = {"version": "v1", "apk": "https://e/1.apk", "updated": "2098-01-01", "files": {"mode": "pc", "steps": ["x"], "build": recipe}}
            listed = {"com.a.banjo": {"package": "com.a.banjo", "title": "Banjo-Kazooie", "version": version, "apk": "https://e/2.apk", "updated": "2099-01-01" if version != "v1" else "2026-01-01"}}
            return {p["package"]: p for p in bp.build(self.CATALOG, self.PACKAGES, {}, {}, {"com.a.banjo": override}, stores={}, recompa=listed)}["com.a.banjo"]
        self.assertEqual(built("v1")["files"]["build"]["version"], "v1")
        self.assertEqual(built("v2")["files"], {"mode": "pc", "steps": ["x"]})

    def test_an_override_release_gives_way_to_a_later_one(self):
        listed = {"com.a.banjo": {"package": "com.a.banjo", "title": "Banjo-Kazooie", "version": "v2", "apk": "https://e/2.apk",
                                  "updated": "2026-12-01"}}
        def built(override):
            return {p["package"]: p for p in bp.build(self.CATALOG, self.PACKAGES, {}, {}, {"com.a.banjo": override},
                                                       stores={}, recompa=listed)}["com.a.banjo"]
        port = built({"version": "v9", "apk": "https://e/9.apk", "updated": "2099-01-01", "needs": "x"})
        self.assertEqual((port["version"], port["apk"], port["needs"]), ("v9", "https://e/9.apk", "x"))
        found = built({"needs": "x"})
        port = built({"version": "v0", "apk": "https://e/0.apk", "updated": "2000-01-01", "needs": "x"})
        self.assertEqual((port["version"], port["apk"], port["needs"]), (found["version"], found["apk"], "x"))

    def test_regions_and_pc_setup_checks(self):
        with tempfile.TemporaryDirectory() as d:
            good = Path(d, "com.a.albw.json")
            good.write_text(json.dumps({"regions": ["USA", "Europe"], "files": {"mode": "pc", "steps": ["Build it.", "Copy it."]}}))
            self.assertEqual(bp.check_override(good), [])
            bad = Path(d, "com.a.bad.json")
            # A region No-Intro doesn't name, a pc setup with no steps, and a field files doesn't have.
            bad.write_text(json.dumps({"regions": ["Hyrule"], "files": {"mode": "pc", "how": "usb"}}))
            self.assertEqual(len(bp.check_override(bad)), 3)


class Recompa(unittest.TestCase):
    SHA = "a" * 64

    def index(self):
        fork = lambda repo, pkg, url, **kw: {"repo": repo, "package": pkg, "signer_sha256": "B" * 64, "release": {
            "tag": "v2", "published_at": "2026-12-01T22:49:16Z", "asset": {"url": url, "size": 1, "sha256": self.SHA, "abis": ["arm64-v8a"]}}, **kw}
        return {"ports": [
            {"id": "bk", "game": "Banjo-Kazooie", "original_platform": "n64", "type": "recomp", "requirements": {"abi": ["arm64-v8a"], "min_sdk": 26},
             "art": {"igdb_cover": "https://images.igdb.com/bk.jpg", "cover": "https://cdn2.steamgriddb.com/bk.png"},
             "forks": [fork("AurelioB/BanjoRecomp-Android", "com.aure.banjorecomp", "https://github.com/x/releases/download/v2/bk.apk")]},
            {"id": "albw", "game": "The Legend of Zelda: A Link Between Worlds", "original_platform": "3ds", "type": "recomp",
             "requirements": {"abi": ["armeabi-v7a"], "min_sdk": 24}, "art": {},
             "forks": [fork("a/beta", "io.x.albw", "https://github.com/a/beta/releases/download/v2/b.apk", channel="beta"),
                       fork("spacestate1/albw-native", "io.x.albw", "https://github.com/s/releases/download/v2/albw.apk"),
                       fork("z/zipped", "io.x.zip", "https://github.com/z/releases/download/v2/game.zip")]},
            {"id": "p4g", "game": "Persona 4 Golden", "original_platform": "pc", "type": "emulator", "requirements": {}, "art": {},
             "forks": [fork("q/p4g", "io.x.p4g", "https://github.com/q/releases/download/v2/p.apk")]},
            {"id": "emu", "name": "Some Emulator", "original_platform": "3ds", "type": "emulator", "requirements": {}, "art": {},
             "forks": [fork("q/emu", "io.x.emu", "https://github.com/q/releases/download/v1/e.apk")]}]}

    def test_reads_ports_by_package(self):
        ports = bp.recompa_ports(self.index(), {"n64": N64})
        # A game's own app with an emulator inside is that game's port; an emulator for any game isn't.
        self.assertEqual(sorted(ports), ["com.aure.banjorecomp", "io.x.albw", "io.x.p4g", "io.x.zip"])
        bk = ports["com.aure.banjorecomp"]
        self.assertEqual((bk["system"], bk["version"], bk["sha256"], bk["signer"], bk["minSdk"], bk["updated"]),
                         ("n64", "v2", self.SHA, "b" * 64, 26, "2026-12-01"))
        self.assertEqual(bk["cover"], "https://images.igdb.com/bk.jpg")  # IGDB's box art before SteamGridDB's
        self.assertEqual(bk["roms"][0]["name"], "Banjo-Kazooie (USA)")
        self.assertEqual(ports["io.x.albw"]["repo"], "spacestate1/albw-native")  # the stable fork, not the beta
        self.assertEqual(ports["io.x.albw"]["system"], "n3ds")
        self.assertNotIn("apk", ports["io.x.zip"])  # a ZIP isn't installed

    def test_merge_takes_the_release_only_from_the_same_repository(self):
        recompa = bp.recompa_ports(self.index(), {})
        ours = {"com.aure.banjorecomp": {"package": "com.aure.banjorecomp", "title": "Banjo-Kazooie", "repo": "aurelioB/banjorecomp-android",
                                         "apk": "https://old/bk.apk", "version": "v1", "cover": "https://moopuu/bk.jpg",
                                         "roms": [{"md5": md5(1), "name": "Banjo-Kazooie (USA)", "from": "readme"}]},
                "io.x.albw": {"package": "io.x.albw", "title": "ALBW", "repo": "someone/else", "apk": "https://else/a.apk"}}
        merged = bp.merge(ours, recompa)
        bk = merged["com.aure.banjorecomp"]
        self.assertEqual((bk["apk"], bk["version"], bk["sha256"]), ("https://github.com/x/releases/download/v2/bk.apk", "v2", self.SHA))
        self.assertEqual((bk["cover"], bk["roms"][0]["from"]), ("https://moopuu/bk.jpg", "readme"))  # DroidRecomp's kept
        albw = merged["io.x.albw"]
        self.assertEqual((albw["apk"], albw["title"]), ("https://else/a.apk", "ALBW"))  # another repository's release isn't taken
        self.assertIn("io.x.zip", merged)


if __name__ == "__main__":
    unittest.main()


class NewerReleases(unittest.TestCase):
    PORT = {"package": "io.github.gminustwo.albw", "repo": "gminustwo/albs", "version": "v0.0.6", "updated": "2026-12-14",
            "apk": "https://github.com/gminustwo/albs/releases/download/v0.0.6/alinkbetweenscreens-0.0.6-android-arm64.apk",
            "sha256": "a" * 64, "signer": "b" * 64, "minSdk": 24}

    def release(self, tag="v0.0.7", published="2026-12-17", names=("alinkbetweenscreens-0.0.7-android-arm64.apk",
                                                                     "alinkbetweenscreens-0.0.7-windows-x64.zip")):
        return {"tag": tag, "published": published, "assets": {n: (f"https://github.com/x/{n}", 1) for n in names}}

    def test_the_same_apk_of_a_newer_release(self):
        self.assertEqual(bp.github_repo(self.PORT), "gminustwo/albs")
        self.assertEqual(bp.newer_asset(self.PORT, self.release())[0], "alinkbetweenscreens-0.0.7-android-arm64.apk")
        # Several APKs: the one named as before; none of them so named: no telling which.
        two = self.release(names=("alinkbetweenscreens-0.0.7-android-arm64.apk", "alinkbetweenscreens-0.0.7-android-x86_64.apk"))
        self.assertEqual(bp.newer_asset(self.PORT, two)[0], "alinkbetweenscreens-0.0.7-android-arm64.apk")
        self.assertIsNone(bp.newer_asset(self.PORT, self.release(names=("a.apk", "b.apk"))))
        # The release it has, or an older one, isn't newer.
        self.assertIsNone(bp.newer_asset(self.PORT, self.release(tag="v0.0.6")))
        self.assertIsNone(bp.newer_asset(self.PORT, self.release(published="2026-12-01")))

    def test_signers_as_each_apksigner_prints_them(self):
        new = "Signer #1 certificate DN: CN=x\nSigner #1 certificate SHA-256 digest: " + "a" * 64 + "\n"
        old = "V2 Signer: certificate DN: CN=x\nV2 Signer: certificate SHA-256 digest: " + "a" * 64 + "\nV3 Signer: certificate SHA-256 digest: " + "a" * 64
        self.assertEqual(bp.signers_of(new), {"a" * 64})
        self.assertEqual(bp.signers_of(old), {"a" * 64})
        self.assertEqual(len(bp.signers_of(new + "Signer #2 certificate SHA-256 digest: " + "b" * 64)), 2)

    def test_a_newer_release_is_taken_only_when_it_checks_out(self):
        good = {"signer": "b" * 64, "sha256": "c" * 64, "minSdk": 29, "abi": ["arm64-v8a"], "package": "io.github.gminustwo.albw"}
        port = bp.update_releases([dict(self.PORT)], {"gminustwo/albs": self.release()}, lambda url, size: good)[0]
        self.assertEqual((port["version"], port["sha256"], port["minSdk"], port["updated"]), ("v0.0.7", "c" * 64, 29, "2026-12-17"))
        self.assertTrue(port["apk"].endswith("0.0.7-android-arm64.apk"))
        # Another certificate, or an APK that couldn't be checked: the release before stays.
        other = bp.update_releases([dict(self.PORT)], {"gminustwo/albs": self.release()}, lambda url, size: {**good, "signer": "d" * 64})[0]
        self.assertEqual(other["version"], "v0.0.6")
        failed = bp.update_releases([dict(self.PORT)], {"gminustwo/albs": self.release()}, lambda url, size: None)[0]
        self.assertEqual(failed["sha256"], "a" * 64)
        # Another app released from the same repository (one developer's several ports), even signed alike: kept.
        another = bp.update_releases([dict(self.PORT)], {"gminustwo/albs": self.release()}, lambda url, size: {**good, "package": "io.x.other"})[0]
        self.assertEqual(another["version"], "v0.0.6")
        # Past the build's limit, a port waits.
        waited = bp.update_releases([dict(self.PORT)], {"gminustwo/albs": self.release()}, lambda url, size: good, limit=0)[0]
        self.assertEqual(waited["version"], "v0.0.6")
