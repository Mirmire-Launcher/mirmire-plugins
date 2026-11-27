# Mirmire plugins

The plugins [Mirmire](https://github.com/Mirmire-Launcher/mirmire) lists in **Settings › Plugins › Available plugins**. Each one adds a widget to the Home page. Anyone can add a plugin here with a pull request.

## Plugins

| Plugin | What it does | Can |
|---|---|---|
| [EmuHub catalog](plugins/emuhub) | Browse [EmuHub](https://getemuhub.app/)'s catalog of Android emulators from your Home page. Unofficial. | Use the internet · open getemuhub.app inside Mirmire |

### EmuHub catalog

A widget on your Home page that opens [EmuHub](https://getemuhub.app/)'s catalog of Android emulators full screen, inside Mirmire. Downloads open in your browser.

![The EmuHub widget on Mirmire's Home page](screenshots/emuhub-widget.jpg)

| **Install it from Settings › Plugins** | **The catalog, full screen** |
|---|---|
| ![EmuHub catalog under Available plugins, with an Install button](screenshots/emuhub-install.jpg) | ![EmuHub's catalog open inside Mirmire](screenshots/emuhub-catalog.jpg) |

## Install a plugin

In Mirmire, open **Settings › Plugins**. Under **Available plugins**, pick one and press **Install**. Mirmire shows what the plugin can do before it installs. Then put it on Home: **Edit › Add widget › Plugins**.

## Add your plugin

A plugin is a folder with a `plugin.json` and a small web page. [Make widget plugins](https://github.com/Mirmire-Launcher/mirmire/blob/main/docs/PLUGINS.md) explains the format and the `window.mirmire` API, and [Theme Studio](https://mirmire-launcher.github.io/mirmire/theme-maker/) lets you build and preview one in your browser.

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
5. **Open a pull request** against `main`. Say what the plugin does and why it needs each permission, and add a row to the table above. A screenshot of the widget in `screenshots/` is welcome.

When the pull request is merged, the plugin appears in Mirmire within a few minutes. To update it, change its files, raise `version` in `plugin.json`, and open another pull request. Players who have it see **Update**.

### What a pull request needs

The check on every pull request runs `tools/build.py --check`. It passes when:

- `plugin.json` has an `id`, `name`, `author` and `description`, and names only fields Mirmire knows.
- The folder is named after the `id`: lowercase letters, numbers and dashes.
- `sizes`, `defaultSize` and `permissions` use Mirmire's own values.
- Every file is one a web page uses (HTML, CSS, JavaScript, JSON, images, fonts, sounds, or a README), and the folder is under 20 MB.
- `entry`, and `settings` if you have one, name pages that are in the folder.

A maintainer then reads the plugin. These are the rules:

- **Ask only for the permissions you use.** A plugin that asks for `library` or `achievements` and `internet` must say what it sends and where.
- **No tracking and no ads** of your own. Don't send what a plugin reads about the player anywhere they wouldn't expect.
- **Readable code.** No minified or obfuscated scripts unless they're a known library, named in your pull request.
- **Only what you may share.** Credit art, fonts and sounds, and use another project's name or logo only to say what your plugin connects to, with their agreement, and never as if you were them.
- **`sites` are for a site the plugin is about.** A plugin can open a website full screen inside Mirmire with `mirmire.openSite()`, limited to the hosts in `sites`. Name it plainly in the description.
- **One plugin per pull request**, and change only your own folder, your screenshots and the table above.

### plugin.json fields this catalog adds

These go with the fields in [Make widget plugins](https://github.com/Mirmire-Launcher/mirmire/blob/main/docs/PLUGINS.md):

| Field | Meaning |
|---|---|
| `version` | A whole number. Raise it with every update, so Mirmire offers it to players. |
| `icon` | A square picture of the plugin, shown beside its name: a PNG, JPEG or WebP in its folder, 192×192 pixels and under 256 KB. |
| `sites` | Host names the plugin may open inside Mirmire, such as `["example.com"]`. Needs the `internet` permission. |
| `api` | The `window.mirmire` version the plugin needs. Leave it out unless you use something new: `mirmire.openSite()` needs `2`. |

## How it works

- `plugins/` holds each plugin's files.
- `tools/build.py` checks them and builds `dist/index.json` and one ZIP per plugin.
- On every push to `main`, the **Publish catalog** workflow puts those on the `dist` branch. Mirmire reads `index.json` from there and downloads a plugin's ZIP when a player installs it, checking it against the checksum in the index.

Plugins run in a locked-down web view: they see only their own files and what their permissions name, never the player's files, saves or settings.
