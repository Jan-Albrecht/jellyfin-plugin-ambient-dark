# Ambient Dark design guide

Read this before you design anything new for Ambient Dark: a theme section, a library tile design, a page of
the plugin, a picture for the README. It describes what the theme looks like, why, and which rules the tests
enforce. The values come from the CSS in `src/Jellyfin.Plugin.AmbientDark/Resources/css/`. When this guide and
the CSS disagree, the CSS is right; fix the guide.

For how the theme is built, served and tested, see [development.md](development.md).

## The idea

Graphite plus one accent colour, for Jellyfin 12. The interface is a calm, dark room. Posters, backdrops and
show banners are the brightest things on screen. The accent is the light in the room: thin glowing lines,
soft glows in corners, small bars and dots, the text of whatever is current. It fills a surface only where
the user is meant to act: Play, the filled buttons, the active tab.

The user picks the accent (default `#8080FF`), and every coloured value of the theme follows it, the logo
included. A design that only looks right in purple is not finished.

## Principles

1. **One hue.** Everything is neutral graphite or a shade of the accent. There is no second colour. The only
   exception is the error red `#FF8A80`.
2. **The accent is light, not paint.** Use it for lines, glows, small bars, icons and text. Large accent fills
   are for the primary action only.
3. **Content first.** Decoration stays dimmer than posters and backdrops. The top of the page stays dark so
   banners and backdrops stand out. While a video plays, the decoration goes away: no line, no glow, no wave.
4. **Quiet surfaces.** 1px borders at low alpha, deep soft shadows, round corners. No hard contrast edges, no
   textures, no gradients that draw attention to themselves.
5. **Glass for what floats.** Menus, pickers and popovers are dark frosted glass with a glowing accent edge.
6. **Separate, round controls.** Pills and circles with space between them, not joined button groups or
   square toolbars.
7. **Works with any accent.** Use the colour tokens, never literal colours. Check light, dark, warm and cool
   accents, not only the default.
8. **Works offline.** No web fonts, no hotlinked images, no external URLs. Fonts are embedded; pictures are
   CSS or SVG data URIs.
9. **Reversible.** Every section can be switched off, and its opening comment says what deleting it undoes.

## Colour

### Neutrals

Fixed values from `01-header.css`. They do not follow the accent.

| Token | Value | Use |
| --- | --- | --- |
| `--t-bg` | `#0f1012` | page background |
| `--t-surface` | `#17181b` | raised surfaces |
| `--t-surface-2` | `#1f2024` | tab track, inputs, second level |
| `--t-surface-3` | `#2a2b30` | third level, rare |
| `--t-border` | `rgba(255,255,255,.07)` | default 1px border and card ring |
| `--t-border-hi` | `rgba(255,255,255,.14)` | stronger border, hover |
| `--t-hover` | `rgba(255,255,255,.06)` | neutral hover wash |
| `--t-text` | `#f4f4f5` | text |
| `--t-muted` | `#a0a0ab` | secondary text |
| `--t-glass` | `rgba(15,16,18,.72)` | neutral glass |

Quiet navigation text is white at `.86` (top bar links) or `.78` (menu items), and turns full white or accent on
hover.

### The accent family

`ThemeColours` derives these from the accent with `AccentPalette.Shade(saturation, lightness)`, always on the
accent's hue. The light shades are for frames and highlights. The near-black shades are the panels and the
background, so even the dark surfaces carry a trace of the accent. Values below are for the default accent.

| Token | Default | Use |
| --- | --- | --- |
| `accent` | `#8080FF` | the accent: lines, bars, active text, primary buttons |
| `accent-ink` | `#040416` | text on an accent fill: near-black in the accent hue, white for dark accents |
| `accent-pale` | `#C9C9FF` | icons on small tiles |
| `accent-light` | `#9C9CFF` | library tile frames |
| `accent-bright` | `#8B8BFF` | the bright end of glowing lines and gradients |
| `accent-dark` | `#4A4AE5` | darker accent, gradients |
| `accent-muted` | `#4B4BDB` | the counter glow at the lower right of the page |
| `selected-bg` | `#12123F` | background of a selected item |
| `field-hover` | `#1C1C29` | input field on hover |
| `tile-base` | `#0E0E1C` | library tile panel |
| `ambient-mid` | `#101015` | page glow, middle of the gradient |
| `panel` | `#101014` | glass menus and panels |
| `ambient-low` | `#0C0C15` | page glow, bottom of the gradient |
| `badge-bg` | `#0B0B0F` | card badges |

