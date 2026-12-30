# Development

How to build and test Ambient Dark, how it works inside, and how a release is made.

## Requirements

| Tool | Used for |
|---|---|
| .NET SDK 10 (`global.json` asks for 10.0.100 or a later feature band) | Plugin and C# tests |
| Node.js 22 or newer (tested with 24) | JS tests and `tools/update-manifest.mjs` |
| PowerShell (Windows PowerShell 5.1 or PowerShell 7) | `build.ps1`, `render-assets.ps1` |
| Microsoft Edge | Only `render-assets.ps1`, to render the starter avatars |

## Build and test

```powershell
.\build.ps1 -Version 1.2.0.0              # tests, build, artifacts\ambient-dark_1.2.0.0.zip
.\build.ps1 -Version 1.2.0.0 -SkipTests   # build and zip only
```

The script runs the C# and JS tests, builds the plugin in Release, writes `meta.json` and zips the dll,
`meta.json`, the plugin picture and the font licences to `artifacts\ambient-dark_<version>.zip`. The version always
has four parts.

The tests on their own:

```powershell
dotnet test --solution Jellyfin.Plugin.AmbientDark.slnx
dotnet test --solution Jellyfin.Plugin.AmbientDark.slnx --coverage --coverage-output-format cobertura   # with coverage

cd tests\js
npm ci
npm test        # node --test, with coverage for src/**/*.js and tools/**/*.mjs
```

GitHub Actions runs `build.ps1` (tests, Release build, zip) on every push to `main` and every pull request:
`.github/workflows/ci.yml`.

