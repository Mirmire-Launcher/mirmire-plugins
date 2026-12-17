# Ports catalog

Mirmire's list of **ports**: games rebuilt as Android apps of their own (recompilations, decompilations, source
ports). Mirmire uses it to put an installed port in the Ports console and, for a game from a console it has, to
offer the port as a way to play that game.

`tools/build_ports.py` builds it into `dist/ports.json` from two catalogs, [DroidRecomp's](https://github.com/MooPuu/droid-recomp)
(MIT) and [Recompa's](https://recompa.app/) ([kalasyan/recompa](https://github.com/kalasyan/recompa), GPL-3.0), and
each port's own repository. Recompa lists many more ports, each with its package, its latest release, the APK's
SHA-256 and the app's signing certificate, which Mirmire checks before installing a port. A port both list takes its
release from Recompa and its ROM hashes, box art and details from DroidRecomp. The publish workflow runs it on every push and once a week, and Mirmire
downloads it from the `dist` branch. Nothing here is hosted: no APKs and no game files, only where to find them.

## Overrides

`overrides/<package>.json` changes what the build found for one port, field by field. The file name is the app's
package name. Use one to:

- fix the ROM a port was matched to, or add a release it also takes (many take US and Japanese ROMs);
- give hashes where the build found none;
- set how the port takes its files, or where it keeps saves;
- add a port neither catalog lists (then `title` is needed, and `system` if the game is from a console).

```json
{
  "roms": [
    { "md5": "b29599651a13f681c9923d69354bf4a3", "name": "Banjo-Kazooie (USA)" }
  ],
  "files": { "mode": "picker" }
}
```

| Field | What it is |
|---|---|
| `title` | The game's name. |
| `system` | The Mirmire console the game came from (`n64`, `snes`, `gba`, `xbox360`…). |
| `repo` | `owner/name` on GitHub. |
| `apk` | An https address of the APK itself. |
| `cover` | An https address of the game's box art (DroidRecomp's, else IGDB's or SteamGridDB's through Recompa). |
| `version` | The release tag the APK comes from. |
| `needs` | The game files the port needs, as players read it. |
| `roms` | The releases the port takes: `md5` as Mirmire hashes ROMs (No-Intro's; N64 in .z64 byte order) and the release's No-Intro `name`. `[]` turns the automatic hashes off. |
| `regions` | The releases the port takes, as No-Intro names regions (`["USA", "Europe"]`). Mirmire offers a port that takes the player's copy before one that doesn't, and says so when it doesn't. |
| `files` | How the port gets its files: `{"mode": "picker"}` (it asks on first run), `{"mode": "folder", "path": "..."}` (it reads a fixed folder), `{"mode": "pc", "steps": ["...", "..."]}` (it's set up from a computer first: Mirmire shows the steps before it's played the first time; `build` lets Mirmire Dock do it, below) or `{"mode": "none"}`. |
| `saves` | The folder the port keeps saves in. |
| `fps`, `controller`, `minSdk`, `abi` | Frame-rate target, whether it plays with a controller, lowest Android API level, CPU types. |
| `updated` | When the port last changed, as `YYYY-MM-DD`. |
| `sha256`, `signer` | The APK's SHA-256 and its signing certificate's, in lowercase hex: Mirmire refuses a download that doesn't match. |
| `packs` | How the port takes texture packs, for Mirmire to download them for it (below). |

## Built on a computer

Some ports can't make what they need on the device: A Link Between Screens recompiles the game's code from the
player's dump on a computer. For such a port (`files.mode` `pc`), `files.build` tells Mirmire Dock how to do the
computer's part: it downloads what the recipe lists for the computer it runs on, checks each download's SHA-256, runs
the steps with the player's own copy of the game, and sends what they make, with the game file, to a paired device's
`Download/Mirmire/Ports/<package>/` (or, with `to` `data`, the port's own folder). Mirmire then tells the player what to choose in the port. Nothing here or in Dock
holds a game file.

```json
"files": {
  "mode": "pc",
  "steps": ["What the player does by hand, for a computer Dock can't build on."],
  "build": {
    "version": "v0.0.7",
    "platforms": {
      "macos-arm64": [
        { "id": "port", "url": "https://github.com/…/alinkbetweenscreens-0.0.7-macos-arm64.zip", "sha256": "…", "unpack": "zip",
          "path": "alinkbetweenscreens.app/Contents/Resources/recomp" },
        { "id": "python", "url": "https://github.com/astral-sh/python-build-standalone/…", "sha256": "…", "unpack": "tar", "strip": 1, "path": "bin/python3" }
      ]
    },
    "steps": [
      { "label": "Unpacking the build tools", "once": true, "run": ["{python}", "-I", "-B", "{port}/tools/albw/recomp/build_module.py", "--setup-kit", "{cache}/kit", "…"] },
      { "label": "Building the game's native code", "run": ["{python}", "-I", "-B", "{port}/…/build_module.py", "--dump", "{game}", "--user", "{work}", "…"] }
    ],
    "output": "{work}/albw/recomp-android",
    "then": ["On its GAME tab, press Browse... and choose {game}.", "Press Import the native code... and choose the {output} folder."]
  }
}
```

| Field | What it is |
|---|---|
| `version` | The port release the recipe is for. When the build finds a later release of the port, it leaves the recipe out: what it makes may not suit that release. Update the recipe with the release. |
| `platforms` | For each computer Dock builds on (`macos-arm64`, `macos-x64`, `windows-x64`, `windows-arm64`, `linux-x64`, `linux-arm64`), its downloads: an `id`, an https `url`, its `sha256` (required: a download that doesn't match is refused) and `size`. `unpack` is `zip`, `tar` (any tar, less `strip` leading folders) or `appimage` (a Linux AppImage's own files); without it the file is used as it is. `path` is what a step means by the download inside what's unpacked. |
| `steps` | The commands, in order: `run` is the program and its arguments, the program always one of the downloads. A step that's `once` sets up tools in `{cache}` and isn't run again for this release. `label` says what it does. |
| `output` | The folder the steps make, inside `{work}`. It's sent to the device. |
| `game` | Whether the game file is sent too (default yes). |
| `to` | Where on the device: `downloads` (default), `Download/Mirmire/Ports/<package>/`, where the port's own file picker reaches; or `data`, the port's own `Android/data/<package>/files/`, for a port that only reads its own folder (Metroid: Samus Returns). Android keeps other apps out of that folder, so Mirmire puts them there only with its shell access (Settings › Device: Wireless debugging or Shizuku), and the port must be installed and opened once (in a folder the shell made, the port can't read what the shell puts there); otherwise it refuses before anything is sent. |
| `into` | With `to` `data`: the folders, inside `files/`, where the `game` goes and where the files of the `output` folder go (`{"game": "user", "output": "user/msr/recomp-android"}`); each is the files folder itself when left out. Files of the same names there are replaced, and nothing else is touched (the port keeps its settings and saves there). |
| `minutes` | About how long a build takes. |
| `then` | What the player does in the port afterwards. `{game}` and `{output}` are the names Dock gave them. |

In a step, `{<id>}` is a download (its folder, or the file itself), `{game}` the player's copy of the game (a 3DS game
must be a decrypted cartridge dump; Dock checks it, and its region against `regions`, first), `{work}` an empty folder
for this build, `{cache}` a folder kept between builds of this release, `{jobs}` the computer's processor count and
`{version}` the release without its "v". `--check` refuses a recipe with a download that isn't pinned or isn't https,
a program that isn't one of the downloads, or a placeholder some platform can't fill.

## Texture packs

`packs` says how a port takes texture packs. Mirmire then offers them on the game's page (under **More**), downloads
the one the player picks and puts the pack files where the port takes them. Set it only for a port whose support
you've checked: a pack shared for the PC release works only when the port uses the same renderer.

```json
{
  "packs": {
    "how": "import",
    "formats": ["rtz"],
    "thunderstore": "banjo-recompiled",
    "note": "Import it in Banjo-Kazooie's mod menu, where the port imports texture packs."
  }
}
```

| Field | What it is |
|---|---|
| `how` | `import`: the port imports packs itself, so Mirmire leaves them in `Download/Mirmire/Packs/<game>`. `folder`: the port reads packs from `path`, a folder in shared storage (Mirmire needs All files access for it). |
| `formats` | The pack files the port reads (default `["rtz"]`, RT64's). Mirmire takes them out of a download that's a ZIP. |
| `thunderstore` | A Thunderstore community (`banjo-recompiled`): the build lists its texture packs, best rated first, and links it as where to find more. A package counts as a texture pack by its name or description; `match` (a regular expression) changes that. |
| `list` | Packs listed by hand, before the ones found: each a `name` and an https `url` to download, and optionally `by`, `version`, `size` (bytes), `page` and `about`. |
| `note` | What the player does in the port once the pack is there. |

A field set to `null` removes what the build found. `python3 tools/build_ports.py --check` checks the overrides,
and pull requests run it.

## ROM hashes

The build finds each port's ROM by itself where it can: first from hashes the port lists in its README, then from
the release DroidRecomp names, then from the game's name. It runs these against the No-Intro lists Mirmire itself
checks ROMs against, and keeps a match only when exactly one release is left. The build log lists every match, with
where it came from (`readme`, `nointro` or `override`). Disc consoles get no hashes, since players' disc images
(ISO, CHD, RVZ) hash differently anyway. Mirmire still matches those games by name.
