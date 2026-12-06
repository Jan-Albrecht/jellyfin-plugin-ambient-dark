# The avatar gallery

Admins put pictures into the gallery; users pick one as their profile picture. The picked picture becomes a
normal Jellyfin profile picture, so every Jellyfin app shows it, native apps included.

![The Choose avatar dialog with the starter pictures in the group "Basic"](images/avatar-picker.png)

## Switching it on

On **Dashboard → Plugins → Ambient Dark → Settings**, section **Avatar gallery**:

| Setting | Default | What it does |
|---|---|---|
| Users can pick a gallery image as their profile picture | on | Adds the **Choose avatar** button to the profile page. |
| Users may also upload their own picture (Jellyfin's "Add Image") | off | Off: users can only pick gallery pictures. Jellyfin's "Add Image" button is hidden for them and the server refuses other pictures from users who aren't admins. "Delete Image" stays. |

Save the settings after changing them.

## Adding pictures

Drop picture files onto the box in the **Avatar gallery** section, or click the box to choose files.

![The Avatar gallery section on the settings page with the upload box and the starter pictures](images/avatar-gallery-settings.png)

- PNG, JPEG or WebP. Ambient Dark checks the file's content, not just its name.
- At most 1 MB per file.
- Square pictures work best, 512 × 512 pixels for example. The pickers show them in a circle.
- Uploads, deletions and the order are saved immediately; you don't need to click Save for them.

## Groups and captions come from the file name

The part of the file name before the first `-` is the group; the rest is the caption under the picture.
Underscores become spaces, and the group starts with a capital letter.

| File name | Group | Caption |
|---|---|---|
| `cars-red_porsche.png` | Cars | red porsche |
| `basic-Robot.png` | Basic | Robot |
| `Cars-blue_mini.jpg` | Cars | blue mini |
| `sunset.webp` | Other | sunset |

- Group names that differ only in upper and lower case are one group. The group is shown the way its first
  picture spells it.
- Pictures without a `-` are shown under "Other". If no picture has a group, the pickers show no group
  titles at all.
- File names longer than 40 characters are cut.

To move a picture to another group, rename the file, upload it again and delete the old one.

## Order

Groups are sorted A–Z, with "Other" last. Inside a group, drag pictures to change their order. Pictures
can't be dragged into another group, because the group comes from the file name.

## Deleting

Click **Delete** under a picture. Users who picked it keep it as their profile picture: picking copies the
picture into the user's profile.

## How users pick a picture

1. Click the user icon at the top right and open **Profile**.
2. Click **Choose avatar**.
3. Click a picture. It becomes the profile picture right away.

![Profile page with the Choose avatar button](images/profile-page.png)

The button only appears on the user's own profile. To set another user's picture, an admin uses
Jellyfin's own **Add Image** on that user's profile; admins can always upload.

## The starter set

The folder [`assets/avatars`](../assets/avatars) in this repository holds ten pictures in the group "Basic":
Alien, Astronaut, Bunny, Cat, Fox, Ghost, Owl, Popcorn, Robot and Rocket. They are not installed with the
plugin. Download the PNG files and upload them like any other picture. The picker at the top of this page
shows them.

Their SVG sources are in `assets/avatars/src`; [development.md](development.md#plugin-picture-and-starter-avatars)
explains how to render them.

## Where the pictures are stored

In the folder `plugins/configurations/AmbientDark` inside Jellyfin's data folder: the pictures in `avatars`,
their names and order in `avatars.json`. Include that folder in backups. Uninstalling Ambient Dark leaves it in
place.
