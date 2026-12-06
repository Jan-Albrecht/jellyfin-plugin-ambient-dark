# Security policy

## Supported versions

Only the latest release of Ambient Dark gets security fixes. Update to it before reporting a problem.

## Reporting a vulnerability

Please don't open a public issue for a security problem. Report it privately instead:
[Security → Report a vulnerability](https://github.com/Jan-Albrecht/jellyfin-plugin-ambient-dark/security/advisories/new).
Only you and the maintainer see the report.

Include:

- the Ambient Dark and Jellyfin versions,
- what an attacker can do, and which access they need (none, a signed-in user, an admin),
- the steps to reproduce it.

You get an answer in the report. Once a fix is released, the advisory is published, with credit to you if
you like.

## What counts

Examples of problems in Ambient Dark's scope:

- a user who isn't an admin can upload, delete or reorder gallery pictures, or change Ambient Dark's settings;
- a user can set a profile picture that isn't from the gallery while own uploads are switched off;
- an upload that isn't a PNG, JPEG or WebP image gets into the gallery;
- reading or writing files outside the plugin's own folders;
- script injection through anything Ambient Dark adds to the web interface.

Not a vulnerability:

- The theme, the client script, the fonts and the client settings (`/AmbientDark/theme.css`, `/AmbientDark/ambient-dark.js`,
  `/AmbientDark/fonts/…`, `/AmbientDark/client-config`) can be fetched without signing in. The sign-in page needs them.
- Admins can add their own CSS under Extra CSS. Admins already control the server.
- Problems in Jellyfin itself. Report those to the Jellyfin project:
  [jellyfin/jellyfin security policy](https://github.com/jellyfin/jellyfin/security).
