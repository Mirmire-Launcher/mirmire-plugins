# Mirmire plugins

The plugins [Mirmire](https://github.com/Mirmire-Launcher/mirmire) lists in **Settings › Plugins › Store**. Most add a widget to the Home page; a **Big Picture** plugin is a whole Big Picture of its own, picked in **Settings › Layout › Big Picture style**. Anyone can add a plugin here with a pull request.

<p align="center">
  <a href="#game-wall" title="Game Wall"><img src="plugins/game-wall/icon.png" width="64" height="64" alt="Game Wall"></a>
  <a href="#crossbar" title="Crossbar"><img src="plugins/crossbar/icon.png" width="64" height="64" alt="Crossbar"></a>
  <a href="#ledger" title="Ledger"><img src="plugins/ledger/icon.png" width="64" height="64" alt="Ledger"></a>
  <a href="#timeline" title="Timeline"><img src="plugins/timeline/icon.png" width="64" height="64" alt="Timeline"></a>
  <a href="#shelves" title="Shelves"><img src="plugins/shelves/icon.png" width="64" height="64" alt="Shelves"></a>
  <a href="#channel-3" title="Channel 3"><img src="plugins/channel-3/icon.png" width="64" height="64" alt="Channel 3"></a>
  <a href="#frost" title="Frost"><img src="plugins/frost/icon.png" width="64" height="64" alt="Frost"></a>
  <a href="#porcelain" title="Porcelain"><img src="plugins/porcelain/icon.png" width="64" height="64" alt="Porcelain"></a>
  <a href="#homestead" title="Homestead"><img src="https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/homestead-icon.webp" width="64" alt="Homestead"></a>
  <a href="#paper-tiger" title="Paper Tiger"><img src="https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/paper-tiger-icon.png" width="64" height="64" alt="Paper Tiger"></a>
  <a href="#seaglass" title="Seaglass"><img src="https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/seaglass-icon.png" width="64" height="64" alt="Seaglass"></a>
  <a href="#romm" title="RomM"><img src="plugins/romm/icon.png" width="64" height="64" alt="RomM"></a>
  <a href="#ad-blocker" title="Ad blocker"><img src="plugins/ad-blocker/icon.png" width="64" height="64" alt="Ad blocker"></a>
  <a href="#home-assistant" title="Home Assistant"><img src="plugins/home-assistant/icon.png" width="64" height="64" alt="Home Assistant"></a>
  <a href="#jellyfin" title="Jellyfin"><img src="plugins/jellyfin/icon.png" width="64" height="64" alt="Jellyfin"></a>
  <a href="#plex" title="Plex"><img src="plugins/plex/icon.png" width="64" height="64" alt="Plex"></a>
  <a href="#nas" title="NAS"><img src="plugins/nas/icon.png" width="64" height="64" alt="NAS"></a>
  <a href="#tailscale" title="Tailscale"><img src="plugins/tailscale/icon.png" width="64" height="64" alt="Tailscale"></a>
  <a href="#openwrt" title="OpenWrt"><img src="plugins/openwrt/icon.png" width="64" height="64" alt="OpenWrt"></a>
  <a href="#uptime-kuma" title="Uptime Kuma"><img src="plugins/uptime-kuma/icon.png" width="64" height="64" alt="Uptime Kuma"></a>
  <a href="#proxmox" title="Proxmox"><img src="plugins/proxmox/icon.png" width="64" height="64" alt="Proxmox"></a>
  <a href="#sonarr--radarr" title="Sonarr &amp; Radarr"><img src="plugins/arr/icon.png" width="64" height="64" alt="Sonarr &amp; Radarr"></a>
  <a href="#play-calendar" title="Play Calendar"><img src="plugins/play-calendar/icon.png" width="64" height="64" alt="Play Calendar"></a>
  <a href="#speedrun-clock" title="Speedrun clock"><img src="plugins/speedrun-clock/icon.png" width="64" height="64" alt="Speedrun clock"></a>
  <a href="#steam" title="Steam"><img src="plugins/steam/icon.png" width="64" height="64" alt="Steam"></a>
  <a href="#emuhub-catalog" title="EmuHub catalog"><img src="plugins/emuhub/icon.png" width="64" height="64" alt="EmuHub catalog"></a>
  <a href="#native-ports" title="Native ports"><img src="plugins/ports/icon.png" width="64" height="64" alt="Native ports"></a>
  <a href="#vitals" title="Vitals"><img src="plugins/vitals/icon.png" width="64" height="64" alt="Vitals"></a>
  <a href="#sky-clock" title="Sky Clock"><img src="plugins/sky-clock/icon.png" width="64" height="64" alt="Sky Clock"></a>
  <a href="#newsstand" title="Newsstand"><img src="plugins/newsstand/icon.png" width="64" height="64" alt="Newsstand"></a>
</p>

| | |
|---|---|
| ![Crossbar, a Big Picture in the style of 2000s console menus](screenshots/crossbar-all-games.jpg) | ![Shelves, a Big Picture of games in their boxes on wooden shelves](screenshots/shelves-shelf.jpg) |
| ![The Home Assistant widget: lights, sensors and climate](screenshots/home-assistant-large.jpg) | ![The Proxmox widget: CPU, memory, storage and guests](screenshots/proxmox-large.jpg) |

26 plugins in 7 categories, and three of Mirmire's special ones, [Homestead](#homestead), [Paper Tiger](#paper-tiger) and [Seaglass](#seaglass): [Big Picture](#big-picture) (7, and those three), [Home server](#home-server) (11), [Play stats](#play-stats) (3), [Emulators](#emulators) (2), [Device](#device) (1), [Clock and weather](#clock-and-weather) (1), [News](#news) (1). Every widget here also comes in **Tall** and **Full**, the two sizes that fill a page of widgets from top to bottom.

Widgets that use only `internet`, `system` or `homeassistant` (every Home server plugin except RomM, plus Vitals, Steam and Sky Clock) also run in **[Mirmire Dashboard](https://github.com/Mirmire-Launcher/mirmire-dashboard)**, the Home page as an app of its own, without the games.

**Install one** in Mirmire: **Settings › Plugins › Store**, then **Install**. [More on installing](#install-a-plugin) · [Add your own](#add-your-plugin) · [Browse them on the website](https://mirmire-launcher.github.io/mirmire/catalog.html)

## Big Picture

A whole Big Picture of your own, picked in **Settings › Layout › Big Picture style**: a different idea of what a library can look like, driven by the controller.

| Plugin | What it does | Can |
|:-:|---|---|
| <img src="plugins/game-wall/icon.png" width="36" height="36" alt=""><br>**[Game Wall](#game-wall)** | One wall of covers: every game, your favorites, what you played last, or one console at a time. | Read your library |
| <img src="plugins/crossbar/icon.png" width="36" height="36" alt=""><br>**[Crossbar](#crossbar)** | In the style of 2000s console menus: consoles along a bar, games down a column, over a slow moving wave, with its own sounds and music, the time and the weather. | Read your library · use the internet |
| <img src="plugins/ledger/icon.png" width="36" height="36" alt=""><br>**[Ledger](#ledger)** | Made of text: consoles and games as large plain rows with dotted leaders to a count or your play time, and one cover with the facts for the game you're on. | Read your library |
| <img src="plugins/timeline/icon.png" width="36" height="36" alt=""><br>**[Timeline](#timeline)** | Your library along a line in the order the games came out, year by year, with a map of the whole span. | Read your library |
| <img src="plugins/shelves/icon.png" width="36" height="36" alt=""><br>**[Shelves](#shelves)** | A room of shelves, one for each console, with the console at its end and your games standing on it in their boxes. Take a box down and open it: disc or cartridge on one side, details, pictures and video on the other, and its manual to read when it has one. | Read your library |
| <img src="plugins/channel-3/icon.png" width="36" height="36" alt=""><br>**[Channel 3](#channel-3)** | An old television: a pixel menu on a tube with scanlines, each console on its own channel, snow between channels and its own chip sounds. RetroArch games can start with the CRT effect too. | Read your library |
| <img src="plugins/frost/icon.png" width="36" height="36" alt=""><br>**[Frost](#frost)** | Frosted glass over the selected game's artwork and logo: your games in a row of rounded tiles, with the shelf, the time and a dock of shortcuts on panes of glass tinted by the art. | Read your library |
| <img src="plugins/porcelain/icon.png" width="36" height="36" alt=""><br>**[Porcelain](#porcelain)** | A console's home menu: pages of glossy square tiles with a breathing sky-blue cursor, your consoles as real 3D models, and every game loaded into its console before it starts. A handheld's second screen shows the selected console or game. | Read your library, your player name and the battery level |
| <img src="https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/homestead-icon.webp" width="36" alt=""><br>**[Homestead](#homestead)** | A living pixel-art farm: consoles and games are garden plots, a farmer walks to the one you choose, and the season, light, weather and music follow yours. One of [Mirmire's special plugins](https://github.com/Mirmire-Launcher/mirmire-specials), not open source. | Read your library · see how busy the device is · see your player and Home weather · use the internet |
| <img src="https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/paper-tiger-icon.png" width="36" alt=""><br>**[Paper Tiger](#paper-tiger)** | A side-scrolling fighter: every console is a shop on a neon street, its games are posters on the wall, and a game starts with a strike that brings the wall down. One of [Mirmire's special plugins](https://github.com/Mirmire-Launcher/mirmire-specials), not open source. | Read your library · see how busy the device is · see your player and Home weather |
| <img src="https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/seaglass-icon.png" width="36" alt=""><br>**[Seaglass](#seaglass)** | A village by the sea in 3D: every console is a beach house on a boardwalk, your games stand on the shelves inside, and daylight, dusk and night follow your clock. One of [Mirmire's special plugins](https://github.com/Mirmire-Launcher/mirmire-specials), not open source. | Read your library · see your player and Home weather |

<a id="game-wall"></a>

### <img src="plugins/game-wall/icon.png" width="32" height="32" alt=""> Game Wall

`Big Picture` · Can: Read your library · [Files](plugins/game-wall)

A Big Picture made of one thing: a wall of your covers. **L1** and **R1** step through the lists along the top (all games, recent, favorites, then each console), the D-pad moves, **L2** and **R2** jump four rows, **A** plays, **Y** opens the game's page, **X** marks a favorite and **Select** searches. **B** goes back to the top, then to All games. By touch, tap a cover to select it and again to play, and **☰ Menu** for Mirmire's menu. A heart on a cover marks a favorite, and a cloud one that isn't on the device yet (those are dimmed too); the line under the title shows the console, your play time and the rating the same way, as small pictures. It reads only your library, asks Mirmire for the covers (so it needs no internet permission), and nothing leaves your device.

| **All games** | **One console** |
|---|---|
| ![Game Wall on the Recent tab: a wall of covers with Chrono Trigger selected](screenshots/game-wall-all-games.jpg) | ![Game Wall further down the wall, on Shadow of the Colossus](screenshots/game-wall-console.jpg) |

It's also the example to start from when you make a Big Picture of your own: one file, [plugins/game-wall/index.html](plugins/game-wall/index.html), with comments.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="crossbar"></a>

### <img src="plugins/crossbar/icon.png" width="32" height="32" alt=""> Crossbar

`Big Picture` · Can: Read your library · use the internet · [Files](plugins/crossbar)

A Big Picture in the style of the console menus of the 2000s. Your categories run along a bar: Mirmire's own places (Search, Settings, Quick settings, Exit Big Picture), Recent, Favorites, All games, then each console with the icon from your theme. The selected one's games run down a column that crosses the bar, the one you're on just under it. Behind it all a wave drifts slowly, in your theme's main color. **Left** and **Right** move along the bar (**L2** and **R2** five at a time), **Up** and **Down** move through the games (**L1** and **R1** ten at a time), **A** plays, **Y** opens the game's page, **X** marks a favorite, and **B** goes back to the top of the column.

| **All games** | **One console** |
|---|---|
| ![Crossbar on the PlayStation 2 column: the bar of categories, a column of games, the weather and the clock](screenshots/crossbar-all-games.jpg) | ![Crossbar on Final Fantasy X, with its rating, year, genre, players and achievements](screenshots/crossbar-console.jpg) |

- **The selected game** shows what Mirmire knows about it as small pictures: a cloud with a tick when it's on the device (an arrow when it's still to download), the time you've played, its rating, year, genre, players and achievements. A name or line too long for the screen slides along once you've stayed on the game for five seconds.
- **Weather** sits in the top left corner once you choose a city: **Mirmire › Weather** on the bar, or tap the corner. It's from [Open-Meteo](https://open-meteo.com/), and only that city is sent to it. The clock is in the top right.
- **Sounds and music** are its own: soft menu sounds and a slow piece of music, both made for it (`tools/crossbar_sounds.py` builds them from sine waves). **Menu sounds** and **Background music** in Quick settings turn them on and off.

It reads your library to list and start your games, and nothing about it leaves your device.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="ledger"></a>

### <img src="plugins/ledger/icon.png" width="32" height="32" alt=""> Ledger

`Big Picture` · Can: Read your library · [Files](plugins/ledger)

A Big Picture with almost no pictures. Every list is large plain rows: a name, a dotted leader, and what it adds up to on the right, like a table of contents. The first list has **Continue**, **Recent**, **Favorites**, **All games**, your consoles and **Tools** (Search, Settings, Quick settings, Exit Big Picture). The path along the top says where you are. On a game, a pane beside the list shows its cover and what Mirmire knows about it: console, year, genre, players, rating, time played, trophies and whether it's on the device. A heart leads a favorite, a clock the time you've played, and a cloud marks a game that's still to download (those are dimmed too). **Up** and **Down** move, **L1** and **R1** (or **Left** and **Right**) a page at a time, **L2** and **R2** four pages, **A** opens or plays, **B** goes back a list, **X** marks a favorite and **Y** opens the game's page. Only the rows on screen are drawn, so it's as quick with thousands of games as with ten. It reads only your library, and nothing leaves your device.

| **The first list** | **A console's games** |
|---|---|
| ![Ledger's first list: Continue, Recent, Favorites, All games and consoles, each with a dotted leader to its count](screenshots/ledger-home.jpg) | ![Ledger on Game Gear, with the selected game's cover and facts beside the list](screenshots/ledger-console.jpg) |

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="timeline"></a>

### <img src="plugins/timeline/icon.png" width="32" height="32" alt=""> Timeline

`Big Picture` · Can: Read your library · [Files](plugins/timeline)

Your library as a walk through time. Every game stands on one line in the order it came out, a mark where each year begins, with that year very large and faint behind. Along the bottom is a map of the whole span, a bar for each year from your earliest game to your latest, taller where more of your games came out, so the gaps and the busy years show. **Left** and **Right** step a game at a time, **L1** and **R1** (or **Down** and **Up**) a year, **L2** and **R2** a decade, **A** plays, **Y** opens the game's page, **X** marks a favorite, and **B** goes back to your earliest game. By touch, tap a bar on the map to go to that year. Covers carry a heart for a favorite and a cloud for a game still to download, and the line under the title shows the console, genre, rating and play time as small pictures. Games with no release date come last, under **No date**. It reads only your library, and nothing leaves your device.

| **1992** | **1994** |
|---|---|
| ![Timeline on 1992: covers along the line, the year behind them, and the map of years along the bottom](screenshots/timeline-1992.jpg) | ![Timeline on 1997](screenshots/timeline-1997.jpg) |

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="shelves"></a>

### <img src="plugins/shelves/icon.png" width="32" height="32" alt=""> Shelves

`Big Picture` · Can: Read your library · [Files](plugins/shelves)

A room of shelves, drawn in 3D. Each console has a wooden shelf of its own, with the console standing at its left end and its games on it in their boxes: a real plastic case for disc games, a jewel case for CD consoles, cardboard for cartridges. Every box keeps the real shape of its kind of case. Each sleeve is printed from your library: the cover on the front (a cover wider than the box, like an American SNES or N64 one, is printed whole under a band with the console's logo), and on the spine and back the real scans when your library has them, or else the console's logo and the game's own. The game you're on faces you in the middle of the screen, and the others slide past as you move; its name and a few facts are under the shelf, so the boxes run the whole width of the screen. **Left** and **right** move along a shelf, **up** and **down** change shelves, **L1** and **R1** skip eight games, **L2** and **R2** go to the ends.

| **A shelf for each console** | **A box taken down and opened** |
|---|---|
| ![Shelves: the PC Engine on its shelf with its games standing in their boxes, Bonk's Revenge facing out in the middle, its console, year, genre and rating underneath](screenshots/shelves-shelf.jpg) | ![Bonk's Revenge's box opened: the rating, players, genre, year, publisher, developer, achievements and description on one side, its HuCard with Play, Favorite and Details on the other](screenshots/shelves-box.jpg) |

**A** (or a tap on any box) takes the box down and opens it. Inside the lid are the game's details: the console's logo, the rating in stars, players, genre and year, then publisher, developer, release date, play time, achievements and a description that scrolls by itself, with its video, screenshot and title screen below. In the other half is the disc or cartridge: a scan of the real one when your library has it, or one drawn for that console with the cover as its label. A game that has a manual has it lying in the corner of that half as a booklet: press it to read the manual in Mirmire's reader, and **B** there comes back to the open box. The D-pad moves between the pictures' names, the manual and the three buttons, and **A** presses the one it's on; **X** marks a favorite, **Y** opens the game's page (coming back from it, the box is open where you left it), **L1** and **R1** turn to the next game, **B** puts the box back on its shelf.

**Y** on the shelves (or the **Shelves** button) opens their menu: the order (the year each console came out, oldest or newest first, A to Z, or an order of your own, moving each shelf up and down) and the wood (maple, oak, makore or walnut; oak to begin with). **B** moves to the buttons along the bottom (Shelves, Search, Menu). The wall, the words and the buttons take your theme's colors.

The consoles are the 3D models of [Mirmire Cartouche](https://github.com/Mirmire-Launcher/mirmire-cartouche), and the room is drawn with three.js. Each console floats and turns slowly on a round base; one Cartouche has no model of is drawn in its colours with its name on the lid. The game's video needs Mirmire with plugin API 8; on an older Mirmire the box shows the pictures only. The manual needs plugin API 9, and is left out on an older Mirmire. Credits for every model are in [plugins/shelves/CREDITS.md](plugins/shelves/CREDITS.md).

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="channel-3"></a>
### <img src="plugins/channel-3/icon.png" width="32" height="32" alt=""> Channel 3

`Big Picture` · Can: Read your library · [Files](plugins/channel-3)

Big Picture as an old television. The menu is drawn at 240 lines in a five-by-seven dot typeface and shown large, under scanlines, the darkened corners of curved glass and a faint flicker, in your theme's colors. The set comes on with a line that opens into the picture, and goes dark as a game starts.

| **A channel for each console** | **Channel 00: setup** |
|---|---|
| ![Channel 3: a television with a pixel menu on its tube, the Mega Drive's games in a list with the selected game's cover and facts beside it, and the set's channel display, buttons and Mirmire badge to the right](screenshots/channel-3-games.jpg) | ![Channel 00, setup: CRT effect in games, scanlines, curved glass and moving background, with what the selected one does written beside the list](screenshots/channel-3-setup.jpg) |

Every list is a channel: **01** all games, **02** favorites, **03** played lately, then one for each console. **Left** and **right** (or **L1** and **R1**) change channel through a burst of snow, with the number in the corner as a set writes it. **Up** and **down** move through the list, **L2** and **R2** a page at a time; **A** plays, **X** marks a favorite, **Y** opens the game's page, **Select** searches, and **B** goes to the top of the list and then back to all games. By touch: tap a game to choose it and again to play, drag the list, tap the top of the picture to change channel, or use the buttons on the set.

**Channel 00** is setup. **CRT effect in games** (on to begin with) starts games that run in RetroArch with CRT scanlines while Channel 3 is your Big Picture, so the game looks like the menu; it takes the place of the game's own screen effect and of upscaling for that launch, and your RetroArch settings stay as they are. Handheld consoles keep their own look, and emulators other than RetroArch aren't changed. The other switches are the menu's own: how strong its scanlines are, curved glass or a flat screen, and whether the background drifts.

The sounds are its own, made of square waves and noise as a console's sound chip made them ([tools/channel3_assets.py](tools/channel3_assets.py) writes them and the icon); the music stays your theme's. The CRT effect in games needs Mirmire with plugin API 10; on an older Mirmire that line says so and everything else works.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="frost"></a>
### <img src="plugins/frost/icon.png" width="32" height="32" alt=""> Frost

`Big Picture` · Can: Read your library · [Files](plugins/frost)

Big Picture made of frosted glass. The selected game's artwork fills the screen (its fan art, or a screenshot shown with its pixels square), with the game's logo large on the left, or its name when it has none. Under it a pane says what's worth knowing: whether it's ready to play or still to download, when you last played it, the time played, its rating, its console, publisher and year. Your games are in a row of rounded tiles that slide through a lens of thick glass glowing in your theme's color; the game in it is lifted, and a gleam crosses it as you reach it. The shelf you're on, the time and battery, a dock of shortcuts and the button hints float over the picture on panes of liquid glass: the art shows through them softened, bent at their rounded edges as thick glass bends what's behind it, with light catching the rim. In the dock a drop of glass slides from button to button, stretching as it goes.

![Frost: games in rounded tiles on panes of clear glass over the selected game's artwork](screenshots/frost.jpg)

The shelves are **Continue playing** (the games you played last, newest first), **Favorites**, **All games**, then one for each console. **Left** and **right** move along the row, **L2** and **R2** ten games at a time, and **L1** and **R1** change shelf; **up** goes to the shelf, where **A** lists them all. **Down** goes to the dock: Search, the game's details, Favorite, Shelves, Quick settings, Settings and Exit. **A** plays (a game not on the device yet opens its page to download it), **X** marks a favorite, **Y** opens the game's page, **Select** searches, and **B** goes back to the start of the row. By touch: tap a game to choose it and again to play, hold it for its page, drag or flick the row, and tap the shelf or the dock.

The glass costs next to nothing to draw: rather than filtering the screen behind each pane every frame (with a CSS `backdrop-filter`), Frost draws each pane's glass once, into a canvas of its own, when you choose a game, softened and bent at the edge by the same rounded-box lens a shader would use. So it keeps a steady frame rate on a handheld.

Frost's options (the cube in the dock, or the plugin's settings) choose between that **Light** glass and **Live** glass, where the browser blurs and bends what's behind each pane on every frame (`backdrop-filter` with an SVG displacement map, as the CodePen demos do). **Automatic**, the default, tries Live the first time it opens on a device, watches the frame rate while you browse, and keeps Live only if the device stays smooth.

Mirmire's own popups over Frost, such as Quick settings and search, are glass too (`"dialogs": "glass"` in its `plugin.json`): see-through, with the screen behind them softly blurred, on a Mirmire new enough to offer it. Until the library has arrived it shows panes of glass drifting over your theme's color, so the screen doesn't appear and then redraw itself. The [Frost theme](https://github.com/Mirmire-Launcher/mirmire-themes#frost) is made to go with it, and offers it when you choose the theme. [tools/frost_icon.py](tools/frost_icon.py) draws the icon.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="porcelain"></a>
### <img src="plugins/porcelain/icon.png" width="32" height="32" alt=""> Porcelain

`Big Picture` · Can: Read your library, your player name and the battery level · [Files](plugins/porcelain) · [Credits](plugins/porcelain/CREDITS.md)

A console's home menu as a Big Picture. Home is pages of square tiles, three rows of as many as the screen fits across, with a folder for each console; a console Porcelain has a model of (27 of them) is shown as the real thing, and turns while it is selected. A folder opens as a window with the console on a stand beside its games. A dock of round buttons along the bottom goes to Favorites, Recent, Consoles, All games, Search and Settings.

![Porcelain: a page of console folders as glossy white tiles, the NES selected in a sky-blue cursor, over a dock of round buttons](screenshots/porcelain.jpg)

A game is loaded into its console before it starts, the way that console really takes it: the PlayStation's lid lifts and the disc settles on its spindle, the PlayStation 2 and the Xbox push out a tray, the NES opens its door and the cartridge goes in and down, a Game Boy turns its back to take its cartridge, the 3DS folds shut, takes its card and opens again with both screens lit; then the power switch moves and the light comes on. The game is a cartridge, disc or card of its own, wearing its cover. A game that has to download first waits beside the console with its progress. A console without a model keeps a cover-art start screen.

**A** opens a folder or starts a game, **B** closes or goes back, **X** marks a favorite, **Y** opens the game's card (details, Start, Favorite, Manual), **L1** and **R1** turn the page, **L2** and **R2** jump by first letter in a folder, **Select** searches and **Start** opens Mirmire's menu. On a handheld with a second screen, that screen shows the selected console or game with Start under your thumb, and the game's cartridge, disc or card while it loads.

It follows your theme's light or dark colors: white porcelain with a sky-blue cursor under a light theme, slate with your theme's highlight under a dark one. The [Porcelain theme](https://github.com/Mirmire-Launcher/mirmire-themes#porcelain) is made to go with it, and offers it when you choose the theme.

The 3D consoles are the models of [Mirmire Cartouche](https://github.com/Mirmire-Launcher/mirmire-cartouche), built on [Cartouche](https://github.com/Hakimba/cartouche) by Hakimba and its contributors; each model's author and license is in the [credits](plugins/porcelain/CREDITS.md). The scripts that prepare the models are in [`tools/porcelain`](tools/porcelain). The layout and sounds are Porcelain's own; the music is an original tune.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="homestead"></a>

### <img src="https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/homestead-icon.webp" width="32" alt=""> Homestead

`Big Picture` · Can: Read your library, see how busy the device is, see your player and Home weather, use the internet · [Mirmire's special plugins](https://github.com/Mirmire-Launcher/mirmire-specials)

Your library on a farm of its own. Consoles are plots of soil with a carved controller in each; open one and its games are the plots. A farmer walks the path to the plot you're on, the trees turn with your seasons, lanterns light at dusk, and when it rains outside, it rains on the farm. **A** opens and plays, **B** goes back, **X** marks a favorite, **Y** opens the game's page, **L1** and **R1** turn the page, and **Select** opens the farm's own menu, where a character from OpenPets can take the farmer's place. The internet is used only for those characters. It has an 18-track score that follows the season, the hour and the holidays.

The Homestead theme goes with it. From Mirmire 1.6.25, installing one from its store asks whether to get the other too, before anything is downloaded.

It's about 36 MB and needs Mirmire 1.6.24 or later. Install it from **Settings › Plugins › Store** like any plugin here. It comes from [mirmire-specials](https://github.com/Mirmire-Launcher/mirmire-specials), which has its downloads; its source isn't public, so it can't be changed with a pull request.

| **Winter** | **Night** |
|---|---|
| ![Homestead in winter: snow on the cottage, the trees and the fences](https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/homestead-snow.jpg) | ![Homestead at night: lanterns and lit windows in the dark](https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/homestead-night.jpg) |

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="paper-tiger"></a>

### <img src="https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/paper-tiger-icon.png" width="32" alt=""> Paper Tiger

`Big Picture` · Can: Read your library, see how busy the device is, see your player and Home weather · [Mirmire's special plugins](https://github.com/Mirmire-Launcher/mirmire-specials)

Your library as a side-scrolling fighter. You run down a neon street where every console is a shop, with a cinema for all your games, a shrine for favorites and a newsstand for the ones you played last. Thugs get in the way, and don't stay standing for long. **A** kicks a shop's door in to show its games as posters, and starts one by going through the wall; a game that's only on your storage downloads first. **B** goes back, **X** marks a favorite, **Y** shows the details, **L1** and **R1** move a screen, and **Select** opens the street's own menu. The rain or snow follows your Weather widget, and it has its own music.

The Paper Tiger theme goes with it, and installing one from its store asks whether to get the other too, before anything is downloaded.

It's about 16 MB. Get Mirmire 1.6.27 or later for all of it; from 1.6.24 it works without the shouts and crashes, and a game that isn't on the device opens its page instead of downloading. Install it from **Settings › Plugins › Store** like any plugin here. It comes from [mirmire-specials](https://github.com/Mirmire-Launcher/mirmire-specials), which has its downloads; its source isn't public, so it can't be changed with a pull request.

| **The street** | **The poster wall** |
|---|---|
| ![Paper Tiger: console shops on a wet neon street](https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/paper-tiger-rain.jpg) | ![Paper Tiger: Genesis games as posters on a brick wall](https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/paper-tiger-wall.jpg) |

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="seaglass"></a>

### <img src="https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/seaglass-icon.png" width="32" alt=""> Seaglass

`Big Picture` · Can: Read your library, see your player and Home weather · [Mirmire's special plugins](https://github.com/Mirmire-Launcher/mirmire-specials)

Your library as a village by the sea, in 3D. You walk a boardwalk where every console is a beach house, with a lighthouse for all your games, a shell stall for favorites and a campfire for the ones you played last, and the neighbours stop to say what they think. **A** goes into a house, where its games are on the shelves and a jar of sea glass fills the more you play one; **A** again plays it. **B** goes back outside, **X** marks a favorite (outside, it opens the village's options), **Y** opens the game's page (outside, it collects the house's gold star), **L1** and **R1** turn the page, and **L2** and **R2** change house. Daylight, dusk and night follow your clock, the rain your Weather widget, and it has music for each time of day over the sound of the shore.

The Seaglass theme goes with it, and installing one from its store asks whether to get the other too, before anything is downloaded.

It's about 10 MB and needs Mirmire 1.6.27 or later; 1.6.28 adds the shore without gulls after dark. Install it from **Settings › Plugins › Store** like any plugin here. It comes from [mirmire-specials](https://github.com/Mirmire-Launcher/mirmire-specials), which has its downloads; its source isn't public, so it can't be changed with a pull request.

| **The boardwalk** | **Inside a house** |
|---|---|
| ![Seaglass by day: a bear in a straw hat outside a beach house, with a rabbit neighbour and a crab](https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/seaglass-day.jpg) | ![Inside the NES house: covers on wooden shelves, and the selected game's details below](https://raw.githubusercontent.com/Mirmire-Launcher/mirmire-specials/main/images/seaglass-inside.jpg) |

<sub>[Back to the top](#mirmire-plugins)</sub>

## Home server

Your own servers on the Home page: what they're doing now, and a press to the details. Each one only talks to the server you point it at.

| Plugin | What it does | Can |
|:-:|---|---|
| <img src="plugins/romm/icon.png" width="36" height="36" alt=""><br>**[RomM](#romm)** | Your [RomM](https://romm.app/) server: games, platforms, saves, states and space used, with what you played last or what was added, and every platform a press away. Uses the RomM library Mirmire already has, with no sign-in of its own. Needs Mirmire with plugin API 6. Unofficial. | Read the RomM libraries Mirmire is connected to · use the internet (only the server you type in) |
| <img src="plugins/ad-blocker/icon.png" width="36" height="36" alt=""><br>**[Ad blocker](#ad-blocker)** | Your [Pi-hole](https://pi-hole.net/) or [AdGuard Home](https://adguard.com/adguard-home/overview.html): queries and blocked queries today, the last 24 hours and what it blocked most, with a button to pause blocking. Needs Mirmire with plugin API 6. Unofficial. | Use the internet (only the server you type in) |
| <img src="plugins/home-assistant/icon.png" width="36" height="36" alt=""><br>**[Home Assistant](#home-assistant)** | Your [Home Assistant](https://www.home-assistant.io/): the lights, sensors, locks, doors, climate and media you pick, with what each is doing, and a press to switch them. Uses the connection in **Settings › Home Assistant**, with no sign-in of its own. Needs Mirmire with plugin API 6. Unofficial. | Use your Home Assistant (it never sees your token) |
| <img src="plugins/jellyfin/icon.png" width="36" height="36" alt=""><br>**[Jellyfin](#jellyfin)** | Your [Jellyfin](https://jellyfin.org/) server: who's watching what and where, direct or transcoding, what was added last and how big the library is. Sign in with Quick Connect. Needs Mirmire with plugin API 6. Unofficial. | Use the internet (only the server you type in) |
| <img src="plugins/plex/icon.png" width="36" height="36" alt=""><br>**[Plex](#plex)** | Your [Plex Media Server](https://www.plex.tv/): who's watching what and where, direct or transcoding, what was added last and how big the library is. Sign in with a code at plex.tv/link. Needs Mirmire with plugin API 6. Unofficial. | Use the internet (your server, and plex.tv to sign in) |
| <img src="plugins/nas/icon.png" width="36" height="36" alt=""><br>**[NAS](#nas)** | Your [Synology](https://www.synology.com/) or [TrueNAS](https://www.truenas.com/): dials for the processor, memory and how full it is, the network as a graph, each drive's health and temperature, and your volumes or pools. It only reads. Needs Mirmire with plugin API 6. Unofficial. | Use the internet (only the server you type in) |
| <img src="plugins/tailscale/icon.png" width="36" height="36" alt=""><br>**[Tailscale](#tailscale)** | Your [Tailscale](https://tailscale.com/) tailnet or [Headscale](https://headscale.net/) server: which devices are online, when the others were last seen, their addresses, keys about to expire, updates waiting and subnet routers, each device with a picture of what it is. It only reads. Needs Mirmire with plugin API 6. Unofficial. | Use the internet (Tailscale's API, or your Headscale server) |
| <img src="plugins/openwrt/icon.png" width="36" height="36" alt=""><br>**[OpenWrt](#openwrt)** | Your [OpenWrt](https://openwrt.org/) router: download and upload right now with a graph of the last minutes, whether the internet is up, the router's load and memory, and every device connected, each drawn as what it is. It only reads. Needs Mirmire with plugin API 6. Unofficial. | Use the internet (only the router you type in) |
| <img src="plugins/uptime-kuma/icon.png" width="36" height="36" alt=""><br>**[Uptime Kuma](#uptime-kuma)** | Your [Uptime Kuma](https://uptime.kuma.pet/): what's up and what's down, each monitor's last checks as bars, its uptime today and this month, its response time and how long its certificate has left, updated live as each check happens. It only reads. Needs Mirmire with plugin API 7. Unofficial. | Use the internet (only the Uptime Kuma you type in) |
| <img src="plugins/proxmox/icon.png" width="36" height="36" alt=""><br>**[Proxmox](#proxmox)** | Your [Proxmox VE](https://www.proxmox.com/en/proxmox-virtual-environment/overview), one node or a cluster: CPU and memory with a graph of the last hour, storage, and every virtual machine and container, each drawn as what it is, with whether it's running, its CPU, memory, uptime and tags. Reads with an API token. It only reads. Needs Mirmire with plugin API 7. Unofficial. | Use the internet (only the Proxmox you type in) |
| <img src="plugins/arr/icon.png" width="36" height="36" alt=""><br>**[Sonarr & Radarr](#sonarr--radarr)** | Your [Sonarr](https://sonarr.tv/) and [Radarr](https://radarr.video/), with [Lidarr](https://lidarr.audio/), [Jellyseerr](https://github.com/fallenbagel/jellyseerr) (or Overseerr, or Seerr), [Prowlarr](https://prowlarr.com/), [qBittorrent](https://www.qbittorrent.org/) and [SABnzbd](https://sabnzbd.org/) if you have them, each with its logo: what's downloading with its progress and time left, the episodes, films and albums coming up, requests waiting for approval, what was added lately, what's missing, health warnings and free disk space, with each show's or film's poster. Reads with each app's API key. It only reads. Needs Mirmire with plugin API 7. Unofficial. | Use the internet (only the apps you type in) |

<a id="romm"></a>

### <img src="plugins/romm/icon.png" width="32" height="32" alt=""> RomM

`Widget · Home server` · Can: Read the RomM libraries Mirmire is connected to · use the internet (only the server you type in) · Needs plugin API 6 · [Files](plugins/romm)

Your [RomM](https://romm.app/) server on the Home page, the way a home server dashboard shows it: how many games, platforms, saves, states and screenshots it holds, how much space they take, and whether it's online. The medium size adds the consoles with the most games; the large size adds covers of what you played last on RomM, or what was added last. Select the widget for every platform with its game count and the newest games.

![RomM at its large size: the server's numbers, the latest games and the consoles with the most games](screenshots/romm-large.jpg)

| **Medium** | **Selected: the whole library** |
|---|---|
| ![RomM at its medium size: six numbers and the consoles with the most games](screenshots/romm-medium.jpg) | ![The RomM page: the numbers, each console with its game count, and the newest games](screenshots/romm-library.jpg) |

- **Already have RomM in Settings › Library?** The widget uses it straight away, with no sign-in of its own: Mirmire signs in for it, and the widget never sees your password or token. With more than one RomM library, pick one in the widget's options.
- **Another server**, or RomM that isn't one of your libraries: open the widget's options, type the address you open RomM at (like `192.168.1.20:8080`) and press **Connect**. The options page shows an address with a code in it: open it on your computer or phone, sign in to RomM if it asks, and press **Approve**. RomM gives the device a token that can only read, which you can revoke in RomM. If your RomM can't sign in a device with a code, paste a Client API token from RomM instead.

It only reads: it never changes anything in RomM. It talks only to your server, and keeps the last numbers so it still shows them offline. Needs Mirmire with plugin API 6. RomM's logo is RomM's own, used to say what the widget shows. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="ad-blocker"></a>

### <img src="plugins/ad-blocker/icon.png" width="32" height="32" alt=""> Ad blocker

`Widget · Home server` · Can: Use the internet (only the server you type in) · Needs plugin API 6 · [Files](plugins/ad-blocker)

Your Pi-hole or AdGuard Home on the Home page, with its own logo: how many queries it answered today, how many it blocked and what share that is, how many domains are on its blocklists, and whether it's blocking right now. The medium size adds the last 24 hours as a chart; the large size adds the domains it blocked most.

![Ad blocker at its large size, connected to Pi-hole: today's numbers, the last 24 hours and the domains it blocked most](screenshots/ad-blocker-pihole.jpg)

![Ad blocker at its large size, connected to AdGuard Home](screenshots/ad-blocker-adguard.jpg)

| **Medium, paused** | **Selected: pause or turn it off** |
|---|---|
| ![Ad blocker at its medium size while Pi-hole is paused, counting down the time left](screenshots/ad-blocker-medium.jpg) | ![The Ad blocker page: buttons to pause blocking, and today's numbers](screenshots/ad-blocker-page.jpg) |

![Further down the page: the last 24 hours, the domains blocked and asked for most, and the devices that asked most](screenshots/ad-blocker-lists.jpg)

Select the widget for the full page: the same numbers, the devices that asked most, the domains asked for most, and **Pause** for 30 seconds, 5 minutes, 30 minutes, an hour or until you turn it back on. While it's paused, the widget counts down the time left.

To connect, open the widget's options and type the address you open the dashboard at (like `192.168.1.2`); it works out which one it is. Then sign in:

- **Pi-hole 6:** your password, or better, an app password (in Pi-hole, **Settings › Web interface / API**, turn on **Expert**, **Configure app password**). Leave it empty if your Pi-hole has none.
- **Pi-hole 5:** the API token, from **Settings › API › Show API token**.
- **AdGuard Home:** the user name and password you sign in with.

The password stays in the widget's storage on your device and goes only to your server. Pi-hole and AdGuard Home's logos are their own, used to say which one the widget shows. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="home-assistant"></a>

### <img src="plugins/home-assistant/icon.png" width="32" height="32" alt=""> Home Assistant

`Widget · Home server` · Can: Use your Home Assistant (it never sees your token) · Needs plugin API 6 · [Files](plugins/home-assistant)

Your Home Assistant on the Home page, with its logo: a tile for each of the lights, sensors, locks, doors, climate, media players and more that you pick, with what it's doing now. A light that's on glows in its own color; an unlocked door shows in gold. The medium size shows six tiles, the large size twelve.

![Home Assistant at its large size: weather, sensors, lights in their own colors, a switch, the heat pump, a lock, a window, a media player and a fan](screenshots/home-assistant-large.jpg)

| **Medium** | **Selected: press a tile to switch it** |
|---|---|
| ![Home Assistant at its medium size](screenshots/home-assistant-medium.jpg) | ![The Home Assistant page: each tile says what pressing it does](screenshots/home-assistant-page.jpg) |

Select the widget for the full page, where each tile is a button: lights, switches and fans turn on and off, locks lock and unlock, doors and blinds open and close, media plays and pauses, and scenes and scripts run. Unlocking a door or opening a garage takes a second press, so a stray A doesn't do it.

![Further down the page: the front door, a window, a media player and a fan, each with what a press does](screenshots/home-assistant-page-2.jpg)

- **No sign-in of its own.** It uses the Home Assistant connection in Mirmire's **Settings › Home Assistant**, the same one that turns your lights to match your games. Mirmire signs every request in; the widget never sees the token.
- **Choose what it shows** in the widget's options: every entity, grouped by kind, with a search. Pick up to twelve, in the order you want them. Until you pick any, it shows a suggested set.

Home Assistant's logo is its own, used to say what the widget shows. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="jellyfin"></a>

### <img src="plugins/jellyfin/icon.png" width="32" height="32" alt=""> Jellyfin

`Widget · Home server` · Can: Use the internet (only the server you type in) · Needs plugin API 6 · [Files](plugins/jellyfin)

Your Jellyfin server on the Home page, with Jellyfin's logo. Who's watching what, on which device, how far along, and whether the server sends the file as it is (**Direct**) or converts it (**Transcode**, the one that keeps a server busy). When nobody is watching, it shows what was added last and how many movies, shows and episodes there are. The large size has both, side by side.

| **Two people watching** | **Selected: every stream, with time left** |
|---|---|
| ![The Jellyfin widget at its medium size: Big Buck Bunny on a Pixel 8 and Sintel on a Living Room TV, each with a progress bar](screenshots/jellyfin-medium.jpg) | ![The Jellyfin page: both streams with poster, device, app, direct play and time left](screenshots/jellyfin-page.jpg) |

![Further down the page: the library's counts and what was added last](screenshots/jellyfin-page2.jpg)

Select the widget for the full page: every stream with its time left and the app it's in, the library's counts, and the latest additions with when they came.

To connect, open the widget's options and type the address you open Jellyfin at (like `192.168.1.20`; without a port it tries 8096). Mirmire shows a six-digit code: in Jellyfin on your phone or computer, open your profile, then **Quick Connect**, and enter it. No password is typed on the handheld. If Quick Connect is off on your server, sign in with your user name and password instead; Mirmire trades them for a token once and doesn't keep the password. Jellyfin's logo is its own, used to say what the widget shows. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="plex"></a>

### <img src="plugins/plex/icon.png" width="32" height="32" alt=""> Plex

`Widget · Home server` · Can: Use the internet (your server, and plex.tv to sign in) · Needs plugin API 6 · [Files](plugins/plex)

The same for Plex Media Server, with Plex's logo: who's watching what and where, direct or transcoding, what was added last and how many movies, shows and episodes there are.

| **Two people watching** | **Nobody watching: what's new** |
|---|---|
| ![The Plex widget at its medium size: Cosmos Laundromat on a Pixel 8 and Tears of Steel on a Bedroom TV](screenshots/plex-medium.jpg) | ![The Plex widget when nothing is playing: the latest posters and how many movies](screenshots/plex-medium-idle.jpg) |

![The Plex page: each stream with poster, device, app, direct play and time left](screenshots/plex-page.jpg)

To connect, open the widget's options and type your server's address (like `192.168.1.20`; without a port it tries 32400). Mirmire shows a four-letter code: open **plex.tv/link** on your phone or computer, sign in to Plex if it asks, and enter it. Mirmire then gets this server's own access token from your account, so it works for a server someone shared with you too. You can paste an `X-Plex-Token` instead. The token stays on the device; remove Mirmire under **Authorized Devices** on plex.tv to sign it out. Plex's logo is its own, used to say what the widget shows. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="nas"></a>

### <img src="plugins/nas/icon.png" width="32" height="32" alt=""> NAS

`Widget · Home server` · Can: Use the internet (only the server you type in) · Needs plugin API 6 · [Files](plugins/nas)

Your Synology or TrueNAS on the Home page, drawn with a bay for each drive, lit green, gold or red by how that drive is doing. Dials show the processor, memory and how full it is (and the system temperature where the server gives one); the medium size adds the network as a graph of the last minutes, and the large size each drive with its temperature and every volume or pool with its space. Each dial has a small picture of its part (a processor, a memory stick, a drive, a fan), each drive a picture of what it is (a hard drive, an SSD or an NVMe stick), and a dot in front of every drive and volume says how it's doing: green for healthy, gold or red when it needs a look. Select the widget for the full page: the same, with graphs for the network and the load, every drive's model and state, and each network port.

![NAS at its large size, connected to a Synology: dials for the processor, memory, storage and system temperature, the network graph, five drives and two volumes](screenshots/nas-synology.jpg)

![NAS at its large size, connected to a TrueNAS with a faulted drive in a degraded pool](screenshots/nas-truenas.jpg)

![NAS at its medium, small and wide sizes](screenshots/nas-sizes.jpg)

| **Selected: the full page** | **Further down: the network and the load** |
|---|---|
| ![The NAS page: the dials and the server's details](screenshots/nas-page.jpg) | ![Graphs of the network and of the processor and memory over the last minutes, above the drives](screenshots/nas-graphs.jpg) |

To connect, open the widget's options and type the address you open your NAS at in a browser (like `192.168.1.10:5000` for a Synology); it works out which one it is. Then sign in:

- **Synology (DSM 6 and 7):** an account in the administrators group, because DSM shows these numbers to no one else. One made just for this, with no access to your shared folders, is the safe choice. With 2-step verification, it asks for a code once.
- **TrueNAS:** the user name and password you sign in with, or at an `https` address an API key. TrueNAS cancels an API key that arrives without https, so the widget won't send one that way.

An `https` address works with the certificate your NAS made for itself: Mirmire remembers it the first time you connect and accepts only that one afterwards, until you connect again from the options. That, and TrueNAS 26 and newer (which answers only over a web socket), need Mirmire with plugin API 7. With an older Mirmire, a Synology and TrueNAS up to 25.10 work at an `http` address.

It only reads: nothing it does changes anything on the server. What you sign in with stays in the widget's storage on your device and goes only to your NAS, and the last numbers are kept so it still shows them offline. TrueNAS shares no graphics numbers, and neither do most Synology models, so there's no dial for those. Needs Mirmire with plugin API 6; API 7 for the above. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="tailscale"></a>

### <img src="plugins/tailscale/icon.png" width="32" height="32" alt=""> Tailscale

`Widget · Home server` · Can: Use the internet (Tailscale's API, or your Headscale server) · Needs plugin API 6 · [Files](plugins/tailscale)

Your tailnet on the Home page, from Tailscale or from your own Headscale server, with that one's logo. Each device has a picture of what it is (a laptop, phone, tablet, game handheld, TV box, server, Raspberry Pi or router, worked out from its system and name) with a light that's green when it's online, its 100.x address and whose it is. Devices that need a look come first: a key that's expired or expires within two weeks, or an update waiting; offline ones say when they were last seen. The large size adds chips for what needs a look and how many subnet routers and exit nodes there are.

![Tailscale at its large size, connected to Headscale: seven devices, each with a picture of what it is, a key expiring and an offline laptop](screenshots/tailscale-large.jpg)

| **Selected: your tailnet** | **Every device** |
|---|---|
| ![The Tailscale page: how many are online, keys expiring soon and subnet routers](screenshots/tailscale-page.jpg) | ![Each device with its addresses, when it was seen, when its key expires and the routes it shares](screenshots/tailscale-page2.jpg) |

Select the widget for the full page: every device with all its addresses, its system and Tailscale version, when it was last seen, when its key expires and the routes it shares.

To connect, open the widget's options and pick one:

- **Tailscale:** on your computer, open **login.tailscale.com/admin/settings/oauth**, press **Generate OAuth client**, tick only **Read** under **Devices › Core**, and type the client ID and secret into the widget. An OAuth client doesn't expire and can only read your devices. An API access token (`tskey-api-…`) works too, but expires within 90 days.
- **Headscale:** your server's address, and an API key from `headscale apikeys create --expiration 365d`.

It only reads, and changes nothing on your tailnet. What you type stays in the widget's storage on your device and goes only to Tailscale's API or your Headscale server. Tailscale's and Headscale's logos are their own, used to say which one the widget shows. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="openwrt"></a>

### <img src="plugins/openwrt/icon.png" width="32" height="32" alt=""> OpenWrt

`Widget · Home server` · Can: Use the internet (only the router you type in) · Needs plugin API 6 · [Files](plugins/openwrt)

Your OpenWrt router on the Home page, with OpenWrt's logo: how fast it's downloading and uploading right now, with a graph of the last few minutes, whether the internet is up and how long it's been, the router's load and memory, and every device that has an address from it, each drawn as what it is (a phone, tablet, TV, game handheld, server, laptop and so on, worked out from its name), as the NAS and Tailscale plugins draw theirs.

![OpenWrt at its large size: download and upload with a graph of the last minutes, load and memory, and six connected devices, each with a picture of what it is](screenshots/openwrt-large.jpg)

| **Selected: the internet and the router** | **Every connected device** |
|---|---|
| ![The OpenWrt page: download and upload with a large graph, and the router's model, version, uptime, load, memory and storage](screenshots/openwrt-page.jpg) | ![Further down: the networks, and each connected device with its address, MAC and how it's connected](screenshots/openwrt-page2.jpg) |

Select the widget for the full page: the internet connection's address, gateway and DNS, the router's model, version, uptime, load, memory and storage, its networks, and each connected device with its address and MAC. On a router with Wi-Fi, a device on Wi-Fi also shows its band and signal.

To connect, open the widget's options, type the address you open LuCI at (like `192.168.1.1`), and sign in with LuCI's user name and password (usually `root`). It reads the router the way LuCI does, through ubus, so the router needs LuCI, or at least `uhttpd-mod-ubus` and `rpcd`. It only reads, and changes nothing on the router. The password stays in the widget's storage on your device and goes only to your router. OpenWrt's logo is its own, used to say what the widget shows. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="uptime-kuma"></a>

### <img src="plugins/uptime-kuma/icon.png" width="32" height="32" alt=""> Uptime Kuma

`Widget · Home server` · Can: Use the internet (only the Uptime Kuma you type in) · Needs plugin API 7 · [Files](plugins/uptime-kuma)

Your Uptime Kuma on the Home page, with Uptime Kuma's logo: how many monitors are up, down, pending and paused, and a row for each, with what's down at the top. Each row has the monitor's last checks as green and red bars, its response time and its uptime over the last 24 hours. It updates live, as Uptime Kuma runs each check, while Home is on screen.

![Uptime Kuma at its large size: five up, two down and one paused, each monitor with its last checks as bars, its response time and its uptime today](screenshots/uptime-kuma-large.jpg)

| **Selected: every monitor** | **With its checks and numbers** |
|---|---|
| ![The Uptime Kuma page: the counts, and the monitors that are down at the top with the error each last gave](screenshots/uptime-kuma-page.jpg) | ![Further down: each monitor with its last 40 checks, response time, average, uptime over 24 hours and 30 days, and how long a website's certificate has left](screenshots/uptime-kuma-page2.jpg) |

Select the widget for the full page: each monitor with its type and what it checks, its last 40 checks, its response time and average, its uptime over 24 hours and 30 days, how many days its certificate has left (for a website on https), and what its last check said.

To connect, open the widget's options, type the address you open Uptime Kuma at (like `192.168.1.20:3001`), and sign in with your Uptime Kuma user name and password, and the 6-digit code if you use two-factor sign-in. An Uptime Kuma with sign-in turned off needs neither. Mirmire signs in once and keeps only the key Uptime Kuma gives back, never the password; changing your password in Uptime Kuma cancels it. Uptime Kuma 1.23 and 2.x work. It only reads, and changes nothing. Uptime Kuma's logo is its own, used to say what the widget shows. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="proxmox"></a>

### <img src="plugins/proxmox/icon.png" width="32" height="32" alt=""> Proxmox

`Widget · Home server` · Can: Use the internet (only the Proxmox you type in) · Needs plugin API 7 · [Files](plugins/proxmox)

Your Proxmox VE on the Home page, with Proxmox's logo: the host's CPU and memory now, with a graph of the last hour, how many guests are running, how full the storage is, and the load. At its large size, each virtual machine and container is listed with a picture of what it is (Home Assistant, a NAS, a media server, a game machine, a DNS blocker, a web server, or simply a VM or a container, from its name and tags), its CPU and memory, with stopped ones dimmed. With a cluster, the numbers are every online node added up.

![Proxmox at its large size: CPU and memory with the last hour as a graph, six of nine guests running, and each guest with its picture, CPU and memory](screenshots/proxmox-large.jpg)

| **Selected: the node, the last hour and storage** | **Every guest** |
|---|---|
| ![The Proxmox page: the node with its version, uptime, CPU, memory and root disk, the last hour of CPU and memory, and the storage](screenshots/proxmox-page.jpg) | ![Further down: every virtual machine and container with its picture, whether it's running, its uptime, CPU, memory and tags, with buttons to show only running guests, VMs or containers](screenshots/proxmox-page2.jpg) |

Select the widget for the full page: each node with its Proxmox version, uptime, CPUs, memory and root disk; the last hour of CPU and memory; each storage with how full it is; and every guest with its ID, whether it's running and for how long, its CPU, memory and tags, with buttons to show only the running ones, the VMs or the containers.

To connect, make an API token in Proxmox (**Datacenter › Permissions › API Tokens › Add**). Untick **Privilege Separation**, or leave it ticked and give the token the **PVEAuditor** role on `/` so it can only read. Then open the widget's options, type the address you open Proxmox at (like `192.168.1.10`; port 8006 is added for you), and the token's ID (like `root@pam!mirmire`) and secret. Proxmox's own self-signed certificate is accepted. It only reads: it can't start, stop or change anything. The token stays in the widget's storage on your device and goes only to your Proxmox. Proxmox's logo is its own, used to say what the widget shows. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="sonarr--radarr"></a>

### <img src="plugins/arr/icon.png" width="32" height="32" alt=""> Sonarr & Radarr

`Widget · Home server` · Can: Use the internet (only the apps you type in) · Needs plugin API 7 · [Files](plugins/arr)

Your Sonarr and Radarr on the Home page, and Lidarr, Jellyseerr, Prowlarr, qBittorrent and SABnzbd if you have them, each shown with its own logo. At its large size: what's downloading, each with its poster, progress and time left, and what's coming up next, with when each episode airs or a film comes out in cinemas, to buy or on disc, and an album's release day; below them, how much is coming this week, how many requests are waiting for approval, how much is missing and the free disk space. At **Full**, a third column has what was added lately. The pill in the corner says when an app has health warnings or doesn't answer. Smaller sizes show the downloads as one bar, or what's on today.

![Sonarr & Radarr at Full size: five downloads with their progress and time left, the episodes coming up today and tomorrow, and what was added lately, each with its poster](screenshots/arr-full.jpg)

| **Selected: what's downloading** | **What's coming up, by day** |
|---|---|
| ![The Sonarr & Radarr page: each download with its poster, its app's logo, progress, size, time left and download client](screenshots/arr-page.jpg) | ![The episodes coming up, grouped by day, each with its poster, Sonarr's logo, the network and the time it airs](screenshots/arr-page2.jpg) |
| **Requests from Jellyseerr** | |
| ![Requests: how many are waiting, on their way and available, and the latest requests with their posters, who asked and whether they're approved](screenshots/arr-requests.jpg) | |

Select the widget for the full page, with a tab for each: **Coming up** (two weeks of episodes, two months of films and albums), **Downloading** (every download with its size, client and anything Sonarr or Radarr says is wrong with it, and what qBittorrent and SABnzbd are doing besides), **Requests** (from Jellyseerr: what's waiting for approval, on its way or in the library, and who asked), **Recently added**, **Missing** (the monitored episodes, films and albums you don't have yet; films that aren't out yet don't count) and **Health** (every app's warnings, the disks they use and how much is free, and Prowlarr's indexers). Left and right go from tab to tab with a controller. A download qBittorrent or SABnzbd is doing for Sonarr, Radarr or Lidarr is listed once, as theirs.

To connect, open the widget's options and type, for each app you have, the address you open it at (like `192.168.1.20`; its usual port is added for you, and `https://` with a path such as `/sonarr` works for one behind a proxy) and its API key: from **Settings › General › Security** in Sonarr, Radarr, Lidarr and Prowlarr, **Settings › General** in Jellyseerr, Overseerr or Seerr, **Options › WebUI › Authentication › API Key** in qBittorrent (a recent qBittorrent has one; press **Generate**), or **Config › General › Security** in SABnzbd. Fill in only the ones you have. Jellyseerr's posters show when **Cache images** is on in its settings; otherwise its logo stands in. It was made with Sonarr 4, Radarr 7, Lidarr 3, Seerr 3, Prowlarr 3, qBittorrent 5.3 and SABnzbd 5. It only reads: it never searches, grabs, requests, approves, pauses or removes anything. Posters come from your apps, never from the web. Each key stays in the widget's storage on your device and goes only to its own app. Each app's logo is its own, used to say which app something comes from. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

## Play stats

How, when and what you play.

| Plugin | What it does | Can |
|:-:|---|---|
| <img src="plugins/play-calendar/icon.png" width="36" height="36" alt=""><br>**[Play Calendar](#play-calendar)** | A heatmap of the days you played, with your streaks. | Read your library |
| <img src="plugins/speedrun-clock/icon.png" width="36" height="36" alt=""><br>**[Speedrun clock](#speedrun-clock)** | The world record for the game you played last, from [speedrun.com](https://www.speedrun.com/). Unofficial. | Read your library · use the internet |
| <img src="plugins/steam/icon.png" width="36" height="36" alt=""><br>**[Steam](#steam)** | Your [Steam](https://store.steampowered.com/) profile: your level, what you're playing, how many games you own and the hours in them, what you played lately and your most played; select it to search and sort your whole Steam library. Unofficial. | Use the internet · open steamcommunity.com and store.steampowered.com inside Mirmire |

<a id="play-calendar"></a>

### <img src="plugins/play-calendar/icon.png" width="32" height="32" alt=""> Play Calendar

`Widget · Play stats` · Can: Read your library · [Files](plugins/play-calendar)

A heatmap of the days you played: half a year on the wide and medium sizes, a whole year on the large one, with your current streak, best streak and hours this year. Mirmire tells plugins each game's last-played time and total play time, so the calendar keeps its own diary from the day you install it. It reads only your library, and stays on your device. Press A to open the game you played last.

![Play Calendar at each size](screenshots/play-calendar.jpg)

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="speedrun-clock"></a>

### <img src="plugins/speedrun-clock/icon.png" width="32" height="32" alt=""> Speedrun clock

`Widget · Play stats` · Can: Read your library · use the internet · [Files](plugins/speedrun-clock)

The world record for the game you're playing, or played last, with the next two runs and how many record runs your own play time adds up to. Press A to step through the game's categories. It sends only the game's title to speedrun.com, and keeps the records for 12 hours. Unofficial.

![Speedrun clock at each size](screenshots/speedrun-clock.jpg)

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="steam"></a>

### <img src="plugins/steam/icon.png" width="32" height="32" alt=""> Steam

`Widget · Play stats` · Can: Use the internet · open steamcommunity.com and store.steampowered.com inside Mirmire · [Files](plugins/steam)

Your Steam profile on the Home page: your picture with a ring that's blue when you're online and green when you're in a game, what you're playing, your Steam level in a ring whose color changes every ten levels, how many games you own, the hours in all of them and in the last two weeks. The medium size lists what you played lately; the large size adds your most played games.

![Steam at each size: the level, games, hours, and what was played lately and most](screenshots/steam.jpg)

| **Selected: your profile** | **Your whole library** |
|---|---|
| ![The Steam page: level and how close the next one is, games, hours, games not played yet, badges and friends, and what was played lately](screenshots/steam-page.jpg) | ![The library sorted by most played, with a search box](screenshots/steam-library.jpg) |

Select the widget for the full page: your level and the XP to the next one, how many games you haven't played yet, your badges and friends, what you played lately, and every game you own. Search them, or sort by played last, most played, A–Z or not played yet; big libraries come in a page at a time as you scroll. **Open profile** shows your Steam profile, and pressing a game opens its store page, both inside Mirmire.

To connect, open the widget's options:

1. On your computer or phone, open **steamcommunity.com/dev/apikey**, sign in, type any domain name (such as `mirmire.local`) and press **Register**. The options page can open that page too.
2. Type the key, and your profile's address, custom name or SteamID64.
3. To see your games, set **Game details** to **Public** in Steam's **Privacy Settings**.

It only reads. Your key stays in the widget's storage on your device and goes only to Steam. Steam's logo is Valve's, used to say what the widget shows. Unofficial.

<sub>[Back to the top](#mirmire-plugins)</sub>

## Emulators

What's new for the emulators you use, and for games that no longer need one.

| Plugin | What it does | Can |
|:-:|---|---|
| <img src="plugins/emuhub/icon.png" width="36" height="36" alt=""><br>**[EmuHub catalog](#emuhub-catalog)** | The latest emulator releases from [EmuHub](https://getemuhub.app/)'s catalog, an emulator of the day, and a note when one you have has a newer version. Unofficial. | Use the internet · open getemuhub.app inside Mirmire · see your emulators |
| <img src="plugins/ports/icon.png" width="36" height="36" alt=""><br>**[Native ports](#native-ports)** | Games rebuilt as Android apps of their own, with the ones for games in your library first, and a note when one of your games gets a port. | Read your library · use the internet · open github.com inside Mirmire |

<a id="emuhub-catalog"></a>

### <img src="plugins/emuhub/icon.png" width="32" height="32" alt=""> EmuHub catalog

`Widget · Emulators` · Can: Use the internet · open getemuhub.app inside Mirmire · see your emulators · [Files](plugins/emuhub)

What's new in Android emulation, on your Home page, from [EmuHub](https://getemuhub.app/)'s public list:

- **The latest releases:** each with its icon, version, what it emulates and how long ago it was updated. The wide size shows one at a time and moves on every few seconds; the medium and large sizes list four.
- **Emulator of the day** on the large size: one emulator a day, with what it says about itself.
- **Updates for your emulators** come first, with a count on the icon, when a newer version of one you have is out.
- **How big the catalog is,** and how many entries were updated this week.

Select the widget for the full list: your updates, the 24 newest releases with a line about each, and **Browse the whole catalog on EmuHub**. Every row opens that emulator's page on EmuHub inside Mirmire, with its guides and downloads; downloads open in your browser. The list is read at most every six hours and kept on the device, so it shows offline too. Nothing about you is sent: the widget only reads EmuHub's list. Unofficial.

![The EmuHub widget at its large size: the latest releases and the emulator of the day](screenshots/emuhub-widget.jpg)

![The EmuHub widget at its medium, wide and small sizes](screenshots/emuhub-sizes.jpg)

| **The full list** | **The catalog, full screen** |
|---|---|
| ![Updates for your emulators and the latest releases](screenshots/emuhub-list.jpg) | ![EmuHub's catalog open inside Mirmire](screenshots/emuhub-catalog.jpg) |

<sub>[Back to the top](#mirmire-plugins)</sub>

<a id="native-ports"></a>

### <img src="plugins/ports/icon.png" width="32" height="32" alt=""> Native ports

`Widget · Emulators` · Can: Read your library · use the internet · open github.com inside Mirmire · [Files](plugins/ports)

Ports are games rebuilt as Android apps of their own (recompilations, decompilations, source ports): they run without an
emulator, often at higher frame rates and in widescreen, and need your own copy of the game. This widget shows them from
Mirmire's [ports catalog](ports/README.md):

- **For your games:** ports of games in your library come first, with the game's cover and a count on the icon. One
  you have installed says so; its game's page has **Play native**.
- **The newest ports:** with their game's box art, the console the game came from, its frame rate when it's above 60, and when it changed.
  The wide size shows one at a time; the large size puts your games and the newest side by side.
- **A note** when one of your games gets a port.

Select the widget for every port, by console: each console shows ten at first, and more load as you scroll down, or press **Show more**. **Search** at the top finds a game by its name or its console ("zelda", "n64 mario"), with your games first. A port of your game opens that game's page, where Mirmire installs the
port from its developer's release and helps give it the game's file. Any other opens its developer's page inside
Mirmire. The catalog is read at most every twelve hours and kept on the device; your library never leaves it.

For a port the catalog lists texture packs for (from [Thunderstore](https://thunderstore.io/)), the game's page has
**More › Texture packs**, where Mirmire downloads a pack and puts it where that port takes it.

| **Every port, your games first** | **A port on its game's page** |
|---|---|
| ![The Native ports page: ports of games in your library first, each with its box art](screenshots/ports-page.jpg) | ![Mario Kart 64's page with Get native port, and which port it is](screenshots/ports-game.jpg) |

<sub>[Back to the top](#mirmire-plugins)</sub>

## Device

The handheld or phone Mirmire runs on.

| Plugin | What it does | Can |
|:-:|---|---|
| <img src="plugins/vitals/icon.png" width="36" height="36" alt=""><br>**[Vitals](#vitals)** | A live performance monitor in four styles you pick in its options: rings in your theme's colors, a neon halo, a segmented gauge or a retro LCD. Processor, graphics, memory, storage and temperatures. Needs Mirmire with plugin API 5. | See how busy the device is |

<a id="vitals"></a>

### <img src="plugins/vitals/icon.png" width="32" height="32" alt=""> Vitals

`Widget · Device` · Can: See how busy the device is · Needs plugin API 5 · [Files](plugins/vitals)

A live performance monitor: the processor, graphics, memory and storage, with the temperatures the device shares. The medium and large sizes add a graph of the last minute and a bar for each processor core. Pick one of four styles in its options: rings in your theme's colors, a neon halo with the time, a segmented gauge or a retro LCD. In the rings style each reading has a small picture of its part. Press A for **Settings › Tools**, where you can close background apps and clear caches. It needs Mirmire with plugin API 5, and nothing leaves your device.

| **Rings** | **Neon** |
|---|---|
| ![Vitals in the rings style at each size: rings for CPU, GPU and memory around the CPU temperature](screenshots/vitals-rings.jpg) | ![Vitals in the neon style at each size: a colored halo around the time and two temperatures](screenshots/vitals-neon.jpg) |
| **Gauge** | **Retro LCD** |
| ![Vitals in the gauge style at each size: a ring of segments around the CPU temperature](screenshots/vitals-gauge.jpg) | ![Vitals in the retro LCD style at each size: bar meters on a green screen](screenshots/vitals-retro.jpg) |

<sub>[Back to the top](#mirmire-plugins)</sub>

## Clock and weather

The time, and the sky outside.

| Plugin | What it does | Can |
|:-:|---|---|
| <img src="plugins/sky-clock/icon.png" width="36" height="36" alt=""><br>**[Sky Clock](#sky-clock)** | A clock over the sky outside, with the forecast for up to three cities. | Use the internet |

<a id="sky-clock"></a>

### <img src="plugins/sky-clock/icon.png" width="32" height="32" alt=""> Sky Clock

`Widget · Clock and weather` · Can: Use the internet · [Files](plugins/sky-clock)

A clock drawn over the sky outside: the sun or moon crosses it, and clouds, rain, snow, fog and storms follow the weather. The bigger sizes add the next hours and the next three days. Add up to three cities in its options, each with its own time, and press A to switch. Prefer your theme's colors to the sky? That's in the options too. Weather from [Open-Meteo](https://open-meteo.com/); only the cities you add are sent to it.

![Sky Clock at each size](screenshots/sky-clock.jpg)

<sub>[Back to the top](#mirmire-plugins)</sub>

## News

What's happening in retro and gaming, with the stories about your own games first.

| Plugin | What it does | Can |
|:-:|---|---|
| <img src="plugins/newsstand/icon.png" width="36" height="36" alt=""><br>**[Newsstand](#newsstand)** | Retro and gaming news from the sites you choose, or any RSS or Atom feed. Stories about games in your library come first, with their box art, and a reader works with a controller. | Read your library · use the internet · open news sites |

<a id="newsstand"></a>

### <img src="plugins/newsstand/icon.png" width="32" height="32" alt=""> Newsstand

`Widget · News` · Can: Read your library, use the internet, open news sites · Needs plugin API 4 · [Files](plugins/newsstand)

The latest news from retro and gaming sites, on your Home page. Stories that name a game or a series in your library come first, marked with the game's box art, and stories several sites tell are put together as one, with every site that told it. Small counts what's new, Wide turns through the latest stories one at a time, and the bigger sizes show a lead story with its picture and the headlines after it.

Select it for the front page: the stories about your games on a shelf of their boxes, the top story, then the rest, with tabs for your games, what you haven't read, what you saved and each kind of source. Choose a story to read it in Newsstand's own reader, without the site's menus and adverts, with the D-pad scrolling through it. From there, save it, read another site's take on the same news, or open the game it's about in your library.

![Newsstand on Home: a lead story about a game in the library, with three headlines beside it](screenshots/newsstand-large.jpg)

![Newsstand's front page: tabs for each kind of story, and stories about games in the library with their pictures](screenshots/newsstand-page.jpg)

It comes with 18 sources you can turn on or off in its options: Time Extension, Retro Dodo, RetroRGB, RetroAchievements and Hackaday for retro; Retro Handhelds; the Libretro blog, RetroArch and PPSSPP releases and Dolphin for emulators; and Nintendo Life, Push Square, Pure Xbox, GamingOnLinux, VGC, Eurogamer, Polygon and PC Gamer. Add any other site with an RSS or Atom feed by typing its address, and hide stories with words you'd rather not see.

Each feed, and each article you open, is read from its own site. Your library never leaves your device: stories are matched with your games there. Only the sources above open full screen inside Mirmire; the reader shows the stories of your own feeds. Needs Mirmire with plugin API 4, and it isn't in Mirmire Dashboard, which has no game library.

<sub>[Back to the top](#mirmire-plugins)</sub>

## Install a plugin

In Mirmire, open **Settings › Plugins**. Under **Available plugins**, pick one and press **Install**. Mirmire shows what the plugin can do before it installs. Then put a widget on Home with **Edit › Add widget › Plugins**, or choose a Big Picture in **Settings › Layout › Big Picture style** and turn on **Big Picture**.

In **Mirmire Dashboard**, press **Settings › Store** (or **Add widget › Plugins › Store**) and pick one: it asks for its permissions, then goes straight onto the board. Plugins that need Mirmire's game library are listed under **Only in Mirmire**.

In a Big Picture plugin, **Start** always opens Mirmire's own menu, with **Use Mirmire's Big Picture** and **Exit Big Picture**. By touch, tap the **Menu** button that appears in the top right corner when you touch the screen.

## Add your plugin

A plugin is a folder with a `plugin.json` and a small web page: a widget, or with `"kind": "bigpicture"` a whole Big Picture. [Make plugins](https://github.com/Mirmire-Launcher/mirmire/blob/main/docs/PLUGINS.md) explains the format and the `window.mirmire` API ([Make a Big Picture](https://github.com/Mirmire-Launcher/mirmire/blob/main/docs/PLUGINS.md#make-a-big-picture) for that kind), and [Theme Studio](https://mirmire-launcher.github.io/mirmire/theme-maker/) lets you build and preview one in your browser.

1. **Fork** this repository.
2. **Add a folder** `plugins/<your-plugin-id>/` with your plugin's files, unzipped, and `plugin.json` at its top. The folder's name must be the `id` in `plugin.json`.
3. **Check it:**

   ```bash
   python3 tools/build.py --check
   ```

4. **Try it in Mirmire.** Build the ZIP and import it with **Settings › Plugins › Add a plugin**:

   ```bash
   python3 tools/build.py
   ```

   The ZIP is `dist/<your-plugin-id>.zip`.
5. **Open a pull request** against `main`. Say what the plugin does and why it needs each permission, and add it to the catalog above: a row in its category's table, with `<img src="plugins/<your-plugin-id>/icon.png" width="36" height="36" alt=""><br>` before its name for its logo, its logo in the row of logos at the top, and a section under the table. Its category is **Big Picture** for a Big Picture, or for a widget the `category` in its `plugin.json`, which is one of the categories already there (or a new one, if none fits). A screenshot of the widget or Big Picture in `screenshots/` is welcome.
6. **Add screenshots** in that pull request, as `screenshots/<your-plugin-id>.jpg` or `<your-plugin-id>-something.jpg`, and show them in your section. Mirmire shows the first six, in the order your section has them, before a player installs the plugin.

When the pull request is merged, the plugin appears in Mirmire within a few minutes. To update it, change its files, raise `version` in `plugin.json`, and open another pull request. Players who have it see **Update**.

### What a pull request needs

The check on every pull request runs `tools/build.py --check`. It passes when:

- `plugin.json` has an `id`, `name`, `author` and `description`, and names only fields Mirmire knows.
- The folder is named after the `id`: lowercase letters, numbers and dashes.
- `sizes`, `defaultSize`, `permissions` and `kind` use Mirmire's own values (the sizes are `small`, `wide`, `medium`, `large`, and `tall` and `full`, which take every row of a page of widgets). A Big Picture (`"kind": "bigpicture"`) has `"api": 4` or more and no `sizes`.
- Every file is one a web page uses (HTML, CSS, JavaScript, JSON, images, fonts, sounds, 3D models (`.glb`), or a README or text file), and the folder is under 20 MB.
- `entry`, and `settings` if you have one, name pages that are in the folder.
- A Big Picture's `sounds` and `music`, if it has them, name WAV, OGG or MP3 files in the folder, and the sounds use a theme's names (`move`, `select`, `back`, `tab`, `menu`, `favorite`, `launch`, `edge`). Up to 8 more, under names of your own, are effects you play with `mirmire.bigPicture.sound(name)`, and `mirmire.bigPicture.pauseMusic(true)` holds the music until you call it with `false` (both from API 13).

A maintainer then reads the plugin. These are the rules:

- **Ask only for the permissions you use.** A plugin that asks for `library` or `achievements` and `internet` must say what it sends and where.
- **No tracking and no ads** of your own. Don't send what a plugin reads about the player anywhere they wouldn't expect.
- **Readable code.** No minified or obfuscated scripts unless they're a known library, named in your pull request.
- **Only what you may share.** Credit art, fonts and sounds, and use another project's name or logo only to say what your plugin connects to, with their agreement, and never as if you were them.
- **`romm` and `homeassistant` lend you a server Mirmire is connected to.** Mirmire signs the requests in and your plugin never sees how. Read only what the plugin shows, and with `homeassistant`, run only the actions the player picked in your options.
- **`sites` are for a site the plugin is about.** A plugin can open a website full screen inside Mirmire with `mirmire.openSite()`, limited to the hosts in `sites`. Name it plainly in the description.
- **A Big Picture leaves the way out alone.** Start and L3 are Mirmire's, and B must reach Mirmire from your first screen: call `preventDefault()` on B only when it took the player back somewhere. It works with a controller alone, and stays quick with a library of thousands of games.
- **Sounds and music you may share.** Made by you, or under a license that allows it, with the credit in your pull request.
- **One plugin per pull request**, and change only your own folder, your screenshots and your plugin's place in the catalog above.

### plugin.json fields this catalog adds

These go with the fields in [Make plugins](https://github.com/Mirmire-Launcher/mirmire/blob/main/docs/PLUGINS.md):

| Field | Meaning |
|---|---|
| `version` | A whole number. Raise it with every update, so Mirmire offers it to players. |
| `icon` | A square picture of the plugin, shown beside its name: a PNG, JPEG or WebP in its folder, 192×192 pixels and under 256 KB. |
| `sites` | Host names the plugin may open inside Mirmire, such as `["example.com"]`. Needs the `internet` permission. |
| `api` | The `window.mirmire` version the plugin needs. Leave it out unless you use something new: `mirmire.openSite()` needs `2`; a Big Picture, and `mirmire.games.art()`, need `4`; `mirmire.system` needs `5`; `mirmire.http()` needs `6`; `mirmire.socket()` and `selfSigned` need `7`; `mirmire.games.video()`, and the `spine` and `back` art, need `8`; `mirmire.games.manual()` needs `9`; `mirmire.bigPicture.screenEffect()` needs `10`; `mirmire.bigPicture.sound()` and `pauseMusic()`, and `mirmire.games.download()`, `downloading()` and `cancelDownload()`, need `13` (or call them only where they exist, `mirmire.bigPicture.sound?.('hit')`, and leave `api` as it is). A Mirmire that's too old for a plugin says so instead of offering to install it. |
| `kind` | `"widget"` (the default) or `"bigpicture"`. |
| `category` | For a widget: the heading Mirmire lists it under, 30 characters at most, such as `"Emulators"` or `"Play stats"`. Use one of the catalog's categories above if it fits. A Big Picture has none: it is listed under Big Picture. |

## How it works

- `plugins/` holds each plugin's files.
- `tools/build.py` checks them and builds `dist/index.json` and one ZIP per plugin.
- On every push to `main` (and once a day, for the ports catalog), the **Publish catalog** workflow puts those on the `dist` branch. Mirmire reads `index.json` from there and downloads a plugin's ZIP when a player installs it, checking it against the checksum in the index.

Plugins run in a locked-down web view: they see only their own files and what their permissions name, never the player's files, saves or settings.

### The ports catalog

This repository also publishes `dist/ports.json`: Mirmire's list of **ports**, games rebuilt as Android apps of their
own. It isn't a plugin. Mirmire reads it to fill the Ports console and to know which ROM each port takes.
`tools/build_ports.py` builds it from DroidRecomp's and Recompa's catalogs, each port's repository and No-Intro's lists. The publish
workflow also runs it once a day. Fixes and additions go in `ports/overrides/`: see [ports/README.md](ports/README.md).

## The Mirmire family

| | |
|---|---|
| **[mirmire](https://github.com/Mirmire-Launcher/mirmire)** | The launcher: releases, the user guide and the website |
| **[mirmire-plugins](https://github.com/Mirmire-Launcher/mirmire-plugins)** | This catalog |
| **[mirmire-themes](https://github.com/Mirmire-Launcher/mirmire-themes)** | The catalog of themes and console icon packs |
| **[mirmire-specials](https://github.com/Mirmire-Launcher/mirmire-specials)** | Downloads of Mirmire's own special themes and plugins, such as Homestead and Paper Tiger, whose sources aren't public |
| **[mirmire-dashboard](https://github.com/Mirmire-Launcher/mirmire-dashboard)** | The Home page and its plugins as a light dashboard app, without the games |
| **[mirmire-cartouche](https://github.com/Mirmire-Launcher/mirmire-cartouche)** | The 3D Big Picture, an open-source fork of Cartouche |