`--t-accent-soft` is `rgba(accent, .14)` and `--t-tab-bg` / `--t-tab-ink` are the accent and its ink.

### How to write a colour

- Solid: `var(--t-accent)`.
- With alpha: `rgba(var(--t-accent-rgb), .45)`. Every token has `-rgb` (`R,G,B`). The plugin writes only
  the forms the theme and the Extra CSS read with `var()`, so a new form needs nothing besides its use.
- For Jellyfin's MUI `…Channel` variables: `var(--t-accent-channel)` (`R G B`).
- Inside an SVG data URI, where custom properties don't work: `%23{{AMBIENTDARK_HEX_ACCENT}}`. The name is
  the token in capitals with `_` for `-`, and the placeholder becomes six hex digits.
- Need a shade that doesn't exist? Add it to `ThemeColours.Shades`; never write the value.

### Alpha, by job

The accent appears at many strengths. These are the bands the theme uses:

| Alpha | Job |
| --- | --- |
| .03 to .1 | washes: hover backgrounds, faint page glows |
| .14 to .2 | soft fills: `accent-soft`, the icon box, the glass menu border |
| .3 to .5 | frames and borders: scroll arrows, tile frames, badges, hover borders |
| .55 to .7 | glows: halos in `box-shadow`, the underline of the current top bar link |
| .8 to .9 | strong stops inside light gradients |

### Not allowed

- A literal colour with 10 % saturation or more. Greys, white and black with alpha are fine. The only literal
  coloured values allowed are `#0C0D0F`, `#0A0B0D` (near-black panels) and `#FF8A80` (error red).
- `hue-rotate()` and `sepia()`: they tint everything to one fixed hue, whatever the accent.
- Coloured bitmaps. The plugin picture, the logo and the starter avatars are grey-only and are tinted to the
  accent in code (`TintGrey`).

## Typography

Three embedded fonts, each with one job. Nothing else, and nothing loaded from the internet.

| Font | Weights | Use |
| --- | --- | --- |
| Inter | 400 to 700 | body and UI: `--t-font` |
| Space Grotesk | 500 to 700 | headings: section and page titles, item names on detail pages, dialog titles, the sign-in heading, the logo name |
| Outfit | 700 | library tile names only |

- Headings: Space Grotesk 700 (`--t-heading-weight`), letter-spacing `-0.02em`, fallback `'Inter'`.
- Top bar links: Inter 500, 1rem. Menu items: Inter 500, .95rem. Badges: 700, .78em.
- Tile names: Outfit 700, white. Slim buttons use 21px, letter-spacing .2px, line-height 1.1.
- The logo name: "Ambient" in white, "Dark" in the accent, Space Grotesk 700.
- A new font means embedding it in the plugin and in `FontCatalog`. Ask before adding one.

## Shape

| Radius | Where |
| --- | --- |
| `999px` | pills: buttons, the tab track, badges, the A–Z bar |
| `50%` | circles: icon buttons, avatars |
| `16px` (`--t-radius`) | posters, cards, glass menus, panels |
| `12px` (`--t-radius-sm`) | small surfaces, slim library buttons |
| `14px` | library tile frames (`13px` inside the 1px border) |
| `10px` | menu items, scroll arrows |
| `8px` | the icon box on slim tiles |

- Borders are 1px. Glowing lines are 1.5px. Accent bars are 4px wide.
- Controls stand apart: 12px between the detail page buttons, 18px between users on the sign-in page.

## Depth and surfaces

**The page.** Instead of flat black, every page sits on a soft accent glow (`13-ambient-glow.css`):