To try a build on a server, install the zip by hand as described in [install-plugin.md](install-plugin.md#by-hand)
and reload the browser with Ctrl+Shift+R.

## Project layout

```text
.github/workflows/          ci.yml (tests and build on every push), release.yml (release on a version tag)
.github/dependabot.yml      monthly update pull requests for the actions and the test packages
assets/                     plugin picture, starter avatars (PNG) and their SVG sources
docs/                       this documentation
src/Jellyfin.Plugin.AmbientDark/
  Api/                      HTTP endpoints, the filter that blocks users' own uploads
  Avatars/                  avatar gallery: storage, groups, format check, applying a picture
  Configuration/            settings, the settings page (configPage.html + configPage.js)
  Injection/                how the theme gets into the web interface
  Repository/               the plugin's own repository entry and manifest
  Resources/css/            the theme, one file per section, numbered in load order
  Resources/fonts/          built-in fonts (woff2) and their licences
  Resources/img/            the Ambient Dark icon
  Resources/js/ambient-dark.js    client script: avatar picker, A–Z bar, no pagination, tile names, detail panel
  Resources/strings/        texts of the client script and the settings page, one JSON file per language
  Services/                 theme assembly, colours, fonts, caching
  Plugin.cs                 plugin entry point; uninstall clean-up
  PluginServiceRegistrator.cs
tests/
  Jellyfin.Plugin.AmbientDark.Tests/   C# tests (xUnit v3, Moq)
  js/                             JS tests (node --test, jsdom)
tools/update-manifest.mjs   adds a released version to manifest.json
tools/light-streak/         builds the Light Streak tile sections from their templates and SVGs
tools/detail-pages/         builds the detail page layout section from its template and DETAIL_PAGE_KINDS
build.ps1                   test, build, package, release
render-assets.ps1           plugin picture and starter avatars
plugin-info.json            name, owner, description and addresses of the plugin
manifest.json               the plugin repository Jellyfin reads
CHANGELOG.md                one section per version
```

## How Ambient Dark works

### The theme

The theme is assembled from the CSS files in `Resources/css`. `ThemeBuilder` joins the sections that the
settings switch on, writes the accent colours at the top as custom properties and puts the Extra CSS last.
`ThemeColours` and `AccentPalette` derive every colour from the accent; the sections use the colours only by
name. The result is cached until the settings or the libraries with their own picture change, and is served
at `/AmbientDark/theme.css` with an ETag.

The fonts are embedded in the dll and served from `/AmbientDark/fonts/<file>`. `FontCatalog` only serves the
files it knows.

Keep `:not()` out of `:has()`. With one inside, Chromium checks the rule again after nearly every change to the
page, and the header rules that asked `body:has(#videoOsdPage:not(.hide))` made each style update of the web
client many times slower: 0.7 ms instead of 0.006 ms on the home page. Ask for the positive class instead
(`:has(.detailLogo):not(:has(.detailLogo.hide))`), use a class Jellyfin sets anyway (`html.transparentDocument`
while its video player shows), or let the client script write an attribute (`data-ambientdark-kind`).

The library tiles come in designs (`LibraryTileDesigns`): each has its own pair of sections, `08-library-tiles*.css`
for "My Media" and `09-small-tiles*.css` for "My Media (small)", and the setting `LibraryTileDesign` picks the
pair. A new design needs both files, an entry in `LibraryTileDesigns` and in `ThemeBuilder.Sections` (marked
`InTilePreview`), and an option in the settings page's list. A design with names big enough to need fitting
also goes into `LibraryTileDesigns.WithFittedNames` and the client script's `TILE_NAME_FITS`. Every library
rule without a `data-collectiontype` needs a channel twin, `.card[data-type="Channel"]` (with
`:has(.defaultCardBackground)` in place of the own-cover check), so that channels from plugins look like
libraries; `LibraryTileDesignTests.Channels_GetTheLibraryRulesExceptTheArt` checks it. Tile sections use
only the embedded fonts (`LibraryTileDesignTests.TileSections_UseOnlyEmbeddedFonts`). The preview on the settings page asks
`/AmbientDark/tile-preview.css` for the header and the tile sections of the chosen design and accent
(`ThemeBuilder.BuildTilePreview`) and shows them in a frame with Jellyfin's tile markup.

The two Light Streak sections are generated: their band of light and their icons are SVGs written into the
CSS as data URIs, too long to edit by hand. Change the templates in `tools/light-streak/templates/` or the SVGs
in `tools/light-streak/svg/`, then run `node tools/light-streak/build-css.mjs`. An icon placeholder names its file:
`ICON_MUSIC_NOTE_2` in a template is `svg/material-music-note-2.svg`, so a new icon needs only its SVG (the Material
path with `fill='#{{AMBIENTDARK_HEX_ACCENT_LIGHT}}'`) and its placeholder. `tests/js/light-streak.test.mjs` fails
while the sections in `Resources/css` differ from what the script builds.

### Loading without a flash

`InjectionCoordinator` picks the best of three ways to get the theme into the page and removes whatever the
others left behind:

1. **Serve time** (normal case). `IndexHtmlStartupFilter` puts `IndexHtmlMiddleware` in front of Jellyfin's
   pipeline. The middleware inserts a block with the theme `<link>` and the client script before
   `</head>` while `index.html` is sent. Nothing is written to disk.
2. **Rewriting `index.html`** in Jellyfin's web folder, between two markers. Used if serve-time injection
   isn't available. Fails on read-only web folders, which are common in containers.
3. **`@import` in Branding → Custom CSS.** The theme loads after the default theme, so it flashes up
   briefly, and the client script doesn't run.

`WebInjector` applies the choice once the web server runs and again whenever the settings are saved. The
status box on the settings page shows the mode and why the better ones weren't used. On uninstall,
`Plugin.OnUninstalling` removes the `index.html` block and the `@import`.

### The client script

`Resources/js/ambient-dark.js` adds the "Choose avatar" button and dialog, the A–Z highlight and jump, and "no
pagination". With the Cinema and Light Streak tiles (`LibraryTileDesigns.WithFittedNames`) it also fits their
names: CSS can't measure text, so the script measures each name in the design's font (`TILE_NAME_FITS`, which
`tests/js/shared-rules.test.mjs` compares with the CSS) and sets `--ambientdark-name-scale` on tiles whose name
would not fit at full size. It reads its settings, the tile design among them, from `/AmbientDark/client-config`.
It loads whenever the flash fix is active, because the detail panel and the player need it and have no switch.

On the detail page of a movie, a show, a season, an episode, an album, a playlist or an artist in the desktop and
mobile layouts
(`PANEL_LAYOUTS`; the TV layout keeps Jellyfin's page), the script gathers Jellyfin's next episode
(`.nextUpSection`), track pickers (`.trackSelections`), credits (`.itemDetailsGroup`), tags and external links
into an `<aside class="ambientdark-detail-panel">` with up to four tabs: Next up, Playback, Credits and Info. A
tab shows only when its parts have content, so a movie and an episode get Playback, Credits and Info, a show
Next up, Credits and Info, a season and an album Credits and Info, and an artist Info (a playlist usually none, and no
panel). With a single tab the script hides the tab
bar.
Jellyfin fills Next up later than the rest; it becomes the shown tab then, unless the user has picked one.
`12-detail-layout.css` lays the page out as a grid (poster, info, panel, then the seasons or episodes), phones
first: one column below 600px, the poster in its own column and the panel under poster and info from 600px, the
panel on the right from 1200px. It shows each tab its share of the parts. Jellyfin draws the poster twice, in a container for the desktop layout and one inside `.infoWrapper` for
the mobile layout, and hides the other; the wrappers get `display: contents`, so whichever is visible becomes the
grid's poster cell. Jellyfin's item page looks these parts up by class anywhere in the
page (`page.querySelector('.itemTags')`), so it keeps filling them after the move; `.itemDetailsGroup` holds one
block per kind in a fixed order, the genres last, which the Info tab takes.

Jellyfin marks no item type in the page, so the script tells the kinds apart by what Jellyfin draws before its
later requests return (`DETAIL_PAGE_KINDS` in `ambient-dark.js`):

- a movie: an end time, no series or artist name above the title, and no playlist items (a playlist of videos
  shows an end time too);
- a show: the shown title of the children list ("Seasons"; Jellyfin shows it only for a show) and no name above
  the title;
- a season: the children list with the extra bottom padding Jellyfin gives seasons and albums, and the series
  link above the title;
- an episode: the link to its season in the title line ("Season 1 - 1. Pilot");
- an album: the children list with that extra padding, and the album artists above the title (Jellyfin's
  `.musicParentName`, which a song's page has too, but without the children list);
- a playlist: the extra bottom padding Jellyfin's playlist viewer gives the list's content (`#childrenContent`;
  a season and an album have it on the whole section), and no name above the title;
- an artist: the rows Jellyfin's `scripts/itemsByName` writes into `#childrenContent` (one `.verticalSection` per
  item type, `data-type` naming it; the books row is written on every such page and hidden when empty), a shown
  Instant Mix button, and no row of artists. Those rows are on a person's, a genre's, a studio's and a music
  genre's page too; of these only a music genre's offers Instant Mix, and it gets a row of artists when the genre
  has any, which an artist's page never has. A music genre's page without that row would be taken for an
  artist's. Jellyfin 12 writes no songs row on an artist's page, so it has no track table.

An episode without a season number has no such link and keeps Jellyfin's page, and so does an album without
album artists. The script writes the kind into
the page's `data-ambientdark-kind` (`PAGE_KIND_ATTRIBUTE`) each time the page changes, and removes it while the
page shows none. `tools/detail-pages/build-css.mjs` builds `Resources/css/12-detail-layout.css` from
`tools/detail-pages/templates/12-detail-layout.css`: it replaces `DETAIL_PAGE` (every kind), `POSTER_PAGE`
(every kind with a poster or cover, so all but the episode), `TRACK_PAGE` (album and playlist, whose items are a
track table) and `MOVIE_PAGE`, `SERIES_PAGE`, `SEASON_PAGE`, `EPISODE_PAGE`, `ALBUM_PAGE`, `PLAYLIST_PAGE` and
`ARTIST_PAGE` with
selectors of that attribute. They are all equally specific, so of two rules for the same
element the later one wins. Telling the kinds apart in the CSS itself took `:has()` and `:not(:has())` in every
rule, and that made every style update of the document several times slower while a detail page was open or kept
for going back: 2 to 4 ms instead of 0.4 to 1 ms in Edge. Change the template, never the generated file, then run
`node tools/detail-pages/build-css.mjs`; `tests/js/detail-pages.test.mjs` fails while the two differ and checks
in jsdom that every selector matches exactly the pages the script marks. Without the script Jellyfin's pages stay
as they are.

So the panel keeps its size when the tab changes, the script measures every tab with content (each shown for a
moment, before the frame is painted) and gives the panel body the tallest one's height. It measures again when
something inside the panel changes (or the page replaces it), the window is resized or fonts have loaded; a change
elsewhere on the page or in the document leaves the panel alone, and a hidden page isn't looked at. Measuring forces
a layout, and Jellyfin changes something in the document on most frames while a page is open. Beside a portrait
poster (from 1200px) the CSS caps the panel at the poster's height (`--t-detail-poster` ×
`--t-detail-poster-ratio`); a taller tab scrolls inside the body. Beside an episode's short still there is no cap:
the panel is often the tallest part of the grid there. While something in the panel body has focus the script
leaves the height alone: measuring shows each tab in turn, which would close an open track picker, and Jellyfin's
picker changes a class (`selectLabelFocused`) on every focus, which wakes the script. The next change after the
focus leaves measures again.

On an album's page the script puts the first album artist's picture (`.ambientdark-artist-picture`, from
`Items/{id}/Images/Primary`, the id read from Jellyfin's link to the artist) in front of the artist's name, again
whenever Jellyfin writes the name line anew. An artist without a picture makes the request fail; the picture is
then taken out and not asked for again while the page lives. Jellyfin writes a no-break space in the number column
for a track without a number in its tags; the script writes the row's place in the list there instead (whenever
Jellyfin writes the list anew), and leaves the numbers Jellyfin wrote alone. The column header ("#" and a clock) is
the item list's `::before` and `::after`, with no words to translate. Jellyfin gives every card
`contain: layout style paint`, which cuts off anything painted outside the card; the detail poster's card gets
`contain: layout style`, so its shadow and an artist photo's glow show in full. The track table is CSS on
Jellyfin's list view: the
button group gets `display: contents` so the favourite button, the length and the menu can be ordered around each
other, and the name's `::before` stretches over the whole row under the number and the buttons, so a click on the
number plays from that track like a click on the name. Jellyfin writes no number on a playlist's rows, so the CSS
counts them (`counter-increment` on each row) and draws the number, the play icon and the moving bars in the
name's `::after`; Jellyfin's drag handle, where the user may change the playlist, sits over the number's column.
Jellyfin writes a playlist track's name as a secondary line (after an empty parent title it leaves out), so the
CSS styles the first line as the name whatever its class.

The script marks the playing track's rows in the lists of detail pages with `ambientdark-playing`, and
`ambientdark-playing-paused` while it is paused. The playing item is the one in the now-playing bar: Jellyfin writes
the bar's favourite button anew for each item, with the item's id in `data-id`, and its play/pause buttons show the
`play_arrow` icon while paused. With the bar hidden (`hide` or `nowPlayingBar-hidden`) nothing is marked. That
needs no hook into Jellyfin's playback events: the button and the icon change in the page, which wakes the script
like any other change. A row's classes are written only when its state changes.

The rows under the hero (cast, "More like this", "More from season") share the column. With a mouse on the
desktop Jellyfin's scroller moves a row by a transform and clips it only in the TV layout, so the CSS clips each
row at the column's edges with a `clip-path`, a few pixels out for the hover ring and open above and below.

Jellyfin clamps the overview and shows its "Show more" link only if the text was cut off when it filled the
page. The panel narrows the middle column afterwards, so when the panel or the overview changes the script checks
the clamped overview again (`isCutOff`, with Jellyfin's 2px tolerance) and shows or hides the link. An overview
the user has opened is left alone.

In the video player (`#videoOsdPage`, desktop and mobile layouts) the script works on the player page on screen
(`SHOWN_PLAYER_PAGE`): Jellyfin can keep an earlier player page, hidden, in front of the one it shows, both with
that id, and the first match then left the shown player as Jellyfin built it. The script moves Jellyfin's controls
into three groups (`OSD_GROUPS`): the end time; the transport, which keeps only buttons that come in pairs around play, so
play stays in the middle; and the rest, previous and next track first. Jellyfin looks its controls up by class
anywhere in the page, so they keep working. The volume (`.volumeButtons`) is never moved: it holds an
`emby-slider`, and moving one makes Jellyfin's custom element polyfill run its detach code, which clears the
slider's fill, while its attach code runs only once. The volume keeps its own column in the bar's grid instead; the
end group spans a column as wide on the right, so play stays centred. Don't move any other `emby-slider` either.
The next track button gets a label with Jellyfin's translated name (`aria-hidden`; the button keeps its
`aria-label`). On each update `controlsLayout` picks the bar's layout: the design's one row with the label, that
row without it (`ambientdark-osd-compact`), or two rows with the transport on top (`ambientdark-osd-stacked`). It
adds up the widths of the shown controls (the start side is the volume and the end time), which don't depend on
the layout, and measures the label while it is hidden too (taken out of the row, not removed), so the choice
can't flip back and forth. Phones (760px and less) have their own layout in the CSS.

Jellyfin moves the seek slider's fill only once a drag ends (`data-slider-keep-progress`), so during a drag only
the small thumb moved. The script sets the fill's width on each `input` event, so the bar follows the drag; Jellyfin
sets it again when the drag ends and as the video plays.

Since 10.10 Jellyfin moves the focus to the play button whenever the mouse moves 10px and whenever the seek
bubble changes (`showOsd()` → `_focus()`), unless its focus manager takes the focused element as focusable, and it
never takes a range input as such (`isCurrentlyFocusable`). Firefox ends a slider's drag when the slider loses the
focus: the slider stopped after a few pixels (the seek slider at once) while its bubble went on following the
mouse. Chromium keeps dragging, but the lost focus fired `change`, so Jellyfin seeked to where the drag started.
While a player slider is pressed, the script gives it Jellyfin's own `focusable` class, which makes the focus
manager keep it focused, and takes the class off again when the pointer is let go anywhere (`pointerup` or
`pointercancel` on the window). A slider that has the class already (Jellyfin's TV layout sets it) is left alone.

Jellyfin's Playback Info panel (`.playerStats`, in the page's body) fills itself on the player's time updates only,
and a paused player sends none, so the panel opened while paused was an empty box with its close button until the
video played again. The panel starts listening to the player's time updates the moment it opens, through Jellyfin's
event helper (`window.Events`, the object the web client's own code uses). Jellyfin doesn't share the player
otherwise, so the script wraps the helper's `on`: when a `timeupdate` listener is added while a panel is open, the
script sends one `timeupdate` on that same object once the caller is done, and Jellyfin fills the panel. The wrapper
passes every call on unchanged. This doesn't depend on the player page, the layout or the paused state, so it works
in Jellyfin Desktop too, whose player draws the picture outside the page and has no video element. The time hasn't
changed, so the rest of the player stays as it is; the progress report Jellyfin may send for it carries the same
position (its API client sends at most one such report per 10 seconds).

While paused, `12-player.css` dims the picture and shows `<section class="ambientdark-player-info">`, which the
script puts in front of `.videoOsdBottom`, outside it, so it stays when Jellyfin hides the controls after 3 idle
seconds. Paused means Jellyfin's play/pause button shows the play icon (`.btnPause .play_arrow`). The script
checks that on each update and marks `<html>` with `data-ambientdark-paused`, and with
`data-ambientdark-paused-info` while the info is filled too (not `hidden`), so the CSS reads two attributes
instead of `:has()` rules that the browser checked again on every change in the player. The script fills the info
from `Items/{id}` once per item. Jellyfin's favourite button carries the
playing item's id (`data-id`), so an item that can't be rated (live TV) gets no info. The end time chip copies
Jellyfin's `.endsAtText`. While the controls show, the script writes their height from the bottom edge into
`--ambientdark-osd-height` on `<html>`, and the CSS puts the info that far up plus a gap. Its top stays below the
top bar's buttons: the info is a size container (`container: ambientdark-player-info / size`) filling the room in
between, its content at the bottom, and container queries drop overview lines, the title's second line and then an
episode's line where that room is short. Their heights come from the info's font sizes; change them together. An
episode's title is its show's name (`SeriesName`), with its number and name in the line under it; without the show's
name it keeps its own name. Without the script the controls keep Jellyfin's row and there is no info.

The player's extras are Jellyfin's own parts, restyled in `12-player.css`:
- **The skip button** (`.skip-button-container`, which Jellyfin's skip segment code puts into the page's body,
  outside the player page). It follows marks on `<html>`:
  - `data-ambientdark-controls` while the controls show (`.videoOsdBottom` without `hide` or
    `videoOsdBottom-hidden`). The button then sits above `--ambientdark-osd-height`.
  - `data-ambientdark-up-next` while the up next card shows, with the card's height in
    `--ambientdark-up-next-height`. The button then sits above the card.

  Jellyfin shows the card only while the controls are hidden, and when an outro segment runs to the end of the
  file and the next item's info is switched on, it shows the card in place of the skip button. Both at once is rare.
  The card also goes above the controls under `data-ambientdark-controls`, so it never covers them, should a
  Jellyfin version show both.
- **The up next card** (`.upNextContainer` in the player page). Jellyfin writes it anew for each next item and
  names that item in `.upNextDialog-title`, without a picture. The script puts the next episode's picture in:
  - It asks for `Shows/{seriesId}/Episodes` from the playing episode on, two of them.
  - It takes the one after the playing episode, if the card's title names it (a playlist or shuffle can play
    another item next): its own picture, else its show's thumb or backdrop (`upNextPicturePath`).
  - It adds the picture as `<img class="ambientdark-up-next-picture" alt="">` in front of the card's texts. When
    Jellyfin writes the card anew for the same title, the picture goes back in without another request. A
    picture that fails to load stays out.

  Movies and other items without a show get no picture, and neither does a card shown before the playing item has
  loaded (it needs the item's `SeriesId`). The CSS lets Jellyfin's column of texts into the card's grid
  (`display: contents`), so the picture sits beside them and the buttons go below.
- **The seek preview** (`.sliderBubble` in the seek bar) is CSS only. Jellyfin fills it with a trickplay or
  chapter picture, the chapter's name and the time, or with only the time.

The now-playing bar (`.nowPlayingBar`, which Jellyfin puts into the page's footer at the first track played and
keeps from then on) is laid out by `12-now-playing.css`, in a grid of three columns on `.nowPlayingBarTop`. Its
parts don't sit where the design has them, so the script moves them once and marks the bar with
`ambientdark-now-playing`:
- shuffle (`.btnShuffleQueue`) and repeat (`.toggleRepeatButton`) from the right into the transport
  (`.nowPlayingBarCenter`), first and last;
- the seek slider (`.nowPlayingBarPositionContainer`, at the bar's top edge in Jellyfin) into a new row
  `.ambientdark-now-playing-seek` after the transport, between two `.ambientdark-now-playing-time`;
- the favourite button (`.nowPlayingBarUserDataButtons`) next to the track's name;
- the mute button and the volume slider into one pill, `.ambientdark-now-playing-volume`.

Jellyfin keeps its own references to these parts and looks the rest up by class in the bar, so they keep working
where they are. Jellyfin writes the time as "1:47 / 4:18" into `.nowPlayingBarCurrentTime`; the script splits it
into the two times whenever it changes, and the CSS hides Jellyfin's. A bar without its seek slider, the
transport or the track info is left in Jellyfin's order.

Moving an emby-slider costs its fill: its detach code drops its references to the fill and its attach code runs
only once, so Jellyfin stops drawing the played part of the seek slider and the volume. The script draws both
(`.mdl-slider-background-lower`'s width) from the slider's value: whenever the bar changes, which Jellyfin's time
does each time it sets the position, and on the slider's input events while it is dragged. The buffered part
(`.mdl-slider-background-upper`) stays empty.

Jellyfin's theme paints the footer (`.appfooter`) that holds the bar in its paper colour, across the window; the CSS
makes it clear and lets clicks through it, so only the floating bar shows and catches them.

Jellyfin's queue page makes every `.paper-icon-button-light` transparent with `!important` once it has been opened,
so the bar's button fills are `!important` too. The buttons keep Jellyfin's `display`: Jellyfin hides some per
layout and width (the transport below 56em, shuffle and repeat below 66em, the volume slider below 60em).

### The avatar gallery

`AvatarStore` keeps the pictures in `<plugin configurations>/AmbientDark/avatars` and their names and order in
`avatars.json`. `ImageSniffer` checks the real format of an upload, `AvatarGroups` reads group and caption
from the file name, and `ProfileImageApplier` sets a picture as the user's profile picture the way
Jellyfin's own upload does. `OwnUploadFilter` refuses profile picture uploads from users who aren't admins
while own uploads are switched off.

### The repository

`manifest.json` in the repository root is the plugin repository Jellyfin reads; the README gives its raw
address to users. `plugin-info.json` holds the package details once: `build.ps1` writes them into
`meta.json`, `tools/update-manifest.mjs` into `manifest.json`. `Assets/PluginInfoTests.cs` checks that both
match the plugin.

Jellyfin warns on the page of every plugin that no repository lists. For installs by hand, the plugin
therefore serves its own manifest at `/AmbientDark/repository/manifest.json` and adds the repository entry
"Ambient Dark (this server)" (`OwnRepository`, `RepositoryRegistrar`). The entry steps aside while the public
repository is listed, and while Jellyfin can't write the plugin's `meta.json`: Jellyfin rewrites that file
for every listed plugin, and if it can't, its whole plugin catalogue fails. `RepositoryCheck` tests both for
the status box.

### Texts and languages

The texts the client script and the settings page show are in `Resources/strings/<language>.json`: one flat
object per language, with dotted keys (`panel.*`, `avatar.*`, `settings.*`, `repository.*`, `errors.*`) and
`{0}`, `{1}` … as placeholders. `GET /AmbientDark/strings` sends all files in one answer, `{ "en": {…},
"de": {…} }`, which `StringTables` builds once from the embedded files.

Both pages take the language from `<html lang>`, where Jellyfin puts the display language the user picked
(Settings → Display). `pickLanguage` tries the whole code (`pt-br`), then its first part (`de` for `de-AT`),
then English; `translate` takes the English text for a key the language lacks. `ambient-dark.js` and
`configPage.js` each have a copy of both, and `tests/js/shared-rules.test.mjs` fails while the copies differ.
Jellyfin's own translations can't be used: only web client plugins that Jellyfin's `config.json` lists can reach
its `globalize` module. Where Jellyfin already shows a translated text, such as "Ends at" or the name of the next
track button, the script takes it from the page.

The client script marks what it writes with `data-ambientdark-text` and `data-ambientdark-aria-label` and
rewrites those elements when `<html lang>` changes, so a new display language shows without a reload. On the
settings page each element names its key in `data-ambientdark-text` (text), `data-ambientdark-html` (markup,
only `<code>`), `data-ambientdark-title` or `data-ambientdark-select-label` (the label of an `emby-select`); the
page writes them on every visit.

The server's own messages stay English. With a refused upload (`ErrorDto.code`) and with the manifest problems
it finds itself (`RepositoryProblem.Code`) it also sends a code, which the settings page words from `errors.*`
and `repository.problem.*`. Any other message, such as a .NET exception, shows as it comes.

#### Adding a language

1. Copy `Resources/strings/en.json` to a file named after Jellyfin's language code in lower case: its first part
   (`fr.json`, `nl.json`), or the whole code where a region needs its own texts (`pt-br.json`).
2. Translate every text and keep the keys, the placeholders and the `<code>` tags. Where a text names one of
   Jellyfin's pages, buttons or settings, use the words of Jellyfin's own translation (in German, for example,
   "Übersicht → Plugins → Repositorien"). `settings.avatars.groups` names the group for images without one: use
   the word of `avatar.otherGroup`.
3. Run the JS tests. `tests/js/strings.test.mjs` names any key the new file lacks or has too many, a changed
   placeholder, and markup outside the texts the settings page writes as markup.
4. Name the language in the README's highlights and under Extras in `docs/features.md`.

A new text goes into `en.json` and every other strings file; the same tests name a key that a source uses but
`en.json` lacks, and a text that nothing uses.

### Endpoints

| Route | Access | What |
|---|---|---|
| `GET /AmbientDark/theme.css` | anyone | the theme |
| `GET /AmbientDark/ambient-dark.js` | anyone | the client script |
| `GET /AmbientDark/fonts/{file}` | anyone | built-in fonts |
| `GET /AmbientDark/client-config` | anyone | settings for the client script |
| `GET /AmbientDark/strings` | anyone | texts of the client script and the settings page, by language |
| `GET /AmbientDark/status` | admins | injection mode, script state, version |
| `GET /AmbientDark/tile-preview.css?design=…&accent=…` | admins | tile sections for the settings page's preview |
| `GET /AmbientDark/avatars`, `GET /AmbientDark/avatars/{id}` | signed-in users | gallery list and pictures |
| `POST /AmbientDark/avatars/{id}/apply` | signed-in users | set a picture as the caller's profile picture |
| `POST /AmbientDark/avatars`, `DELETE /AmbientDark/avatars/{id}`, `POST /AmbientDark/avatars/order` | admins | manage the gallery |
| `GET /AmbientDark/repository/manifest.json` | anyone | the plugin's own repository |
| `GET /AmbientDark/repository` | admins | repository state for the status box |

The theme, script, fonts, client settings and texts are anonymous because the sign-in page needs them.

## Plugin picture and starter avatars

```powershell
.\render-assets.ps1                    # plugin picture and starter avatars
.\render-assets.ps1 -PluginImageOnly   # only the plugin picture, no Edge needed
```

The plugin picture `assets/ambient-dark-plugin-image.svg` is `Resources/img/ambient-dark-icon.svg` (drawn in greys) on a 16:9
canvas. The starter avatars are rendered from `assets/avatars/src/<group>-<Name>.svg` to
`assets/avatars/<group>-<Name>.png` at 512 × 512 with headless Edge. Run the script again after changing
one of the SVGs; the tests check that the plugin picture still matches the icon.

## Jellyfin version

`JellyfinVersion` in `Directory.Build.props` sets the version of the Jellyfin packages the plugin builds
against, and `build.ps1` derives `targetAbi` from it (12.1.0 → 12.1.0.0). The CSS follows the markup of
jellyfin-web of that version.

Ambient Dark stays on 12.1 on purpose, so it installs on every server from 12.1 on. Dependabot leaves the
Jellyfin packages alone (`.github/dependabot.yml`); raise `JellyfinVersion` by hand, and only when Ambient Dark
needs an API of a newer Jellyfin.

## Releasing a version

1. Add a `## <version>` section to `CHANGELOG.md`. Jellyfin shows it on the plugin page under
   "Revision History" and renders it as Markdown, so write it for the people who use the plugin.
2. Commit and push to `main`.
3. Tag the commit and push the tag:

   ```powershell
   git tag v1.2.0.0
   git push origin v1.2.0.0
   ```

4. The release workflow (`.github/workflows/release.yml`) checks that the tagged commit is on `main` and
   runs `build.ps1 -Version 1.2.0.0 -Release`: tests, build, zip, and the new entry in `manifest.json` with
   the MD5 of that zip. It then creates the GitHub release `v1.2.0.0` with the zip, its notes taken from
   `CHANGELOG.md`, and commits `manifest.json` to `main` as `github-actions[bot]`.
5. Servers with the Ambient Dark repository see the new version from then on. GitHub may serve the old
   `manifest.json` for a few minutes.

Don't commit a `manifest.json` from a local `-Release` build. Two builds of the same version give zips with
different checksums, so the entry must come from the build that made the uploaded zip.

If the workflow fails after the build, for example when pushing `manifest.json`, re-run it on GitHub
(Actions → the failed run → Re-run jobs). A re-run replaces the zip in the release, so `manifest.json` always
gets the MD5 of the zip that is online. If the code itself needs a fix, delete the GitHub release and the tag,
fix the problem and tag again: the manifest entry for the same version is replaced.

The workflow pushes to `main` with the workflow's own token. If you protect `main` with a rule that only
allows pull requests, that push fails; allow GitHub Actions to bypass the rule.

`build.ps1 -Release` stops before the tests if `CHANGELOG.md` has no section for the version.

## Conventions

- Commit messages start with `feat:`, `fix:`, `refactor:`, `docs:`, `test:` or `chore:`.
- Functions stay under 40 lines, three levels of nesting and four parameters. No magic numbers, no empty
  `catch` blocks.
- New features come with unit tests; coverage stays at 80 % or more.
- The build treats warnings as errors, and `.editorconfig` makes dead code a warning: unused usings, private
  members, parameters and values, unreachable code.
- Text files have LF line endings on every system (`.gitattributes`), so the tests see the same files
  locally and on GitHub.
