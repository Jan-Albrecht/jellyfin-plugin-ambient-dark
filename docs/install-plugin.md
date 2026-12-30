# Installing and uninstalling Ambient Dark

Ambient Dark needs Jellyfin 12.1 or newer. There are two ways to install it:

1. [From the Ambient Dark repository](#from-the-ambient-dark-repository): Jellyfin downloads it and shows new versions.
   Use this one unless you have a reason not to.
2. [By hand](#by-hand): you unpack the release zip into Jellyfin's plugins folder yourself.

To remove it again, see [Uninstall](#uninstall).

## From the Ambient Dark repository

1. Open **Dashboard → Plugins** and click **Manage Repositories**.
2. Add a repository:
   - Repository Name: `Ambient Dark`
   - Repository URL: `https://raw.githubusercontent.com/Jan-Albrecht/jellyfin-plugin-ambient-dark/main/manifest.json`

   <img src="images/new-repository.png" alt="The New Repository dialog with the name Ambient Dark and the repository address" width="400">

3. Go back to **Plugins**, choose **Available** and open **Ambient Dark**.
4. Click **Install** and confirm.
5. Restart Jellyfin (Dashboard → Restart).
6. Reload the browser without its cache: Ctrl+Shift+R (Cmd+Shift+R on a Mac).

### Updates

New versions arrive through the same repository. Jellyfin's scheduled task "Update Plugins" installs
them, or you install one yourself from the **Revision History** on Ambient Dark's plugin page. Restart Jellyfin
afterwards.

## By hand

### 1. Download

Download `ambient-dark_<version>.zip` from the
[Releases page](https://github.com/Jan-Albrecht/jellyfin-plugin-ambient-dark/releases). It contains:

| File | What it is |
|---|---|
| `Jellyfin.Plugin.AmbientDark.dll` | The plugin |
| `meta.json` | Name, version and other details Jellyfin reads |
| `ambient-dark-plugin-image.svg` | The picture on the Plugins page |
| `OFL-*.txt` | Licences of the built-in fonts |

### 2. Find the plugins folder

The plugins folder is the folder `plugins` inside Jellyfin's data folder. The dashboard shows the data
folder in its **Paths** box as **Program Data**. Usual places:

| Setup | Plugins folder |
|---|---|
| Docker, official image (`jellyfin/jellyfin`) | `/config/plugins` in the container, i.e. `plugins` in the folder you mounted as `/config` |
| Docker, linuxserver.io image | `/config/data/plugins` in the container |
| Linux package (Debian, Ubuntu, Fedora) | `/var/lib/jellyfin/plugins` |
| Windows, installer | `C:\ProgramData\Jellyfin\Server\plugins` |
| macOS | `~/Library/Application Support/jellyfin/plugins` |
| TrueNAS SCALE app | `plugins` in the storage you gave the app for its configuration (`/config` in the app) |

### 3. Unpack

Create a folder named `AmbientDark_<version>` in the plugins folder, for example `AmbientDark_1.0.0.0`, and unpack
the zip into it. The files must sit directly in that folder, not in another folder inside it.

### 4. Make the folder writable for Jellyfin

Jellyfin rewrites `meta.json` in the plugin folder, so the user Jellyfin runs as needs write access to the
folder and its files. A folder you created as another user (root, your own account) often lacks that.

| Setup | Command (adjust the path and version) |
|---|---|
| Linux package | `sudo chown -R jellyfin:jellyfin /var/lib/jellyfin/plugins/AmbientDark_1.0.0.0` |
| Docker | Give the folder to the user the container runs as: the `PUID`/`PGID` of a linuxserver.io container, or the `--user` / `user:` of the official image. |
| TrueNAS SCALE | The app runs as user 568 by default. In the TrueNAS shell: `chown -R 568:568 /mnt/<pool>/<path>/plugins/AmbientDark_1.0.0.0` |
| Windows | Usually nothing to do. |

If the folder isn't writable, Ambient Dark still works. It just doesn't list itself in a repository (see
[below](#the-repository-entry-ambient-dark-this-server)), and the status box on its settings page says why.

### 5. Restart and check

Restart Jellyfin, then open **Dashboard → Plugins → Ambient Dark**. The page shows the version you unpacked.
Reload the browser with Ctrl+Shift+R.

### Updating by hand

Stop Jellyfin, delete the old `AmbientDark_<old version>` folder, unpack the new version into a new folder as
above, make it writable and start Jellyfin.

### The repository entry "Ambient Dark (this server)"

Jellyfin shows "An error occurred while getting the plugin details from the repository" on the page of
every plugin that no repository lists. To avoid that, an Ambient Dark installed by hand adds the repository
"Ambient Dark (this server)" under Manage Repositories. That repository is served by the plugin itself and
lists only the installed version.

- If you remove the entry, Ambient Dark doesn't add it again.
- If you add the Ambient Dark repository from above later, the entry removes itself at the next restart; you
  then get updates from the Ambient Dark repository.

## After installing

Open **Dashboard → Plugins → Ambient Dark → Settings**. The status box at the top shows whether everything works:

<img src="images/status-box.png" alt="Status box on the Ambient Dark settings page" width="600">

| Line | Good | If not |
|---|---|---|
| Flash fix | "Active" | "Not active": the theme loads through Branding → Custom CSS, so the default theme shows briefly and the extras don't run. The reason is shown below the status box. "Not applied yet": restart Jellyfin. |
| Client script | "Loaded" | It only loads when the flash fix is active and the avatar gallery or an extra is switched on. |
| Repository | "Listed …" | The line says what is missing and how to fix it. |

Changes on the settings page take effect after saving and reloading the browser with Ctrl+Shift+R.

## Uninstall

Open **Dashboard → Plugins → Ambient Dark**, click **Uninstall** and restart Jellyfin. Ambient Dark removes what it
added to Jellyfin: the theme block in `index.html` (if it had to write to that file), the `@import` line in
Branding → Custom CSS (if it used one) and its repository entry "Ambient Dark (this server)".

It leaves these in place:

- the gallery pictures, in `plugins/configurations/AmbientDark` inside Jellyfin's data folder; delete that
  folder if you don't need them any more;
- the profile pictures users picked, which are normal Jellyfin profile pictures;
- the "Ambient Dark" repository, if you added it; remove it under Manage Repositories.