- strongest at the bottom left (accent at .14 fading to .05);
- a counter glow in `accent-muted` at the lower right;
- a faint one at the top left;
- a base gradient from `#0F1012` through `ambient-mid` to `ambient-low`.

The top stays dark. Backdrop pages keep their dark fade. The sign-in page gets the same glow.

**Cards and posters.** Radius `--t-radius`, a ring of `box-shadow: 0 0 0 1px var(--t-border)` instead of a
border, an overlay that darkens to `rgba(0,0,0,.7)` at the bottom, a 4px accent progress bar. Collections get a
stacked edge.

**Glass.** Menus, the version and audio pickers, the avatar gallery and other floating panels:

```css
background: rgba(var(--t-panel-rgb), .93);
backdrop-filter: blur(18px) saturate(140%);
border: 1px solid rgba(var(--t-accent-rgb), .18);
border-radius: 16px;
box-shadow: 0 18px 40px -12px rgba(0,0,0,.75), 0 0 0 1px rgba(0,0,0,.4),
            0 0 24px -10px rgba(var(--t-accent-rgb), .35);
```

plus a glowing top edge: 1.5px, a gradient from `accent-bright` through `accent` to transparent, and
`box-shadow: 0 0 8px` in the accent.

**Shadows.** Deep, soft and black, with a negative spread so they sit under the element (`0 18px 36px -14px
rgba(0,0,0,.75)`). A faint accent halo may join them. No hard drop shadows.

## Light motifs

These are the signature of the theme. Reuse them instead of inventing new decoration.

- **The line under the top bar.** A 1.5px core with a 7px bloom blurred by 4px. Its gradient runs from
  transparent to `accent-bright` (at 4 to 12 %), then the accent at .3, then transparent, so it fades out at
  both ends.
- **The wave of light** at the right of the top bar: an SVG of blurred layers, accent to `accent-bright`.
- **Section title bar.** A 4px accent bar before the title, glowing with `0 0 10px rgba(accent, .6)`.
- **Current page in the top bar.** Accent text and a 2px underline glowing with `0 0 8px rgba(accent, .7)`.
- **Current item in a menu or drawer.** Accent text, an accent wash and a short glowing bar at the left
  (4×18px in the drawer).
- **Current letter in the A–Z bar.** Accent text and a small glowing dot.
- **Tile glow.** A radial accent glow in one corner of a near-black panel (`tile-base`).

Glows are soft (blur 4 to 25px), stay at or below .7 alpha, and never show during video playback.

## Interaction and motion

**Hover and keyboard focus look the same.** Both get the hover state. Keyboard focus also shows a ring:
`outline: 2px solid var(--t-accent); outline-offset: 2px`. Focused inputs get an accent border and a 3px
`--t-accent-soft` ring.

| Element | Hover |
| --- | --- |
| posters | lift `-5px` (`--t-lift`), 2px accent ring, deep shadow (`--t-hover-shadow`); the title turns accent |
| library cards | lift `-4px`, frame turns `accent-light`, glow `0 0 9px rgba(accent,.55), 0 0 25px rgba(accent,.23)` |
| slim library buttons | lift `-3px`, same frame and glow |
| small controls | lift up to `-2px`, accent border and a .1 accent wash |
| menu items | text turns white, .07 accent wash, text moves 4px right (left padding +4px, right padding −4px, so the menu keeps its width) |
| top bar links | text turns accent |

**Timing.**

| Duration | Easing | For |
| --- | --- | --- |
| .15s | ease | small controls, menus, detail page buttons |
| .2s | ease | text colour changes |
| .25s | ease | library tiles (`box-shadow`, `border-color`, `transform`) |
| .3s | `cubic-bezier(.2,.8,.2,1)` | posters |

**Reduced motion.** When the system asks for reduced motion, transitions are off and posters and library
tiles don't lift. Colour and glow changes stay. Anything new that moves needs the same
`@media (prefers-reduced-motion: reduce)` rule.

