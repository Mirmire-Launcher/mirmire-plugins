# Mirmire plugins

The plugins [Mirmire](https://github.com/Mirmire-Launcher/mirmire) lists in **Settings › Plugins › Available plugins**. Most add a widget to the Home page; a **Big Picture** plugin is a whole Big Picture of its own, picked in **Settings › Layout › Big Picture style**. Anyone can add a plugin here with a pull request.

## Plugins

| Plugin | What it does | Can |
|---|---|---|
| [EmuHub catalog](plugins/emuhub) | Browse [EmuHub](https://getemuhub.app/)'s catalog of Android emulators from your Home page. Unofficial. | Use the internet · open getemuhub.app inside Mirmire |
| [Play Calendar](plugins/play-calendar) | A heatmap of the days you played, with your streaks. | Read your library |
| [Speedrun clock](plugins/speedrun-clock) | The world record for the game you played last, from [speedrun.com](https://www.speedrun.com/). Unofficial. | Read your library · use the internet |
| [Sky Clock](plugins/sky-clock) | A clock over the sky outside, with the forecast for up to three cities. | Use the internet |
| [Game Wall](plugins/game-wall) | **Big Picture.** One wall of covers: every game, your favorites, what you played last, or one console at a time. | Read your library |

### EmuHub catalog

A widget on your Home page that opens [EmuHub](https://getemuhub.app/)'s catalog of Android emulators full screen, inside Mirmire. Downloads open in your browser.

![The EmuHub widget on Mirmire's Home page](screenshots/emuhub-widget.jpg)

| **Install it from Settings › Plugins** | **The catalog, full screen** |
|---|---|
| ![EmuHub catalog under Available plugins, with an Install button](screenshots/emuhub-install.jpg) | ![EmuHub's catalog open inside Mirmire](screenshots/emuhub-catalog.jpg) |

### Play Calendar

A heatmap of the days you played: half a year on the wide and medium sizes, a whole year on the large one, with your current streak, best streak and hours this year. Mirmire tells plugins each game's last-played time and total play time, so the calendar keeps its own diary from the day you install it. It reads only your library, and stays on your device. Press A to open the game you played last.

![Play Calendar at each size](screenshots/play-calendar.jpg)

### Speedrun clock

The world record for the game you're playing, or played last, with the next two runs and how many record runs your own play time adds up to. Press A to step through the game's categories. It sends only the game's title to speedrun.com, and keeps the records for 12 hours. Unofficial.

![Speedrun clock at each size](screenshots/speedrun-clock.jpg)

### Sky Clock

A clock drawn over the sky outside: the sun or moon crosses it, and clouds, rain, snow, fog and storms follow the weather. The bigger sizes add the next hours and the next three days. Add up to three cities in its options, each with its own time, and press A to switch. Prefer your theme's colors to the sky? That's in the options too. Weather from [Open-Meteo](https://open-meteo.com/); only the cities you add are sent to it.

![Sky Clock at each size](screenshots/sky-clock.jpg)

### Game Wall

A Big Picture made of one thing: a wall of your covers. **L1** and **R1** step through the lists along the top (all games, recent, favorites, then each console), the D-pad moves, **L2** and **R2** jump four rows, **A** plays, **Y** opens the game's page, **X** marks a favorite and **Select** searches. **B** goes back to the top, then to All games. By touch, tap a cover to select it and again to play, and **☰ Menu** for Mirmire's menu. Games that aren't on the device yet are dimmed. It reads only your library, asks Mirmire for the covers (so it needs no internet permission), and nothing leaves your device.

It's also the example to start from when you make a Big Picture of your own: one file, [plugins/game-wall/index.html](plugins/game-wall/index.html), with comments.

## Install a plugin

In Mirmire, open **Settings › Plugins**. Under **Available plugins**, pick one and press **Install**. Mirmire shows what the plugin can do before it installs. Then put a widget on Home with **Edit › Add widget › Plugins**, or choose a Big Picture in **Settings › Layout › Big Picture style** and turn on **Big Picture**.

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
5. **Open a pull request** against `main`. Say what the plugin does and why it needs each permission, and add a row to the table above. A screenshot of the widget or Big Picture in `screenshots/` is welcome.

When the pull request is merged, the plugin appears in Mirmire within a few minutes. To update it, change its files, raise `version` in `plugin.json`, and open another pull request. Players who have it see **Update**.

### What a pull request needs

The check on every pull request runs `tools/build.py --check`. It passes when:

- `plugin.json` has an `id`, `name`, `author` and `description`, and names only fields Mirmire knows.
- The folder is named after the `id`: lowercase letters, numbers and dashes.
- `sizes`, `defaultSize`, `permissions` and `kind` use Mirmire's own values. A Big Picture (`"kind": "bigpicture"`) has `"api": 4` or more and no `sizes`.
- Every file is one a web page uses (HTML, CSS, JavaScript, JSON, images, fonts, sounds, or a README), and the folder is under 20 MB.
- `entry`, and `settings` if you have one, name pages that are in the folder.

A maintainer then reads the plugin. These are the rules:

- **Ask only for the permissions you use.** A plugin that asks for `library` or `achievements` and `internet` must say what it sends and where.
- **No tracking and no ads** of your own. Don't send what a plugin reads about the player anywhere they wouldn't expect.
- **Readable code.** No minified or obfuscated scripts unless they're a known library, named in your pull request.
- **Only what you may share.** Credit art, fonts and sounds, and use another project's name or logo only to say what your plugin connects to, with their agreement, and never as if you were them.
- **`sites` are for a site the plugin is about.** A plugin can open a website full screen inside Mirmire with `mirmire.openSite()`, limited to the hosts in `sites`. Name it plainly in the description.
- **A Big Picture leaves the way out alone.** Start and L3 are Mirmire's, and B must reach Mirmire from your first screen: call `preventDefault()` on B only when it took the player back somewhere. It works with a controller alone, and stays quick with a library of thousands of games.
- **One plugin per pull request**, and change only your own folder, your screenshots and the table above.

### plugin.json fields this catalog adds

These go with the fields in [Make plugins](https://github.com/Mirmire-Launcher/mirmire/blob/main/docs/PLUGINS.md):

| Field | Meaning |
|---|---|
| `version` | A whole number. Raise it with every update, so Mirmire offers it to players. |
| `icon` | A square picture of the plugin, shown beside its name: a PNG, JPEG or WebP in its folder, 192×192 pixels and under 256 KB. |
| `sites` | Host names the plugin may open inside Mirmire, such as `["example.com"]`. Needs the `internet` permission. |
| `api` | The `window.mirmire` version the plugin needs. Leave it out unless you use something new: `mirmire.openSite()` needs `2`; a Big Picture, and `mirmire.games.art()`, need `4`. A Mirmire that's too old for a plugin says so instead of offering to install it. |
| `kind` | `"widget"` (the default) or `"bigpicture"`. |

## How it works

- `plugins/` holds each plugin's files.
- `tools/build.py` checks them and builds `dist/index.json` and one ZIP per plugin.
- On every push to `main`, the **Publish catalog** workflow puts those on the `dist` branch. Mirmire reads `index.json` from there and downloads a plugin's ZIP when a player installs it, checking it against the checksum in the index.

Plugins run in a locked-down web view: they see only their own files and what their permissions name, never the player's files, saves or settings.
