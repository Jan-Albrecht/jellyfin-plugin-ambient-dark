# Ambient Dark features

Everything Ambient Dark changes, with pictures. For installing, see [install-plugin.md](install-plugin.md); for
the short overview, the [README](../README.md).

Ambient Dark themes the web interface in a browser and Jellyfin Desktop. In the TV layout Jellyfin's own pages
and players stay as they are, on purpose.

- [The theme](#the-theme)
- [Library tiles](#library-tiles)
- [Detail pages](#detail-pages)
- [Music pages](#music-pages)
- [Video player](#video-player)
- [Now-playing bar](#now-playing-bar)
- [Avatar gallery](#avatar-gallery)
- [Extras](#extras)
- [Settings](#settings)

## The theme

- **No flash.** Ambient Dark adds the theme to Jellyfin's `index.html` while the server sends it, so the
  browser never shows the default theme first. Nothing on disk is changed for that.
- **One accent colour.** Pick one of six colours (violet `#8080FF` is the default, then cyan, teal, amber,
  orange and red) or any colour of your own. Every colour follows it: buttons, highlights, tiles, the background glow and the
  logo. Text on the accent turns white when the colour is dark.
- **Top bar.** Your logo and a two-part name (white and accent).
- **Background glow.** A soft glow in the accent behind the pages.
- **Sign-in page.** The user picker sits above the sign-in card.
- **Fewer buttons on detail pages.** Download, Instant Mix, Shuffle, Cancel recording and the Trailer
  button can be hidden; they stay in the ⋮ menu.

Each part can be switched off on the settings page.

![The same page in four of the preset colours: violet (the default), amber, teal and red](images/accent-colours.png)

<sub>One setting, four looks: the default violet `#8080FF` (top left), amber (top right), teal and red.</sub>

<img src="images/sign-in.png" alt="Sign-in page with the user picker above the sign-in buttons, in red" width="700">

## Library tiles

The libraries on the home page get tiles in one of three designs, both as big "My Media" tiles and as slim
buttons for "My Media (small)":

- **Glow:** the library name on a dark panel with a soft glow. The default.
- **Cinema:** the name in big capitals over a drawing for the library's type: a clapperboard for movies, an
  old TV set for shows, a vinyl record for music, a stack of books, a satellite dish for Live TV, a
  broadcast tower for channels and more.
- **Light Streak:** the name on a dark panel crossed by a band of light, under a Material icon for the
  type.

A library with its own picture keeps it. Channels that plugins add, such as a radio, get the same tiles.
The settings page shows a preview of each design in your accent colour.

![The library tiles in the three designs, from top to bottom: Glow, Cinema and Light Streak](images/tile-designs.png)

<sub>Glow (top), Cinema and Light Streak on the home page, in the default violet.</sub>

![Slim library tiles for My Media (small) in the three designs, from top to bottom: Glow, Cinema and Light Streak](images/my-media-small.png)

## Detail pages

Movies, shows, seasons and episodes share one layout:

- the poster, with the title (or the title's logo) beside it;
- year, runtime, rating and end time as small chips;
- the buttons, with a Play button that says what it does, and the overview;
- a panel with tabs: Playback (version, audio, subtitles), Credits and Info (genres, tags, links).

The panel keeps the size of its tallest tab, so nothing jumps when you switch tabs. On windows narrower than
1200px and on tablets the panel moves under the poster and the overview; on phones everything stacks in one
centred column.

What each kind adds:

- **Show:** the panel opens on "Next up", the next episode to watch. The seasons follow as a row of posters.
- **Season:** a link back to the show above the title, and the episodes as a grid of cards with a
  thumbnail, play button, name, runtime and rating.
- **Episode:** its still in the poster's place, and "More from" the season, the cast and the guest stars
  below.

![Movie detail page with the poster, chips, buttons and the panel](images/detail-page.png)

![Season page with the poster, the buttons and the episode cards](images/season-page.png)

<sub>“Caminandes” by the Blender Foundation, Creative Commons Attribution (CC BY).</sub>

## Music pages

Albums, playlists and artists use the same layout.

- **Album:** the square cover, the title over the artist's name in the accent with the artist's picture,
  and Credits and Info in the panel. The tracks follow as a table under a slim "#" and clock header:
  number, name, favourite, length and menu.
  - Tracks without a number in their tags are numbered in order.
  - On hover the number turns into a play icon; a click anywhere on the row plays from that track.
  - The track playing now is in the accent, with moving bars in place of its number.
- **Playlist:** the same track table, with each track's cover before its name. In a playlist you may
  change, the number turns into Jellyfin's drag handle on hover, so tracks can still be dragged into a new
  order.
- **Artist:** the photo as a circle with a soft glow in the accent. The albums follow as a grid of square
  covers that fills the page; the similar artists under "More like this" are round too, with their
  buttons inside the circle.

## Video player

- Round buttons with Jellyfin's own icons: the volume on the left, skip back and forward around a big white
  play button in the middle, the rest on the right, with a "Next track" pill where there is room. Narrow
  windows get two rows.
- **While paused** the picture dims and the title shows above the controls, with the year, runtime, rating,
  end time and overview. For an episode that is the show's name, with the episode's number and name under
  it. It stays when the controls hide.
- **Seek bar:** it fills up as you drag it. The preview over it is a card with the picture, the time and the
  chapter.
- **Skip Intro** is a white pill above the controls.
- **Up next:** the card at the end of an episode shows the next episode's picture.
- Playback Info opened while paused shows its details at once.

![Video player, paused, with the title and overview above the controls](images/player-paused.jpg)

<img src="images/player-paused-phone.png" alt="The paused video player on a phone held sideways: the title and chips above the controls" width="600">

<sub>On a phone held sideways there is no room for the overview; held upright it shows under the title.</sub>

![The up next card with the next episode's picture, over the paused player](images/up-next.jpg)

<sub>“Big Buck Bunny” and “Caminandes” by the Blender Foundation, Creative Commons Attribution (CC BY).</sub>

## Now-playing bar

The bar at the bottom while music plays floats as glass, with the accent line along its top:

- on the left the cover, the track and the favourite button;
- in the middle shuffle, previous, a white play button, next and repeat over the seek bar;
- on the right lyrics and the volume.

On phones it shrinks to the cover, the track and the play button, with the progress in a row under them,
between the time played and the length.

## Avatar gallery

Admins upload pictures; users pick one as their profile picture. It becomes a normal Jellyfin profile
picture, so every Jellyfin app shows it. By default users can only pick gallery pictures; their own uploads
can be allowed. [add-avatars.md](add-avatars.md) explains adding pictures, groups and the starter set.

<img src="images/avatar-picker.png" alt="Choose avatar dialog with the starter pictures" width="480">

## Extras

- **A–Z bar:** highlights the letter you are at, and can jump to it instead of filtering.
- **No pagination** for every user.
- **English and German.** The settings page, the avatar dialog and the labels Ambient Dark adds to detail
  pages follow the display language each user picks in Jellyfin (Settings → Display). Other languages get
  English.
- **Works offline.** The fonts are built into the plugin; nothing is loaded from Google Fonts or any other
  site.

## Settings

**Dashboard → Plugins → Ambient Dark → Settings.** Each setting is one row: its name and a one-line hint on the
left, the switch or control on the right. After saving, reload the browser with Ctrl+Shift+R.

| Section | What it does |
|---|---|
| Status | Shows whether the theme loads without a flash, whether the client script runs, the version, a link to the theme file and the repository state. If something doesn't work, the reason is shown here. |
| Branding | Logo and name in the top bar (two parts: white and accent), the accent colour (six swatches: violet `#8080FF`, the default, cyan, teal, amber, orange and red, plus "Custom", which opens the browser's colour picker for any colour) and the tile design (Glow, Cinema or Light Streak). Under them a preview shows the tiles and a sample of buttons, a card and a playing track in the chosen colour and design, before you save. |
| Look | Sign-in layout, library tiles, slim tiles, background glow, hidden detail-page buttons and the Trailer button. The background glow switch shows its effect on the page behind the settings at once, in the chosen colour; leaving without saving brings the saved look back. |
| Avatar gallery | Turns the gallery on, allows or blocks users' own uploads, and holds the gallery itself. |
| Extras | A–Z highlight, A–Z jump, no pagination and Extra CSS: your own CSS, added after the theme, so it wins over it. |

<img src="images/settings.png" alt="Ambient Dark settings page with the status and the Branding section: the rows for logo, colour and tile design above the preview of the tiles and the sample" width="480">

<sub>The films in the screenshots are *Sintel*, © Blender Foundation | [durian.blender.org](https://durian.blender.org),
and *Big Buck Bunny*, © Blender Foundation | [peach.blender.org](https://peach.blender.org), both licensed under
[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Their posters and logo are shown here as they appear in
Jellyfin.</sub>