**States.**
- Current or on: accent text, with a bar, underline or dot.
- Selected background: `selected-bg`.
- Input field on hover: `field-hover`.
- "Watched" and "favorite" turn accent when they are on.

## Components

- **Top bar.**
  - 72px tall, `rgba(10,11,13,.94)`, with the glowing line along the bottom and the wave of light at the right.
  - Toolbar buttons are separate pills and circles.
  - The avatar is a 40px accent circle with a glow.
  - The logo is the eclipse icon at about 40px, next to the name.
- **Buttons.**
  - Primary: accent fill, `accent-ink` text, `box-shadow: 0 0 12px -2px rgba(accent, .55)`.
  - Secondary: quiet outline, or a translucent circle (white .04, border white .1).
- **Detail page.**
  - Separate 48px round buttons, 12px apart. Play or Resume is the filled accent one.
  - The ⋮ menu holds what was hidden (Download, Instant Mix, Shuffle).
- **Movie, show, season, episode, album, playlist and artist pages** (`12-detail-layout.css`, desktop and mobile layouts, every width).
  - A centred column up to 1440px wide: poster (280px, growing to 400px on wide screens), info, and a panel (340px) on the right from 1200px. The cast and "More like this" rows share the column and end at its edges, also while scrolled.
  - From 600px (tablets) up to 1200px the poster (160–280px) and the info sit side by side, with the panel
    under both at full width. Below 600px (phones) one centred column: title, chips and buttons centred, Play
    across the whole row.
  - The title logo sits centred in the backdrop band at every width (Jellyfin itself hides it on phones,
    tablets and below 1100px). On phones without a logo the poster rises into the band instead.
  - Title in Space Grotesk up to 48px; the original title under it in muted Inter.
  - Year, runtime, rating, star rating and end time as chips: 28px pills with a white .1 border; the star in
    the accent.
  - Play is a filled pill with its name; the other buttons stay 48px circles.
  - The panel is a `surface` card (radius 16px) with the tabs in a rounded track, labels in small muted
    capitals, 42px pickers (radius 12px), and tags and links as chips. It keeps the height of its tallest
    tab when the tab changes, on movie, show and season pages too, but beside a poster is never taller than
    the poster; more content scrolls inside it. With only one tab that has content the tab track hides.
  - An overview Jellyfin clamps gets its "Show more" link (accent) whenever the text is cut off.
  - A show's panel starts with a "Next up" tab: Jellyfin's card of the next episode, as wide as the panel
    (360px at most when the panel spans the page). Its seasons follow as a row of posters (150px, 170px from
    600px) with the episode count badge.
  - A season's page has the show's name above the title as a crumb: 14px muted text after a small
    chevron, accent on hover. Its episodes are a grid of 16:9 cards, at least 260px wide: thumbnail (radius
    `--t-radius-sm`, lifts on hover), the name on at most two lines, then runtime and rating in 12px muted
    text. On hover the thumbnail darkens and a 44px accent play button appears; on touch screens the button
    always shows.
  - An episode's page has the same crumb. Its 16:9 still takes the poster's column (on phones up to 400px
    wide, 84% of the screen). The title line ("Season 1 - 1. Pilot") is smaller, up to 36px, with the season
    as a quiet link. Guest stars without a photo get the same glow panel as the cast.
  - An album's page has a square cover in the poster's place (the panel beside it is never taller than the
    cover). Under the title the artists are a 17px link in the accent (600), the first with the artist's
    picture as a 28px circle. Its tracks follow under a "Tracks" title as a table: 52px rows (56px on phones)
    with a `--t-radius-sm` radius, a 32px number column in 14px muted figures, the name in 15px (500) with
    the track's artists under it in 13px muted text where they differ from the album's, then the favourite
    button, the length in 13px muted figures and the menu, 36px icon buttons. On hover a row gets a white .04
    background, its number turns into a play icon and its buttons show; a favourite heart is always shown,
    in the accent; on touch screens the buttons always show. The playing track has an accent .08
    background, a 4px accent bar with a glow at its start, its name in the accent (600) and three accent
    bars moving in place of its number (still while paused, and without motion when motion is reduced).
    Disc titles of a multi-disc album are 12px muted capitals. Over the rows a 40px column header: "#" over
    the numbers and a 14px clock icon over the lengths, in 11px muted capitals (600, .08em) over a white .07
    hairline, the same on a playlist's page. A track without a number in its tags gets its place in the list
    as its number.
  - A playlist's page has the same square cover and track table, without a title over the tracks: 60px rows,
    the number counted along the list (Jellyfin writes none), then the track's cover (40px, radius 8px)
    before its name. In a playlist the user may change, the number turns into Jellyfin's drag handle on
    hover (on touch screens it always shows) in place of the play icon.
  - An artist's page has the photo as a circle in the poster's place, 260px from 1000px (the poster's size
    below that), always square whatever shape the photo has, with a 1px accent .3 ring, an accent .45 glow
    and a soft shadow. The albums follow as a grid that fills the column, each cover at least 204px wide
    (150px below 1000px), the name in 15px (600) and the year in 13px muted text under it. Jellyfin's other
    rows (music videos, "Appears on") keep their cards. In "More like this" the similar artists are circles
    with a 1px accent .3 ring; one without a photo gets the glow panel of the cast. On hover the favourite
    and menu buttons sit centred under the play button, inside the circle, and the placeholder icon hides.
  - A poster's shadow (and an artist photo's glow) is never cut off at the card's edges: Jellyfin contains
    each card's paint, which the detail poster's card is spared.
