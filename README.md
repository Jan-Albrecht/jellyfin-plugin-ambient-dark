# Ambient Dark

A dark theme plugin for Jellyfin. You pick one accent colour and Ambient Dark derives every colour of the web
interface from it, the logo included. The theme arrives together with the page, so the default theme
never flashes up first. Ambient Dark also brings an avatar gallery for profile pictures and a few extras for the
web interface.

**[Install](#install) · [Settings](#settings) · [Troubleshooting](#troubleshooting) · [Documentation](#documentation) · [Changelog](CHANGELOG.md)**

![Ambient Dark home page with the logo, Glow library tiles and recently added movies](docs/images/home.png)

## Features

- **Theme without a flash.** Ambient Dark adds the theme to Jellyfin's `index.html` while the server sends it,
  so the browser never shows the default theme first. Nothing on disk is changed for that.
- **One accent colour.** Every colour of the theme follows the accent you choose (default `#8080FF`):
  buttons, highlights, tiles, the background glow and the logo. Text on the accent turns white when the
  colour is dark.
- **Look.** Logo and name in the top bar, library tiles and slim tiles for "My Media (small)" in three
  designs (a library with its own picture keeps it, and channels that plugins add, such as a radio, get the
  same tiles), a soft background glow, a sign-in page with the user
  picker above the card, and fewer buttons on detail pages. Each part can be switched off.
- **Three tile designs.** "Glow" shows the library name on a dark panel with a soft glow; "Cinema" shows it
  in big capitals over a drawing for its type: a clapperboard for movies, an old TV set for shows, a vinyl
  record for music, a stack of books, a satellite dish for Live TV, a broadcast tower for channels and
  more; "Light Streak" puts it on a dark panel crossed by a band of light, under a Material icon for its
  type. The settings page has a preview of each in your accent colour.
- **Movie pages.** The poster, the title with its year, runtime, rating and end time as small chips, the
  buttons with a Play button that says what it does, and a panel with three tabs: Playback (version, audio,
  subtitles), Credits and Info (genres, tags, links), under the movie's logo. On windows narrower than 1200px
  and on tablets the panel moves under the poster and the overview; on phones everything stacks in one
  centred column. The TV layout keeps Jellyfin's pages.
- **Show, season and episode pages.** The same layout for a show: its panel opens on "Next up" (the next
  episode to watch), then Credits and Info, with the seasons as a row of posters under it. A season's page
  has a link back to its show above the title and lists its episodes as a grid of cards: thumbnail with a
  play button, name, runtime and rating. An episode's page shows its still in the poster's place, with
  Playback, Credits and Info in the panel and "More from" the season, the cast and the guest stars below.
- **Album pages.** The same layout with the square cover: the title over the artist's name in the accent, with
  the artist's picture, then the chips, buttons and overview, and Credits and Info in the panel. The tracks
  follow as a table under a slim "#" and clock header: number, name, favourite, length and menu. Tracks
  without a number in their tags are counted along the list. On hover the number turns into a play icon
  and the buttons show; a click anywhere on the row plays from that track. The track playing now is in the
  accent, with moving bars in place of its number.
- **Playlist pages.** The same layout and track table, with each track's cover before its name. In a
  playlist you may change, the number turns into Jellyfin's drag handle on hover, so tracks can still be
  dragged into a new order.
- **Artist pages.** The same layout with the artist's photo as a circle with a soft glow in the accent. The
  artist's albums follow as a grid of square covers that fills the page, and the similar artists under "More
  like this" are round too, with their buttons inside the circle.
- **Video player.** Round buttons as on the detail pages, with Jellyfin's own icons: the volume on the left, skip
  back and forward around a big white play button in the middle, the rest on the right, with a "Next track" pill
  where there is room. Narrow windows get two rows. While paused the picture dims and the title (a show's name
  for an episode, with the episode's number and name under it) shows above the controls with the year, runtime,
  rating, end time and overview; it stays when the controls hide. The seek bar fills up as you drag it, and
  Playback Info opened while paused shows its details at once. Skip Intro is a white pill above the controls,
  the up next card at the end of an episode shows the next episode's picture, and the preview over the seek bar
  is a card with the picture, time and chapter. The TV layout keeps Jellyfin's player.
- **Now-playing bar.** The bar at the bottom while music plays floats as glass with the accent line along its
  top: the cover, track and favourite on the left, shuffle, previous, a white play button, next and repeat over
  the seek bar in the middle, lyrics and the volume on the right. On phones it shrinks to the cover, the track
  and the play button, with the progress in a row under them between the time played and the length.
- **Avatar gallery.** Admins upload pictures; users pick one as their profile picture. It becomes a normal
  Jellyfin profile picture, so every Jellyfin app shows it. By default users can only pick gallery
  pictures; their own uploads can be allowed.
- **Web extras.** An A–Z bar that highlights the letter you are at and can jump instead of filter, and
  "no pagination" for every user.
- **English and German.** The settings page, the avatar dialog and the labels Ambient Dark adds to detail
  pages follow the display language each user picks in Jellyfin (Settings → Display). Other languages get
  English.
- **Works offline.** The fonts are built into the plugin; nothing is loaded from Google Fonts or any other
  site.

| Slim tiles for "My Media (small)" | Detail page |
|---|---|
| ![Slim library tiles for My Media (small)](docs/images/my-media-small.png) | ![Detail page of the film Sintel](docs/images/detail-page.png) |
| **Sign-in page** | **Avatar picker** |
| ![Sign-in page](docs/images/sign-in.png) | ![Choose avatar dialog with the starter pictures](docs/images/avatar-picker.png) |

![The same page with four accent colours: the default purple, blue, green and pink](docs/images/accent-colours.png)

<sub>One setting, four looks: the default accent `#8080FF` (top left) and three others. The logo, the lines and the
tiles follow it, like every other colour of the theme.</sub>

![The library tiles in the three designs, from top to bottom: Glow, Cinema and Light Streak](docs/images/tile-designs.png)

<sub>The three tile designs, each with the big "My Media" tiles and the slim "My Media (small)" buttons: Glow (the
default, top), Cinema and Light Streak, as the settings page's preview shows them.</sub>

<sub>The films in the screenshots are *Sintel*, © Blender Foundation | [durian.blender.org](https://durian.blender.org),
and *Big Buck Bunny*, © Blender Foundation | [peach.blender.org](https://peach.blender.org), both licensed under
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Their posters and logo are shown here as they appear in
Jellyfin.</sub>

## Requirements

- **Jellyfin 12.1 or newer.** Ambient Dark is built against Jellyfin 12.1.0 and tested on 12.4, where the
  screenshots come from.
- The theme and the extras apply to the web interface in a browser and to Jellyfin Desktop. Native apps
  (Android TV, Swiftfin and others) keep their own look. Profile pictures from the gallery show in
  every app.

## Install

### From the Ambient Dark repository (recommended)

1. In Jellyfin, open **Dashboard → Plugins → Manage Repositories** and add a repository:
   - Repository Name: `Ambient Dark`
   - Repository URL: `https://raw.githubusercontent.com/Jan-Albrecht/jellyfin-plugin-ambient-dark/main/manifest.json`
2. Back on **Plugins**, choose **Available**, open **Ambient Dark** and click **Install**.
3. Restart Jellyfin.
4. Reload the browser without its cache: Ctrl+Shift+R (Cmd+Shift+R on a Mac).

New versions come through the same repository.

### By hand

Download `ambient-dark_<version>.zip` from [Releases](https://github.com/Jan-Albrecht/jellyfin-plugin-ambient-dark/releases),
unpack it into a new folder in Jellyfin's plugins folder and restart Jellyfin.
[docs/install-plugin.md](docs/install-plugin.md) has the folder for Docker, Linux, Windows and TrueNAS,
and the permissions the folder needs.

## Settings

**Dashboard → Plugins → Ambient Dark → Settings.** After saving, reload the browser with Ctrl+Shift+R.

![Ambient Dark settings page with the status box and the Branding section](docs/images/settings.png)

| Section | What it does |
|---|---|
| Status | Shows whether the theme loads without a flash, whether the client script runs, the version, a link to the theme file and the repository state. If something doesn't work, the reason is shown here. |
| Branding | Logo and name in the top bar (two parts: white and accent) and the accent colour, with a button that resets it to the default `#8080FF`. |
| Look | Sign-in layout, library tiles, slim tiles and their design (Glow, Cinema or Light Streak, with a preview), background glow, hidden detail-page buttons (Download, Instant Mix, Shuffle, Cancel recording; they stay in the ⋮ menu) and the Trailer button. |
| Avatar gallery | Turns the gallery on, allows or blocks users' own uploads, and holds the gallery itself. See [docs/add-avatars.md](docs/add-avatars.md). |
| Extras | A–Z highlight, A–Z jump and no pagination. Web interface and Jellyfin Desktop only. |
| Extra CSS | Your own CSS, added after the theme, so it wins over it. |

## Uninstall

Open **Dashboard → Plugins → Ambient Dark**, click **Uninstall** and restart Jellyfin. Ambient Dark removes what it
added to Jellyfin: the theme block in `index.html` (if it had to write to that file), the `@import` line in
Branding → Custom CSS (if it used one) and its repository entry "Ambient Dark (this server)".

It leaves these in place:

- the gallery pictures, in `plugins/configurations/AmbientDark` inside Jellyfin's data folder; delete that
  folder if you don't need them any more;
- the profile pictures users picked, which are normal Jellyfin profile pictures;
- the "Ambient Dark" repository, if you added it; remove it under Manage Repositories.

## Troubleshooting

- **Nothing changed after installing or saving.** Reload with Ctrl+Shift+R. Browsers keep the old theme in
  their cache.
- **The default theme still flashes up.** Look at "Flash fix" in the status box on the settings page. If it
  says "Not active", the reason is shown below the status box.
- **Detail pages or the player look like Jellyfin's own.** They need the client script: look at "Client
  script" in the status box, which needs the flash fix. In the TV layout Jellyfin's pages and player stay as
  they are on purpose.
- **The plugin page says "An error occurred while getting the plugin details from the repository".** Look
  at "Repository" in the status box; it names the problem and what to do.

## Documentation

- [Installing Ambient Dark](docs/install-plugin.md): from the repository and by hand
- [The avatar gallery](docs/add-avatars.md): adding pictures, groups, the starter set
- [Development](docs/development.md): building, tests, how Ambient Dark works, releases
- [Changelog](CHANGELOG.md)
- [Security policy](SECURITY.md): how to report a security problem

## Licence

Ambient Dark is licensed under the [GNU General Public License v3.0](LICENSE).

The built-in fonts are [Inter](https://github.com/rsms/inter),
[Outfit](https://github.com/Outfitio/Outfit-Fonts) and
[Space Grotesk](https://github.com/floriankarsten/space-grotesk), each under the SIL Open Font License 1.1.
Their licence texts are in [src/Jellyfin.Plugin.AmbientDark/Resources/fonts](src/Jellyfin.Plugin.AmbientDark/Resources/fonts)
and in every release zip.

Ambient Dark is not affiliated with or endorsed by the Jellyfin project.
