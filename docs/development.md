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

The library tiles come in designs (`LibraryTileDesigns`): each has its own pair of sections, `08-library-tiles*.css`
for "My Media" and `09-small-tiles*.css` for "My Media (small)", and the setting `LibraryTileDesign` picks the
pair. A new design needs both files, an entry in `LibraryTileDesigns` and in `ThemeBuilder.Sections` (marked
`InTilePreview`), and an option in the settings page's list. A design with names big enough to need fitting
also goes into `LibraryTileDesigns.WithFittedNames` and the client script's `TILE_NAME_FITS`. Tile sections use
only the embedded fonts (`LibraryTileDesignTests.TileSections_UseOnlyEmbeddedFonts`). The preview on the settings page asks
`/AmbientDark/tile-preview.css` for the header and the tile sections of the chosen design and accent
(`ThemeBuilder.BuildTilePreview`) and shows them in a frame with Jellyfin's tile markup.

The two Light Streak sections are generated: their band of light and their icons are SVGs written into the
CSS as data URIs, too long to edit by hand. Change the templates in `tools/light-streak/templates/` or the SVGs
in `tools/light-streak/svg/`, then run `node tools/light-streak/build-css.mjs`. `tests/js/light-streak.test.mjs`
fails while the sections in `Resources/css` differ from what the script builds.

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
It loads whenever the flash fix is active, because the detail panel needs it and has no switch.

On the detail page of a movie, a show, a season or an episode in the desktop and mobile layouts
(`PANEL_LAYOUTS`; the TV layout keeps Jellyfin's page), the script gathers Jellyfin's next episode
(`.nextUpSection`), track pickers (`.trackSelections`), credits (`.itemDetailsGroup`), tags and external links
into an `<aside class="ambientdark-detail-panel">` with up to four tabs: Next up, Playback, Credits and Info. A
tab shows only when its parts have content, so a movie and an episode get Playback, Credits and Info, a show
Next up, Credits and Info, and a season Credits and Info. With a single tab the script hides the tab bar.
Jellyfin fills Next up later than the rest; it becomes the shown tab then, unless the user has picked one.
`12-detail-layout.css` lays the page out as a grid (poster, info, panel, then the seasons or episodes), phones
first: one column below 600px, the poster in its own column and the panel under poster and info from 600px, the
panel on the right from 1200px. It shows each tab its share of the parts. Jellyfin draws the poster twice, in a container for the desktop layout and one inside `.infoWrapper` for
the mobile layout, and hides the other; the wrappers get `display: contents`, so whichever is visible becomes the
grid's poster cell. Jellyfin's item page looks these parts up by class anywhere in the
page (`page.querySelector('.itemTags')`), so it keeps filling them after the move; `.itemDetailsGroup` holds one
block per kind in a fixed order, the genres last, which the Info tab takes.

Jellyfin marks no item type in the page, so the script and the CSS tell the kinds apart by what Jellyfin draws
before its later requests return (`DETAIL_PAGE_KINDS` in `ambient-dark.js`):

- a movie: an end time and no series or artist name above the title;
- a show: the shown title of the children list ("Seasons"; Jellyfin shows it only for a show) and no name above
  the title;
- a season: the children list with the extra bottom padding Jellyfin gives seasons and albums, and the series
  link above the title;
- an episode: the link to its season in the title line ("Season 1 - 1. Pilot").

An episode without a season number has no such link and keeps Jellyfin's page. The CSS can't import that list,
so `tools/detail-pages/build-css.mjs` builds `Resources/css/12-detail-layout.css` from
`tools/detail-pages/templates/12-detail-layout.css`: it replaces `DETAIL_PAGE` (every kind), `POSTER_PAGE`
(every kind with a portrait poster, so all but the episode) and `MOVIE_PAGE`, `SERIES_PAGE`, `SEASON_PAGE` and
`EPISODE_PAGE` with the matching `:has()` selectors. A selector of several kinds is as specific as the most
specific kind (the season's has an id), so a rule for a single kind can lose to a `DETAIL_PAGE` rule; split the
`DETAIL_PAGE` rule instead. Change the template, never the generated file, then run
`node tools/detail-pages/build-css.mjs`; `tests/js/detail-pages.test.mjs` fails while the two differ and checks
in jsdom that every selector matches exactly the pages the script picks. Without the script the parts stay in
the middle column, under the buttons and the overview.

So the panel keeps its size when the tab changes, the script measures every tab with content (each shown for a
moment, before the frame is painted) and gives the panel body the tallest one's height. It measures again when the
parts change, the window is resized or fonts have loaded. Beside a portrait poster (from 1200px) the CSS caps the
panel at the poster's height (`--t-detail-poster` × `--t-detail-poster-ratio`); a taller tab scrolls inside the
body. Beside an episode's short still there is no cap: the panel is often the tallest part of the grid there.
While something in the panel body has focus the script leaves the height alone: measuring shows each tab in
turn, which would close an open track picker, and Jellyfin's picker changes a class (`selectLabelFocused`) on
every focus, which wakes the script. The next change after the focus leaves measures again.

The rows under the hero (cast, "More like this", "More from season") share the column. With a mouse on the
desktop Jellyfin's scroller moves a row by a transform and clips it only in the TV layout, so the CSS clips each
row at the column's edges with a `clip-path`, a few pixels out for the hover ring and open above and below.

Jellyfin clamps the overview and shows its "Show more" link only if the text was cut off when it filled the
page. The panel narrows the middle column afterwards, so on each update the script checks the clamped overview
again (`isCutOff`, with Jellyfin's 2px tolerance) and shows or hides the link. An overview the user has opened is
left alone.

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

### Endpoints

| Route | Access | What |
|---|---|---|
| `GET /AmbientDark/theme.css` | anyone | the theme |
| `GET /AmbientDark/ambient-dark.js` | anyone | the client script |
| `GET /AmbientDark/fonts/{file}` | anyone | built-in fonts |
| `GET /AmbientDark/client-config` | anyone | settings for the client script |
| `GET /AmbientDark/status` | admins | injection mode, script state, version |
| `GET /AmbientDark/tile-preview.css?design=…&accent=…` | admins | tile sections for the settings page's preview |
| `GET /AmbientDark/avatars`, `GET /AmbientDark/avatars/{id}` | signed-in users | gallery list and pictures |
| `POST /AmbientDark/avatars/{id}/apply` | signed-in users | set a picture as the caller's profile picture |
| `POST /AmbientDark/avatars`, `DELETE /AmbientDark/avatars/{id}`, `POST /AmbientDark/avatars/order` | admins | manage the gallery |
| `GET /AmbientDark/repository/manifest.json` | anyone | the plugin's own repository |
| `GET /AmbientDark/repository` | admins | repository state for the status box |

The theme, script, fonts and client settings are anonymous because the sign-in page needs them.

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
