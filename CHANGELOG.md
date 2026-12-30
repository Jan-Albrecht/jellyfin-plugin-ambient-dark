# Changelog

One section per released version. When a version is released, its section becomes the changelog Jellyfin
shows on the plugin page under "Revision History", so write it for people who use the plugin.

## 1.4.0.0

- **New settings page.** Every setting is a row with a short name, a one-line hint and a switch; a click
  anywhere on the row turns it on or off. Extra CSS moved into the Extras section.
- **Accent colour presets.** Pick one of six colours (violet, the default, cyan, teal, amber, orange and red)
  or "Custom" for any colour of your own. The tile design is now three buttons: Glow, Cinema and Light Streak.
- **Preview before saving.** Under the Branding settings, a preview shows your library tiles and a sample of
  buttons, a card and a playing track in the chosen colour and design.
- **Background glow, live.** Switching the background glow or picking another colour shows the result on the
  page behind the settings at once. Leave the page without saving, and the saved look comes back.
- **The paused info grows with the screen.** The title, details and overview shown while a video is paused
  take 40% of the width on screens from 1920px up, instead of a fixed size. On phones the details make room
  before the title gets cut off, and on a phone held upright the overview shows under the title.
- The "Next track" button in the video player no longer shows on the last item of what is playing (the
  show's last episode, or the season's last when you played a season), where it did nothing.
- The settings page's texts are shorter, in English and German.

## 1.3.0.0

- **New music pages.** Album, playlist and artist pages get the layout of the other detail pages. An album
  shows its square cover, the title over the artist's name with the artist's picture, Credits and Info in the
  panel, and its tracks as a list under a "#" and clock header: number, name, favourite, length and menu.
  Tracks without a number in their tags are numbered in order. Pointing at a track turns its number into a
  play icon, and a click anywhere on the row plays from that track. The track playing now is in the accent
  colour, with moving bars in place of its number.
- A playlist lists its tracks the same way, with each track's cover before its name. In a playlist you may
  change, tracks can still be dragged into a new order.
- An artist's page shows the photo as a circle with a soft glow in the accent colour and the albums as a grid
  of covers that fills the page. The similar artists under "More like this" are circles too.
- **New now-playing bar.** The bar at the bottom while music plays floats as glass with an accent line along
  its top: the cover, track and favourite on the left, shuffle, previous, a big play button, next and repeat
  over the seek bar in the middle, lyrics and the volume on the right. On phones it shows the cover, the track
  and the play button, with the progress between the time played and the length in a row under them.
- **In the video player,** Skip Intro is a white button above the controls, the Up Next card at the end of an
  episode has a new look and shows the next episode's picture, and the preview over the seek bar shows the
  picture, time and chapter as a card.
- **German.** The theme's own texts, such as the settings page, the detail panel's tabs and the avatar
  dialog, now follow the language Jellyfin is shown in. Error messages on the settings page do too. English
  and German are included; other languages show English.
- Channels that plugins add (a radio, for example) look like your libraries on "My Media". Every library type
  gets its own picture in the Cinema design and its own icon in Light Streak: music, music videos, home videos
  and photos, books, collections, playlists, Live TV, folders and mixed libraries.
- Playback Info opened while a video is paused now shows its details in Jellyfin Desktop too.
- The TV layout keeps Jellyfin's music pages and now-playing bar.

## 1.2.0.1

- The video player's buttons no longer stay in a row on the left about every second or third time a video
  starts. The player now always gets its layout, and the paused info and dimming show every time.

## 1.2.0.0

- **New detail pages.** Movie, show, season and episode pages get a new layout: the title logo in the
  backdrop band, a larger poster (an episode's still) next to the title, small chips for the year, runtime,
  rating and end time, the buttons and the overview. Beside them a panel with tabs: Playback (version,
  audio, subtitles), Credits and Info (genres, tags, links); a show also gets Next up with its next episode.
  The panel keeps the size of its tallest tab, so nothing jumps when you switch tabs. On windows narrower
  than 1200px and on tablets the panel moves under the poster and the overview; on phones everything stacks
  in one centred column.
- A show lists its seasons as posters under the details, a season its episodes as cards. Cast, "More like
  this" and the other rows under the details end at the edges of the page's column, also while you scroll
  them. "Show more" under the overview appears whenever the text is cut off.
- **New video player.** Round buttons with Jellyfin's own icons: the volume on the left, skip back and
  forward around a big play button in the middle, the rest on the right, with a "Next track" button where
  there is room. Narrow windows get two rows, and the back button is bigger. While paused the picture dims
  and the title shows above the controls (a show's name for an episode, with its number and name under it)
  with the year, runtime, rating, end time and overview; it stays when the controls hide.
- Dragging the seek bar or the volume no longer stops after a short way, and the seek bar fills up as you
  drag, not only when you let go.
- Playback Info opened while the video is paused shows its details at once instead of an empty box.
- Entries in menus (subtitles, audio, settings, casting, SyncPlay) no longer make the menu change width when
  you point at them.
- Detail pages and the player react faster: the theme does much less work on each change, which helps on
  slower devices.
- The new detail pages and player need the flash fix to be active, as it is in a normal setup; without it
  Jellyfin's pages stay as they are. The TV layout keeps Jellyfin's pages and player.

## 1.1.0.0

- **Two more library tile designs.** "Cinema" shows the library name in big capitals over a clapperboard
  (movie libraries) or an old TV set (show libraries), with slim "My Media (small)" buttons that have
  Jellyfin's library icon and an arrow. "Light Streak" shows a dark panel crossed by a band of light, with
  Jellyfin's movie or TV icon above the library name on the big tiles; the slim buttons get the same light
  and Jellyfin's library icon in a small box. Choose between Glow (still the default), Cinema and Light
  Streak under Look on the settings page, which shows a preview in your accent colour before you save.
- With Cinema and Light Streak, a library name too long for its tile is set smaller instead of breaking
  inside a word. This needs the flash fix to be active, as it is in a normal setup.
- When the system asks for reduced motion, library tiles no longer lift on hover or keyboard focus. Before,
  some Glow tiles still did.

## 1.0.0.0

First public release.

- **Install and update from Jellyfin's plugin catalogue:** add the repository from the README once.
- **Theme** for the web interface and Jellyfin Desktop, loaded together with the page, so the default theme
  never flashes first. Fonts are built in; nothing is loaded from the internet.
- **One accent colour** (default `#8080FF`) restyles every colour of the theme, including the logo. A button
  on the settings page resets it to the default.
- **Look:** logo and name in the top bar, Glow library tiles (a library's own picture is kept), slim tiles
  for "My Media (small)", ambient background glow, sign-in page with the user picker above the card,
  fewer buttons on detail pages, extra CSS.
- **Avatar gallery:** admins upload pictures, grouped by file name; users pick one as their profile picture,
  which then shows in every Jellyfin app. Own uploads can be switched off.
- **Web extras:** A–Z bar that highlights the current letter and can jump instead of filter; no pagination.
- An Ambient Dark installed by hand lists itself in a repository on the server, so its plugin page shows no
  repository warning. Once the Ambient Dark repository is added, that entry steps aside.
