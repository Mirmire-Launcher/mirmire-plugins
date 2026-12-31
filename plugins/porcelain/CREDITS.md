# Credits

Porcelain is a Big Picture for [Mirmire](https://github.com/Mirmire-Launcher/mirmire). What it's built from, and whose work that is:

The `tools/porcelain/` scripts named below are in the plugin catalog, [mirmire-plugins](https://github.com/Mirmire-Launcher/mirmire-plugins/tree/main/tools/porcelain), beside its own build script.

## Console models (`models/`) and their pictures (`consoles/`)

The 3D consoles are the models of [Mirmire Cartouche](https://github.com/Mirmire-Launcher/mirmire-cartouche), which is built on
[Cartouche](https://github.com/Hakimba/cartouche) by Hakimba and its contributors. Eighteen of them (`dreamcast`, `ds_lite`,
`gb`, `gba`, `gbc`, `gc`, `mastersystem`, `megadrive`, `n64`, `nes`, `ps2_fat`, `psp`, `psx`, `snes`, `switch`, `wii`, `xbox`,
`xbox360`) are exported from it by `tools/porcelain/consoles.py` with their lids, trays, flaps and switches as parts of their own, and
play the launch steps Mirmire Cartouche wrote for them. The other nine (`3ds_xl`, `atari2600`, `atarilynx`, `ngpc`, `ps3`,
`psvita`, `saturn`, `steam_deck`, `wiiu`) are its model files **changed by Porcelain** (`tools/porcelain/others.mjs`): the pieces that
move (a lid, a button, a lever, a screen) are cut out as parts of their own, each model is put in Cartouche's place and size
(the 3DS also set upright), the cables, joysticks and cartridges that came with the Atari 2600 (one of those cartridges is the game's medium, `media/atari2600_cart.glb`, with a blank sheet for the cover in place of its label) and the second cartridge
of the Neo Geo Pocket are left out, and a few plain shapes are added (the Saturn's disc well, spindle and power light, the
dark mouth of a card slot, the sheets that light over the Vita's and the Lynx's screens). `media/ngpc_cart.glb` is the cartridge of the Neo
Geo Pocket's own model, by the same author, turned round, with a blank sheet over its face for the game's cover in place of its own sticker. Their loading steps are Porcelain's own. All
keep every triangle, with WebP textures at 1024 pixels and meshopt
geometry where it applies. The pictures in `consoles/` are photographs of these models, taken by `tools/porcelain/render.html`. Each of these is
licensed under [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/):

- `3ds_xl.glb`: This work is based on "Nintendo 3DS XL" (https://sketchfab.com/3d-models/nintendo-3ds-xl-6cf20040dc0e44559c3e69723945afcc) by Joshua P. (https://sketchfab.com/Pansdaz) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `atari2600.glb`: This work is based on "Atari 2600" (https://sketchfab.com/3d-models/atari-2600-2024d933f6214117a399ad4287ede64d) by dark_igorek (https://sketchfab.com/dark_igorek) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `atarilynx.glb`: This work is based on "Atari Lynx Mk1" (https://sketchfab.com/3d-models/atari-lynx-mk1-19163d8c9a464eda85977f245b3e6525) by Prix Studios (https://sketchfab.com/theprixstudios) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `dreamcast.glb`: This work is based on "Sega Dreamcast" (https://sketchfab.com/3d-models/sega-dreamcast-f82d99e4739e42f4abfc37cb97918cfc) by Zerescas (https://sketchfab.com/zerescas) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `ds_lite.glb`: This work is based on "Nintendo DS Lite" (https://sketchfab.com/3d-models/nintendo-ds-lite-ca529eb7208746e89b7a28fd2246659d) by Cianon (https://sketchfab.com/Cianon) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `gbc.glb`: This work is based on "Game Boy Color" (https://sketchfab.com/3d-models/game-boy-color-03c6fe28d45244d2acd55486e3cfee19) by Wikiti (https://sketchfab.com/wikiti) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `mastersystem.glb`: This work is based on "Sega Master System" (https://sketchfab.com/3d-models/sega-master-system-0ec998c9b9de4e7f956cab56bbca3c0f) by dark_igorek (https://sketchfab.com/dark_igorek) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `megadrive.glb`: This work is based on "Sega_Genesis" (https://sketchfab.com/3d-models/sega-genesis-d1487aa8b216490ba7c414b95531479e) by kaveshkoli3 (https://sketchfab.com/kaveshkoli3) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `nes.glb`: This work is based on "NES Console and Controller" (https://sketchfab.com/3d-models/nes-console-and-controller-ffd427134d5e44b4850628030aa66236) by Daz (https://sketchfab.com/Darren.Hogan) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `ngpc.glb`: This work is based on "Neo Geo Pocket 3 (3December2020 Day 6)" (https://sketchfab.com/3d-models/neo-geo-pocket-3-3december2020-day-6-38e1b07ea13f4e5e81901da87221aa6a) by bicho.salem (https://sketchfab.com/bicho.salem) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `ps2_fat.glb`: This work is based on "Sony PlayStation 2" (https://sketchfab.com/3d-models/sony-playstation-2-b53f858aa1584229a7f906239fc158a2) by Dolgov (https://sketchfab.com/Dolgov12) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `ps3.glb`: This work is based on "Sony Playstation 3" (https://sketchfab.com/3d-models/sony-playstation-3-11306cddea7440a6929f3f2c00c38072) by Vasily (https://sketchfab.com/3D-Models-Geek) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `psp.glb`: This work is based on "Sony PSP" (https://sketchfab.com/3d-models/sony-psp-dca89d10ec304d0cab76837750df7761) by Ilya Ostrovsky (https://sketchfab.com/strov) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `psvita.glb`: This work is based on "PS Vita" (https://sketchfab.com/3d-models/ps-vita-d0241d08cee04a169148c275cecc1a5b) by mxiv (https://sketchfab.com/mxiv) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `saturn.glb`: This work is based on "Sega Saturn" (https://sketchfab.com/3d-models/sega-saturn-12050d94b9264056968994a207e127fc) by evansharp (https://sketchfab.com/evansharp) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `snes.glb`: This work is based on "Super Retro Game Console" (https://sketchfab.com/3d-models/super-retro-game-console-d672d0ac1d6a4d238314d6675f8f92b2) by ELIZION (https://sketchfab.com/ELIZION) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `steam_deck.glb`: This work is based on "Steam Deck console" (https://sketchfab.com/3d-models/steam-deck-console-46e0c05675a7442dbe73f261436e6819) by wallmasterr (https://sketchfab.com/wallmasterr) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `switch.glb`: This work is based on "Nintendo Switch" (https://sketchfab.com/3d-models/nintendo-switch-c73fadccfdc547f9958fd8a1cdbe4811) by HarrisonHag1 (https://sketchfab.com/HarrisonHag1) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)
- `wiiu.glb`: This work is based on "Nintendo Wii U" (https://sketchfab.com/3d-models/nintendo-wii-u-2b1d5f3a3c1e4ee59cd40d50ba1e2922) by joshuagoldenburgh (https://sketchfab.com/joshuagoldenburgh) licensed under CC-BY-4.0 (http://creativecommons.org/licenses/by/4.0/)

`gb`, `gba`, `gc`, `n64`, `psx`, `wii`, `xbox`, `xbox360` are consoles modelled by Cartouche and Mirmire Cartouche themselves. Cartouche and
Mirmire Cartouche are free software under the
[GNU GPL v3 or later](https://github.com/Mirmire-Launcher/mirmire-cartouche/blob/main/LICENSE), and these models and their
pictures are shared under the same license.

## Cartridges, discs and cards (`models/media/`), and how a game is loaded (`models/parts.json`)

The seventeen models of a game's medium are Mirmire Cartouche's own, exported by `tools/porcelain/consoles.py`. So is
`models/parts.json`: where each console's parts move to, where its game sits, and the steps of its launch, which are
Mirmire Cartouche's `launch.json` files, played here by `console3d.js`. All of it is shared under the GNU GPL v3 or later,
as Mirmire Cartouche is. The Nintendo 64 cartridge is not among them: its model is licensed by its author to Cartouche
alone, so Porcelain draws a plain cartridge of the same size instead.

## three.js (`lib/`)

[three.js](https://threejs.org) 0.170, with its glTF loader, meshopt decoder and room environment, draws the models. MIT license,
© 2010-2024 three.js authors; the text is in `lib/LICENSE-three.txt`.

## Sounds, music, wallpaper and icon

Made for Porcelain from arithmetic alone by `tools/porcelain/assets.mjs`: nothing is sampled or taken from a console's own menu.

## Icons

The small pictures (heart, star, clock, cloud, trophy and the dock's) are paths from Material Icons, Apache 2.0.

## Names and logos

Console names, and the logos on the models, are trademarks of their owners. Porcelain is not affiliated with any console
maker. Game artwork comes from your own library and is never part of this plugin.