- **Tabs.** All tabs sit in one rounded track (`surface-2`, 999px, 4px padding). The active tab is accent with
  `accent-ink` text.
- **Menus and pickers.** Glass (see above). Items have a 10px radius, a 2px 8px margin and white .78 text.
- **Card badges.**
  - A slim glass chip: 999px, `rgba(badge-bg, .72)` with `blur(6px)`.
  - Accent text, a border of accent at .45 and `0 2px 8px rgba(0,0,0,.45)`.
- **Scroll arrows.** 30px, 10px radius, an accent border at .3 and an accent background at .06.
- **A–Z bar.** A slim glass pill; the current letter in the accent with a glowing dot.
- **Avatar gallery.** A glass panel with a glowing accent edge; group headings in the accent with a line that
  fades out.
- **Sign-in.**
  - The user picker sits above one combined card, in one column.
  - Secondary buttons are quiet outlines.
- **Player** (`12-player.css`, desktop and mobile layouts).
  - The accent only on the seek slider (4px track, 14px handle) and the focus ring; the volume slider is white.
    Both fills follow a drag.
  - Every control a 48px translucent circle (white .04, border white .1), 12px apart (8px on phones, 6px on
    narrow ones), in the top bar as at the bottom. The back button, top left, is a size up: 56px (52px on
    phones). Play and pause is a 64px white circle between skip back and skip forward. The volume is a pill
    on the left; previous and next track and the rest sit on the right, next track as a pill with its name
    where the row has room.
  - The icons are Jellyfin's own (its Material icon font): 24px in the circles, 28px for skip back and forward
    and the back arrow, 32px for play and pause.
  - The transport stays in the middle: one row while it fits, then the row without the next track label,
    then two rows with the transport above the volume and the rest. Phones (760px and less) centre the
    transport above the other buttons and leave out the volume.
  - While playing, nothing on top of the video but the controls and the title in the top bar.
  - While paused the picture dims, darker on the left, and the item's info sits above the controls: the title
    in Space Grotesk 56px (32px on phones and short screens) on at most two lines, an episode's show as a
    movie's own name; under it an episode's number and name in 18px white text (15px); year, runtime, rating
    and end time as chips; and the overview in 17px muted text on at most three lines. The info is at most
    740px wide, the overview 640px.
    It stays when the controls hide; the top bar then shows only its buttons.
  - The info never reaches the top bar's buttons (24px below them at least). Where the room is short it gives
    up overview lines first, then the title's second line, then the episode's line.
  - Jellyfin's Playback Info panel keeps its look, 30% larger than Jellyfin's (its own size on phones and short
    screens), and sits where the info starts: 24px below the top bar's buttons, in line with the back button.
  - The skip button (Skip Intro, Skip Outro …) is a 48px white pill like play and pause: dark text in Inter
    600 15px with Jellyfin's skip icon after it, at the end side in line with the controls. It sits 24px above
    the controls while they show and 56px from the bottom edge while they are hidden (28px on phones, 24px on
    short screens), and 12px above the up next card when both show.
  - The up next card is glass (radius 16, accent edge at .18, the accent line along the top without its
    glow, fading out at both ends, brightest in the middle), 460px wide, where the skip button sits while the controls are hidden, and 24px above the controls
    should they show with it. The next episode's picture
    (160px, 16:9, radius 12; 112px on phones) is at the start, beside the countdown in 13px muted text with the
    seconds in the accent, the title in Space Grotesk 19px on at most two lines and the year, runtime and
    ratings as 24px chips. Below them, at the end: Start Now as a white 40px pill, Hide as a quiet one.
  - The seek preview is a card 12px above the seek bar, with a thin white line down to the hovered point: the
    trickplay picture at its own size (a chapter picture 180px tall, 120px on phones), then the time in
    Inter 700 15px and the chapter's name in 12px muted text, on a glass strip (border white .14, radius 12).
    Without pictures or chapters it is a 32px pill with the time.
