# Changelog

One section per released version. When a version is released, its section becomes the changelog Jellyfin
shows on the plugin page under "Revision History", so write it for people who use the plugin.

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
