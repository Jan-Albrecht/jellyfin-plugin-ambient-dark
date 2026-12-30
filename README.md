# Ambient Dark

A dark theme plugin for Jellyfin. Pick one accent colour, and Ambient Dark colours the whole web interface
with it: tiles, detail pages, the players and even the logo.

**[Features](docs/features.md) · [Install](#install) · [Help](#help) · [Changelog](CHANGELOG.md)**

![Ambient Dark home page with the logo, library tiles in the Light Streak design and recently added movies](docs/images/home.png)

## Highlights

- **One accent colour** that every part of the theme follows.
- **No flash** of Jellyfin's default theme while the page loads.
- **Library tiles** in three designs: Glow, Cinema and Light Streak.
- **New detail pages** for movies, shows, seasons and episodes.
- **Music pages** for albums, playlists and artists, with a floating now-playing bar.
- **A new video player** with round buttons and an info view while paused.
- **Avatar gallery:** users pick a profile picture that every Jellyfin app shows.
- **English and German**, and no fonts or files loaded from other sites.

**→ [All features, with pictures](docs/features.md)**

## Requirements

- Jellyfin 12.1 or newer (tested on 12.4).
- The theme applies to the web interface in a browser and to Jellyfin Desktop. Native apps (Android TV,
  Swiftfin and others) keep their own look; profile pictures from the gallery show in every app.

## Install

1. In Jellyfin, open **Dashboard → Plugins → Manage Repositories** and add a repository:
   - Repository Name: `Ambient Dark`
   - Repository URL: `https://raw.githubusercontent.com/Jan-Albrecht/jellyfin-plugin-ambient-dark/main/manifest.json`
2. Back on **Plugins**, choose **Available**, open **Ambient Dark** and click **Install**.
3. Restart Jellyfin.
4. Reload the browser without its cache: Ctrl+Shift+R (Cmd+Shift+R on a Mac).

New versions come through the same repository. To install by hand, or to uninstall, see
[docs/install-plugin.md](docs/install-plugin.md).

The settings are under **Dashboard → Plugins → Ambient Dark → Settings**;
[docs/features.md](docs/features.md#settings) explains each section.

## Help

- **Nothing changed after installing or saving.** Reload with Ctrl+Shift+R; browsers keep the old theme in
  their cache.
- **Something doesn't work.** Open the settings page: the status box at the top shows whether the theme, the
  client script and the repository work, and if not, why.
- **Detail pages or the player look like Jellyfin's own.** They need the client script (see the status box).
  In the TV layout Jellyfin's pages and player stay as they are, on purpose.
- **"An error occurred while getting the plugin details from the repository".** Look at "Repository" in
  the status box; it names the problem and what to do.

## Documentation

- [Features](docs/features.md): everything Ambient Dark changes, and the settings
- [Installing and uninstalling](docs/install-plugin.md): from the repository and by hand
- [The avatar gallery](docs/add-avatars.md): adding pictures, groups, the starter set
- [Development](docs/development.md): building, tests, how Ambient Dark works, releases
- [Changelog](CHANGELOG.md) · [Security policy](SECURITY.md)

## Licence

Ambient Dark is licensed under the [GNU General Public License v3.0](LICENSE). It is not affiliated with or
endorsed by the Jellyfin project.

The built-in fonts are [Inter](https://github.com/rsms/inter),
[Outfit](https://github.com/Outfitio/Outfit-Fonts) and
[Space Grotesk](https://github.com/floriankarsten/space-grotesk), each under the SIL Open Font License 1.1.
Their licence texts are in [src/Jellyfin.Plugin.AmbientDark/Resources/fonts](src/Jellyfin.Plugin.AmbientDark/Resources/fonts)
and in every release zip.

<sub>The films in the screenshot are *Sintel*, © Blender Foundation | [durian.blender.org](https://durian.blender.org),
and *Big Buck Bunny*, © Blender Foundation | [peach.blender.org](https://peach.blender.org), both licensed under
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).</sub>