- **Now-playing bar** (`12-now-playing.css`, desktop and mobile layouts).
  - Floating glass 16px from the window's edges (8px on phones), 108px tall (68px below 56em), radius 16: panel
    at .93 with blur, the accent edge at .18, a soft accent glow, and the accent line along the top, fading out
    at both ends, with its glow.
  - Three columns: the 64px cover (radius 10), the track's name in 15px 600 over the artist in 13px muted text,
    and the favourite button; in the middle the transport over the seek row; at the end lyrics, the volume pill
    and Jellyfin's menu. The transport's buttons are 14px apart, 10px above the seek row.
  - Transport: shuffle and repeat as quiet 40px buttons at the ends, previous, stop (where Jellyfin shows it) and
    next as 44px circles (white .04, border white .1), play and pause as a 48px white circle. Shuffle, repeat
    and lyrics turn accent while on, shuffle and repeat with a glowing 4px dot under the icon; the favourite
    is accent with a glow while set.
  - Seek row: the time played and the length in 13px muted tabular figures beside a 4px track (up to 560px) (white .12,
    buffered white .22) whose played part runs from accent at .55 to the accent with its glow; a 14px accent
    handle with a 3px accent ring at .2. Hovering it shows the time as in the player's seek preview: a 32px glass
    pill 12px above the slider, over the transport, with a thin white line down to the hovered point.
  - The volume pill: the mute button and an 88px white slider in a 44px pill.
  - Below 56em (Jellyfin drops the transport there): the 46px cover, the name, a 44px white play button (and
    next, in the mobile layout) in a 68px row; under it an 18px row as wide as the content: the time played
    and the length in 11px muted figures (32px each), and between them the progress, a 3px rounded line
    (white .12, the played part in the accent with its glow). The bar is 86px tall and keeps the accent line
    along its top.
- **Avatars.** Always round.

## Library tiles

The tiles on "My Media" (`08-library-tiles*.css`) and the slim buttons on "My Media (small)"
(`09-small-tiles*.css`) come in three designs:

| Design | Big tile | Slim button |
| --- | --- | --- |
| Glow (default) | dark panel, accent glow at the bottom right, short accent bar above the name | glow at the right end |
| Cinema | the name in big Outfit capitals over a drawing for the type, in SVG: a clapperboard (movies), an old TV set (shows), a vinyl record (music), a screen with a note (music videos), instant photos (home videos and photos), books, a box set (collections), a list (playlists), a satellite dish (Live TV), a folder (folder view), a film reel (mixed content), a broadcast tower (channels) | Jellyfin's icon plus a chevron at the right |
| Light Streak | a band of light across the panel, an icon for the type above the name: Jellyfin's "movie", "tv" and "music_video" (Material Icons), Material Symbols (filled) for the other library types: "music_note_2" (music), "smart_display" (home videos and photos), "book_2" (books), "stacks" (collections), "list_alt" (playlists), "live_tv" (Live TV), "folder" (folder view), "category" (mixed content), and Material Icons "podcasts" for channels | the same light |

**Every design shares these, and the tests check them** (`LibraryTileDesignTests`):

- Frame: `1px solid rgba(var(--t-accent-light-rgb), .45)`, radius 14px (13px inside).
- Panel: `var(--t-tile-base)`, no darker or lighter than Glow's.
- Hover: as in the table above, with the same transition. No lift with reduced motion.
- Slim buttons: min-height 56px, padding `0 16px`, radius 12px.
- Icon box on slim buttons: 32px, radius 8px, `rgba(var(--t-accent-rgb), .2)`, an 18px icon in `accent-pale`,
  margin `0 14px 0 0`.
- Names: Outfit 700, white, in every design. Designs differ in their panel, artwork and icons, never in the
  type.
- Sizes are designed for a 384px wide tile and scale with it: write them in `cqw` (`width: 8.333cqw;` is 32px there).
- A library with its own picture keeps it. The name comes from the tile's own label, so new libraries work
  without changes.
- Channels that plugins add (a radio, for example) appear on "My Media" next to the libraries and get the
  same tile (`.card[data-type="Channel"]`), with artwork of their own: Cinema's broadcast tower and Light
  Streak's podcasts icon, both generic, since a channel can bring radio, podcasts or videos. A channel without a picture (Jellyfin then marks its picture area `defaultCardBackground`)
  gets the cover; one with a picture keeps it.

To add a design, follow "The theme" in [development.md](development.md). The settings page previews it in the
chosen accent.

## Do and don't

**Do**
- Start from the tokens and the motifs above.
- Keep the accent thin and glowing; one filled accent element per area at most.
- Keep new surfaces near-black, tinted with `tile-base`, `panel` or `badge-bg`.
- Check the design with at least three accents: the default, a warm one (orange) and a dark one.
- Check it at the size Jellyfin really shows it, and with long names.
- Give every section an opening comment that says what it does and how to undo it.

**Don't**
- Write a literal coloured value, or add a second hue.
- Use `hue-rotate()`, `sepia()` or coloured images.
- Load anything from the internet: fonts, pictures, icon sets.
- Make the top of the page or the decoration brighter than the content.
- Use bright or fully opaque glows, hard shadows or square corners.
- Join buttons into one bar, or put decoration on top of a playing video.
- Use a font other than Inter, Space Grotesk and Outfit, or Outfit outside library tiles.

## Rules the tests enforce

| Test | Rule |
| --- | --- |
| `ThemeBuilderTests.Sections_WriteNoColourButTheFixedOnes` | no literal coloured values except the three above |
| `ThemeBuilderTests.Sections_TintNothingWithAFixedHue` | no `hue-rotate()` or `sepia()` |
| `LibraryTileDesignTests.TileSections_UseOnlyEmbeddedFonts` | tile sections use only the embedded fonts |
| `LibraryTileDesignTests.TileSections_AllSetTheNamesInOneFont` | every design sets its tile names in the same font (Outfit), so switching designs keeps the type |
| `LibraryTileDesignTests.Panels_AreAsDarkAsTheGlowTiles` and the frame, corner, hover, size, icon box and name tests | the shared tile rules |
| `PluginImageTests.Image_IsGreyOnly`, `StarterAvatarsTests.EveryStarterAvatarSource_IsGreyOnly` | pictures are grey-only and tinted in code |
| `tests/js/light-streak.test.mjs` | the Light Streak sections match what `tools/light-streak/build-css.mjs` builds |
| `tests/js/detail-pages.test.mjs` | `12-detail-layout.css` matches what `tools/detail-pages/build-css.mjs` builds, and its page selectors pick the pages the script marks |

Run `./build.ps1` before you hand over a design. It builds, runs the C# and JS tests, and fails on any of these.
