/*
 * Ambient Dark client script: avatar gallery button, A–Z position highlight,
 * A–Z click jumps, "no pagination", fitting the library tile names, the
 * panel on movie, show, season, episode, album, playlist and artist pages,
 * the album artist's picture and the playing track's mark, the video player's
 * control groups, paused info and up next picture, and the now-playing bar.
 * Loaded as a module from index.html.
 * Never throws on unknown markup: Jellyfin web updates change class names.
 */

const CONFIG_PATH = 'AmbientDark/client-config';
const STRINGS_PATH = 'AmbientDark/strings';
const AVATARS_PATH = 'AmbientDark/avatars';
const API_CLIENT_POLL_MS = 500;
const API_CLIENT_MAX_POLLS = 120;
const PAGINATION_INTERVAL_MS = 3000;
const DOM_SETTLE_MS = 150;
const PAGE_SIZE_UNLIMITED = '0';
const PAGE_SIZE_KEY_SUFFIX = '-libraryPageSize';
const OTHER_LETTER = '#';
const LETTER_ORDER = OTHER_LETTER + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const CURRENT_CLASS = 'ambientdark-current';
const AVATAR_BUTTON_CLASS = 'ambientdark-avatar-button';
const LETTER_BUTTONS = '.alphaPicker-fixed-right .MuiToggleButton-root, .alphaPicker .alphaPickerButton';
const CARDS_WITH_PREFIX = '.card[data-prefix]';
const HEADER_SELECTOR = '.MuiAppBar-root';
const PROFILE_PAGE = '#userProfilePage';
const PROFILE_IMAGE = '#image';
const PROFILE_UPLOAD_INPUT = '#uploadImage';
const TOP_BAR_AVATARS = '.MuiAppBar-root .MuiAvatar-root';
const AVATAR_OVERRIDE_CLASS = 'ambientdark-avatar-override';
const AVATAR_CLEARED_CLASS = 'ambientdark-avatar-cleared';
const IMAGE_TYPE_PREFIX = 'image/';
const IMAGE_HOOKS_MARKER = '__ambientDarkImageHooks';
const HANDOVER_TIMEOUT_MS = 3000;
/** The text of the profile page's button and of the dialog it opens. */
const AVATAR_DIALOG_KEY = 'avatar.choose';

/* Texts (/AmbientDark/strings, from Resources/strings/<language>.json) */
/** The language the texts fall back to; it has every key. */
const FALLBACK_LANGUAGE = 'en';
/** A placeholder in a text: {0}, {1} … */
const PLACEHOLDER = /\{(\d+)\}/g;
/** On an element whose text or aria-label is the text of a key, so a change of language writes it again. */
const TEXT_KEY_ATTRIBUTE = 'data-ambientdark-text';
const ARIA_LABEL_KEY_ATTRIBUTE = 'data-ambientdark-aria-label';
/** Per document: the texts in every language, as startFeatures got them. */
const textTables = new WeakMap();

/* Library tile names (08-library-tiles-*.css) */
/** Library tiles, and the channels plugins add (a radio, for example), which My Media shows like libraries. */
const TILE_CARDS = '.card[data-type="CollectionFolder"], .card[data-type="UserView"], .card[data-type="Channel"]';
const TILE_LABEL = '.cardImageContainer[aria-label]';
const TILE_NAME_SCALE = '--ambientdark-name-scale';
const TILE_FONT_SIZE_PX = 100;
/**
 * The designs whose names the script fits (LibraryTileDesigns.WithFittedNames), with the name's font as the canvas
 * measures it, whether the CSS sets it in capitals, its letter spacing, and a line's room in em of the full font
 * size: the cover's width less its side padding, divided by the font size, less a little for rounding
 * (tests/js/shared-rules.test.mjs compares all of it with the CSS).
 */
export const TILE_NAME_FITS = new Map([
    // 17cqw on 100 - 2 × 8.295cqw of room: 4.906em
    ['Cinema', { font: `700 ${TILE_FONT_SIZE_PX}px 'Outfit'`, capitals: true, letterSpacingEm: 0.01, lineEm: 4.83 }],
    // 11.429cqw on 100 - 2 × 8.571cqw of room: 7.25em
    ['LightStreak', { font: `700 ${TILE_FONT_SIZE_PX}px 'Outfit'`, capitals: false, letterSpacingEm: -0.0125, lineEm: 7.13 }],
]);
const TILE_MAX_LINES = 2;
/** Shrinking stops here: a name this small is long enough to be cut with "…" instead. */
const TILE_MIN_SCALE = 0.4;
const TILE_SCALE_STEP = 0.95;
const TILE_SCALE_DIGITS = 3;

/* Detail panel of movie, series, season, episode, album, playlist and artist pages (12-detail-layout.css) */
/** Jellyfin's layouts (a class on <html>) that get the panel and the player design; the TV layout keeps Jellyfin's pages. */
export const PANEL_LAYOUTS = ['layout-desktop', 'layout-mobile'];
const DETAIL_PAGES = '.itemDetailPage';
/**
 * The detail pages this theme lays out, told by what Jellyfin shows on them: a page of a kind has every element of
 * `shows` and none of `lacks`. The script writes the kind into PAGE_KIND_ATTRIBUTE, and 12-detail-layout.css selects
 * the pages by that attribute: one cheap test per rule, where testing the elements in CSS made every style update of
 * the document slower while a detail page was open or kept in the background.
 * - movie: an end time, and no series or artist name above the title (an episode has both), and no playlist's
 *   items (a playlist of videos shows an end time too);
 * - series: the title over its seasons, which Jellyfin shows on a series page only;
 * - season: its episode list, which Jellyfin pads below on season and album pages only, and a link to the series
 *   above the title;
 * - episode: a link to its season in the title line ("Season 1 - 1. Pilot"), which only an episode has;
 * - album: its track list, padded below like a season's, and its artists above the title (Jellyfin's music name line,
 *   which a song's page has too, but without a track list);
 * - playlist: its items, which Jellyfin's playlist viewer pads below (on the list's content, where an album and a
 *   season have it on the whole section), and no name above the title;
 * - artist: Jellyfin's rows of what a name stands for (an artist's, a person's, a genre's or a studio's page; the
 *   books row it writes on each of them), and Instant Mix, which of those pages only an artist's and a music
 *   genre's offer, but no row of artists, which a music genre's page has and an artist's never.
 */
export const DETAIL_PAGE_KINDS = {
    movie: {
        shows: ['.itemMiscInfo-primary .endsAt'],
        lacks: ['.nameContainer .parentName', '#childrenContent.verticalSection-extrabottompadding'],
    },
    series: { shows: ['#listChildrenCollapsible > .sectionTitle:not(.hide)'], lacks: ['.nameContainer .parentName'] },
    season: {
        shows: ['#listChildrenCollapsible.verticalSection-extrabottompadding', '.nameContainer .parentName [data-type="Series"]'],
        lacks: [],
    },
    episode: { shows: ['.nameContainer .subtitle [data-type="Season"]'], lacks: [] },
    album: { shows: ['#listChildrenCollapsible.verticalSection-extrabottompadding', '.nameContainer .musicParentName'], lacks: [] },
    playlist: { shows: ['#childrenContent.verticalSection-extrabottompadding'], lacks: ['.nameContainer .parentName'] },
    artist: {
        shows: ['#childrenContent > .verticalSection[data-type="Book"]', '.mainDetailButtons .btnInstantMix:not(.hide)'],
        lacks: ['#childrenContent > .verticalSection[data-type="MusicArtist"]'],
    },
};
/** The kind of an album's page, which gets the artist's picture beside the artist's name. */
const ALBUM_KIND = 'album';
/** An album's first artist link above the title (Jellyfin links to the artist's page with the id in the address). */
const ALBUM_ARTIST_LINK = '.nameContainer .musicParentName a[href]';
const ARTIST_ID_PARAMETER = /[?&]id=([^&#]+)/i;
/** The artist's picture beside the name: 28px in the CSS, loaded twice that size so it stays sharp. */
export const ARTIST_PICTURE_CLASS = 'ambientdark-artist-picture';
const ARTIST_PICTURE_SIZE = 56;
const ARTIST_PICTURE_QUALITY = 90;
/** Artists whose picture failed to load (most have none), so it isn't asked for again each time the page changes. */
const missingArtistPictures = new Set();
/** An album's rows and their number cells, where Jellyfin writes a no-break space for a track without a number. */
const ALBUM_TRACK_ROWS = '#listChildrenCollapsible .listItem';
const TRACK_NUMBER = '.listItem-indexnumberleft';
/** The attribute on a detail page that holds its kind (a key of DETAIL_PAGE_KINDS), for 12-detail-layout.css. */
export const PAGE_KIND_ATTRIBUTE = 'data-ambientdark-kind';
const PANEL_HOST = '.detailPagePrimaryContainer';
const PANEL_CLASS = 'ambientdark-detail-panel';
const PANEL_TABS_CLASS = 'ambientdark-detail-tabs';
const PANEL_TAB_CLASS = 'ambientdark-detail-tab';
const PANEL_BODY_CLASS = 'ambientdark-detail-body';
const PANEL_LABEL_KEY = 'panel.label';
const NEXT_UP = '.nextUpSection';
const TRACK_SELECTIONS = '.trackSelections';
const DETAILS_GROUP = '.itemDetailsGroup';
const ITEM_TAGS = '.itemTags';
const EXTERNAL_LINKS = '.itemExternalLinks';
/** Jellyfin's parts the panel holds, in this order; the CSS shows each tab its share of them. */
export const PANEL_PARTS = [NEXT_UP, TRACK_SELECTIONS, DETAILS_GROUP, ITEM_TAGS, EXTERNAL_LINKS];
/**
 * The panel's tabs, with the keys of their names; the ids are the data-tab values the CSS knows. Next up shows on
 * series pages only, Playback on movie and episode pages only.
 */
export const PANEL_TABS = [
    { id: 'next-up', key: 'panel.tab.nextUp' },
    { id: 'playback', key: 'panel.tab.playback' },
    { id: 'credits', key: 'panel.tab.credits' },
    { id: 'info', key: 'panel.tab.info' },
];
/** Carries the tags' label to the CSS, which shows it above the tag chips. */
export const PANEL_LABEL_ATTRIBUTE = 'data-ambientdark-label';
const JELLYFIN_HIDDEN_CLASS = 'hide';
/** The tags' label where Jellyfin writes none. */
const TAGS_LABEL_KEY = 'panel.tags';
/** While the tabs are measured, the body must not shrink to the panel's height cap, which would hide a tab's height. */
const MEASURE_WITHOUT_SHRINK = '0';
/** The tab bar shows from this many tabs with content; a single tab would only name what the panel already shows. */
const MIN_TABS_FOR_BAR = 2;
/** Jellyfin's overview, the class that clamps it to a few lines, and its "Show more" link. */
const OVERVIEW = '.overview';
const OVERVIEW_CLAMP_CLASS = 'detail-clamp-text';
const OVERVIEW_EXPAND = '.overview-expand';
/** Jellyfin counts a clamped text as cut off when its full height exceeds the shown one by more than this. */
const CLAMP_TOLERANCE_PX = 2;

/* Video player (12-player.css), in the layouts of PANEL_LAYOUTS */
/**
 * The player page on screen. Jellyfin can keep an earlier player page, hidden, in front of the one it shows (both
 * with this id), so the first #videoOsdPage in the document is not always the one on screen.
 */
const SHOWN_PLAYER_PAGE = `#videoOsdPage:not(.${JELLYFIN_HIDDEN_CLASS})`;
/** Jellyfin's play/pause button shows the play icon while the video is paused. */
const PAUSED_ICON = '.btnPause .play_arrow';
/** On <html> while the player shows paused, for 12-player.css. */
export const PLAYER_PAUSED_ATTRIBUTE = 'data-ambientdark-paused';
/** On <html> while the paused player also shows the playing item's info, for 12-player.css. */
export const PLAYER_PAUSED_INFO_ATTRIBUTE = 'data-ambientdark-paused-info';
const OSD_BOTTOM = '.videoOsdBottom';
const OSD_BUTTONS = '.videoOsdBottom .buttons';
const OSD_BUTTONS_CLASS = 'ambientdark-osd-buttons';
const OSD_GROUP_CLASS = 'ambientdark-osd-group';
/**
 * The control bar's groups, as in the design: Jellyfin's end time at the start (after the volume), the transport in the
 * middle, everything else at the end. The transport keeps only buttons that come in pairs around play, so play stays
 * in the middle; previous and next track sit together at the end. Jellyfin looks its controls up by class anywhere in
 * the player page and keeps its listeners on them, so they work after the move; Jellyfin still shows or hides each one.
 */
export const OSD_GROUPS = [
    { id: 'start', parts: ['.osdTimeText'] },
    { id: 'center', parts: ['.btnPreviousChapter', '.btnRewind', '.btnPause', '.btnFastForward', '.btnNextChapter'] },
    {
        id: 'end',
        parts: ['.btnPreviousTrack', '.btnNextTrack', '.btnRecord', '.btnUserRating', '.btnSubtitles', '.btnAudio',
            '.btnVideoOsdSettings', '.btnAirPlay', '.btnPip', '.btnFullscreen'],
    },
];
/** A button the groups don't name (a newer Jellyfin may add one) goes into this group. */
const OSD_OTHERS_GROUP = 'end';
/**
 * The volume stays where Jellyfin put it, in a column of the bar's grid before the start group: it holds an emby-slider,
 * and emby-slider drops its fill when it is moved (its detach code clears it, its attach code runs only once).
 */
const OSD_VOLUME = '.volumeButtons';
/** The seek slider and its fill, which Jellyfin moves only once a drag ends ("keep progress"). */
const SEEK_SLIDER = '.osdPositionSlider';
const SLIDER_FILL = '.mdl-slider-background-lower';
/** The player's sliders, which keep the focus while they are pressed (holdFocusWhilePressed). */
const OSD_SLIDERS = [SEEK_SLIDER, '.osdVolumeSlider'];
/** Jellyfin's mark for an element its focus code may keep focused: without it, that code passes over range inputs. */
const JELLYFIN_FOCUSABLE_CLASS = 'focusable';
/** The events that end a press, listened for on the window: the pointer may be let go anywhere. */
const PRESS_END_EVENTS = ['pointerup', 'pointercancel'];
const PERCENT = 100;
/** Sliders that have their listeners already, so they go on once. */
const watchedSliders = new WeakSet();
/** Jellyfin's Playback Info panel while it is open (settings menu; in the page's body, `hide` while closed). */
const OPEN_PLAYBACK_INFO = '.playerStats:not(.hide)';
/** The player's event that makes Jellyfin fill the Playback Info panel. */
const TIME_UPDATE = 'timeupdate';
/** The bar's layouts for less room, as classes on it: without the next track label, and in two rows. */
export const OSD_COMPACT_CLASS = 'ambientdark-osd-compact';
export const OSD_STACKED_CLASS = 'ambientdark-osd-stacked';
/** The next track button's label: Jellyfin's translated button name, as text the bar can measure while it is hidden. */
const NEXT_TRACK_BUTTON = '.btnNextTrack';
export const OSD_LABEL_CLASS = 'ambientdark-osd-label';
const OSD_CONTROLS = '.osdControls';
/** The controls' height from the bottom edge, on <html>: the paused info and the skip button sit above it. */
export const OSD_HEIGHT_PROPERTY = '--ambientdark-osd-height';
/** Jellyfin's class on the controls while they fade out and stay hidden. */
const OSD_BOTTOM_HIDDEN_CLASS = 'videoOsdBottom-hidden';
/**
 * On <html> while the player shows its controls, for 12-player.css: the skip button, which Jellyfin puts in the page's
 * body, outside the player page, then sits above them.
 */
export const PLAYER_CONTROLS_ATTRIBUTE = 'data-ambientdark-controls';
/**
 * Jellyfin's up next card at the end of an episode (upnextdialog, in the player page: `hide` while closed, faded out
 * with its hidden class while it closes), and the title it names the next item with.
 */
const UP_NEXT_CARD = '.upNextContainer';
const UP_NEXT_HIDDEN_CLASS = 'upNextDialog-hidden';
const UP_NEXT_TITLE = '.upNextDialog-title';
/** On <html> while the up next card shows, with its height: the skip button goes above it. */
export const PLAYER_UP_NEXT_ATTRIBUTE = 'data-ambientdark-up-next';
export const UP_NEXT_HEIGHT_PROPERTY = '--ambientdark-up-next-height';
/** The next episode's picture, which the client script puts into the up next card. */
export const UP_NEXT_PICTURE_CLASS = 'ambientdark-up-next-picture';
/** The picture's width as loaded: twice its 160px in the card, so it stays sharp on high-density screens. */
const UP_NEXT_PICTURE_WIDTH = 320;
const UP_NEXT_PICTURE_QUALITY = 90;
/** The episodes asked for: the playing one and the one after it. */
const UP_NEXT_EPISODES = 2;
/**
 * Jellyfin shows the next track button whenever the play queue holds more than one item, so also on the last one,
 * where it does nothing. The server keeps each client's queue as the client reports it when an item starts: the
 * button hides on the queue's last item (with LAST_ITEM_CLASS, which 12-player.css reads), unless the queue starts
 * over at its end. Until the server knows the item plays, it is asked again, a few times.
 */
export const LAST_ITEM_CLASS = 'ambientdark-last-item';
const SESSIONS_PATH = 'Sessions';
const REPEAT_ALL = 'RepeatAll';
const SESSION_ATTEMPTS = 3;
const SESSION_RETRY_DELAY_MS = 1500;

/* Now-playing bar (12-now-playing.css) */
/** Jellyfin's bar at the bottom while music plays (nowPlayingBar, in the page's footer), and its parts. */
const NOW_PLAYING_BAR = '.nowPlayingBar';
const NOW_PLAYING_INFO = '.nowPlayingBarInfoContainer';
const NOW_PLAYING_CENTER = '.nowPlayingBarCenter';
const NOW_PLAYING_POSITION = '.nowPlayingBarPositionContainer';
const NOW_PLAYING_FAVORITE = '.nowPlayingBarUserDataButtons';
const NOW_PLAYING_SHUFFLE = '.btnShuffleQueue';
const NOW_PLAYING_REPEAT = '.toggleRepeatButton';
const NOW_PLAYING_MUTE = '.muteButton';
const NOW_PLAYING_VOLUME = '.nowPlayingBarVolumeSliderContainer';
/** Jellyfin writes the time into this as "1:47 / 4:18" (or "--:--" with no position). */
const NOW_PLAYING_TIME = '.nowPlayingBarCurrentTime';
const NOW_PLAYING_TIME_SEPARATOR = ' / ';
/** On the bar once the script has arranged it. */
export const NOW_PLAYING_ARRANGED_CLASS = 'ambientdark-now-playing';
/** The row under the transport: the time played, Jellyfin's seek slider, the track's length. */
export const NOW_PLAYING_SEEK_CLASS = 'ambientdark-now-playing-seek';
export const NOW_PLAYING_TIME_CLASS = 'ambientdark-now-playing-time';
/** The mute button and the volume slider in one pill. */
export const NOW_PLAYING_VOLUME_CLASS = 'ambientdark-now-playing-volume';
/**
 * The bar's seek and volume sliders. emby-slider drops its fill when it is moved (its detach code clears it, its attach
 * code runs only once), and the script moves both, so the script draws their fill.
 */
const NOW_PLAYING_SLIDERS = ['.nowPlayingBarPositionSlider', '.nowPlayingBarVolumeSlider'];
const filledBarSliders = new WeakSet();
/**
 * The playing item: Jellyfin writes the bar's favourite button anew for each item, with the item's id, while the bar
 * shows (Jellyfin slides it out with its hidden class, then hides it). Its play/pause buttons show the play icon while
 * paused.
 */
const NOW_PLAYING_HIDDEN_CLASS = 'nowPlayingBar-hidden';
const NOW_PLAYING_ITEM = `${NOW_PLAYING_BAR}:not(.${JELLYFIN_HIDDEN_CLASS}):not(.${NOW_PLAYING_HIDDEN_CLASS}) ${NOW_PLAYING_FAVORITE} [data-id]`;
const NOW_PLAYING_PAUSED = `${NOW_PLAYING_BAR} .playPauseButton .play_arrow`;
/** Track rows on detail pages (listview), each with its item's id. */
const TRACK_ROWS = `${DETAIL_PAGES} .listItem[data-id]`;
/** On the rows of the playing item, and while it is paused, for 12-detail-layout.css. */
export const PLAYING_TRACK_CLASS = 'ambientdark-playing';
export const PAUSED_TRACK_CLASS = 'ambientdark-playing-paused';
/** Jellyfin's favourite button carries the playing item's id (emby-ratingbutton's setItem) for every item that can be rated. */
const PLAYING_ITEM_BUTTON = '.btnUserRating';
const ENDS_AT_TEXT = '.endsAtText';
const PLAYER_INFO_CLASS = 'ambientdark-player-info';
const PLAYER_EPISODE_CLASS = 'ambientdark-player-episode';
const PLAYER_TITLE_CLASS = 'ambientdark-player-title';
const PLAYER_CHIPS_CLASS = 'ambientdark-player-chips';
const PLAYER_CHIP_CLASS = 'ambientdark-player-chip';
const PLAYER_ENDS_AT_CLASS = 'ambientdark-player-ends-at';
const PLAYER_OVERVIEW_CLASS = 'ambientdark-player-overview';
const EPISODE_SEPARATOR = ' · ';
const TICKS_PER_MINUTE = 600000000;
const MINUTES_PER_HOUR = 60;
/** The four digits a date starts with (Jellyfin's ISO dates, such as "2026-10-12T00:00:00.0000000Z"). */
const YEAR_PREFIX = /^(\d{4})-/;

/* ---------- pure helpers (unit-tested) ---------- */

/**
 * The language of `available` (codes such as "en" and "de") for a page in `lang`, the language Jellyfin writes into
 * <html lang> (the user's display language, such as "de" or "en-us"): the same code, else its base language, else
 * English. A copy of pickLanguage in configPage.js: change both (tests/js/shared-rules.test.mjs fails while they differ).
 */
export function pickLanguage(lang, available) {
    const wanted = String(lang ?? '').toLowerCase().replaceAll('_', '-');
    const [base] = wanted.split('-');
    return [wanted, base].find((code) => available.includes(code)) ?? FALLBACK_LANGUAGE;
}

/**
 * The text of `key` in the language picked for `lang`, with {0}, {1} … replaced by `args`: from `strings`
 * (/AmbientDark/strings: { en: { key: text }, de: … }), else in English, else the key itself. A copy of translate in
 * configPage.js: change both (tests/js/shared-rules.test.mjs fails while they differ).
 */
export function translate(strings, lang, key, args = []) {
    const texts = strings[pickLanguage(lang, Object.keys(strings))] ?? {};
    const text = texts[key] ?? strings[FALLBACK_LANGUAGE]?.[key] ?? key;
    return text.replace(PLACEHOLDER, (placeholder, index) => (Number(index) < args.length ? String(args[index]) : placeholder));
}

/**
 * Splits the gallery list into its groups (Avatars/AvatarGroups.cs). The server already sorts it by group, so a
 * group is a run of neighbours. Images without a group are titled `otherTitle` ("Other"); if no image has a group,
 * there is one run without a title. A copy of groupAvatars in configPage.js: change both
 * (tests/js/shared-rules.test.mjs fails while they differ).
 */
export function groupAvatars(avatars, otherTitle) {
    const hasGroups = avatars.some((avatar) => avatar.group);
    const runs = [];
    for (const avatar of avatars) {
        const title = hasGroups ? (avatar.group || otherTitle) : null;
        const last = runs[runs.length - 1];
        if (last && last.title === title) {
            last.avatars.push(avatar);
        } else {
            runs.push({ title, avatars: [avatar] });
        }
    }
    return runs;
}

/** First letter of a card's data-prefix, accents removed; digits and symbols become '#'. */
export function letterForPrefix(prefix) {
    // Upper-case before taking the first character: 'ß' becomes 'SS'.
    const first = String(prefix ?? '').normalize('NFD').toUpperCase().charAt(0);
    return first >= 'A' && first <= 'Z' ? first : OTHER_LETTER;
}

/** Binary search: index of the first item whose bottom edge is below `top`, or -1. */
export function findFirstBelow(count, bottomAt, top) {
    let low = 0;
    let high = count;
    while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (bottomAt(middle) > top) {
            high = middle;
        } else {
            low = middle + 1;
        }
    }
    return low < count ? low : -1;
}

/** Index of the first card with the letter, else the first card after it in A–Z order, else -1. */
export function findJumpIndex(cardLetters, wanted) {
    const exact = cardLetters.indexOf(wanted);
    if (exact >= 0) {
        return exact;
    }
    const wantedRank = LETTER_ORDER.indexOf(wanted);
    if (wantedRank < 0) {
        return -1;
    }
    return cardLetters.findIndex((letter) => LETTER_ORDER.indexOf(letter) > wantedRank);
}

/** The userId query parameter of a profile page URL, or null for the own profile. */
export function profileUserId(href) {
    const match = /[?&]userId=([^&#]+)/i.exec(String(href ?? ''));
    return match ? decodeURIComponent(match[1]) : null;
}

const normalizeId = (id) => String(id ?? '').replace(/-/g, '').toLowerCase();

/** The gallery only changes the caller's own picture, so the button shows on the own profile only. */
export function isOwnProfile(href, currentUserId) {
    const viewed = profileUserId(href);
    return viewed === null || normalizeId(viewed) === normalizeId(currentUserId);
}

/** Sets "show all items" for the user; returns true when the value was changed. */
export function applyNoPagination(storage, userId) {
    if (!userId) {
        return false;
    }
    const key = userId + PAGE_SIZE_KEY_SUFFIX;
    if (storage.getItem(key) === PAGE_SIZE_UNLIMITED) {
        return false;
    }
    storage.setItem(key, PAGE_SIZE_UNLIMITED);
    return true;
}

/** The same picked file: the same object, or a copy with the same name, size, type and timestamp. */
export function isSameFile(a, b) {
    if (!a || !b) {
        return false;
    }
    return a === b || (a.name === b.name && a.size === b.size && a.type === b.type && a.lastModified === b.lastModified);
}

export function authHeaders(token) {
    return { Authorization: `MediaBrowser Token="${token}"` };
}

/** Lines that words of these widths take when wrapped at `lineEm`, with spaces `spaceEm` wide; a long word takes one. */
export function countLines(wordWidths, spaceEm, lineEm) {
    let lines = 0;
    let used = 0;
    for (const width of wordWidths) {
        if (lines > 0 && used + spaceEm + width <= lineEm) {
            used += spaceEm + width;
        } else {
            lines += 1;
            used = width;
        }
    }
    return lines;
}

/**
 * How far a tile name must shrink so that each word fits on a line and the whole name on two lines: 1 for most
 * names. `measure(text)` gives a text's width in em, letter spacing included; `fit` is the design's entry in
 * TILE_NAME_FITS (only `capitals` and `lineEm` are read here).
 */
export function tileNameScale(name, measure, fit) {
    const text = String(name ?? '');
    const words = (fit.capitals ? text.toUpperCase() : text).split(/\s+/).filter(Boolean);
    if (words.length === 0) {
        return 1;
    }
    const widths = words.map(measure);
    const space = measure(' ');
    let scale = Math.min(1, fit.lineEm / Math.max(...widths));
    while (scale > TILE_MIN_SCALE && countLines(widths, space, fit.lineEm / scale) > TILE_MAX_LINES) {
        scale *= TILE_SCALE_STEP;
    }
    return Number(Math.max(scale, TILE_MIN_SCALE).toFixed(TILE_SCALE_DIGITS));
}

/** The name fitting `config` (from /AmbientDark/client-config) asks for, or null: none, or a design without one. */
export function tileNameFit(config) {
    return (config.fitTileNames && TILE_NAME_FITS.get(config.tileDesign)) || null;
}

/** The kind of detail page (a key of DETAIL_PAGE_KINDS) by what Jellyfin shows on it, or null for any other page. */
export function detailPageKind(page) {
    const has = (selector) => page.querySelector(selector) !== null;
    const kind = Object.entries(DETAIL_PAGE_KINDS).find(([, marks]) => marks.shows.every(has) && !marks.lacks.some(has));
    return kind ? kind[0] : null;
}

const isShown = (element) => element !== null && !element.classList.contains(JELLYFIN_HIDDEN_CLASS);

/**
 * The ids of the tabs with something to show. Jellyfin shows its Next up section on a series page once it has found
 * the next episode. It writes one block per kind into .itemDetailsGroup, always in this order: authors, creators,
 * directors, writers, studios, genres; a kind without names leaves its block empty. The genres go to Info, the other
 * kinds to Credits.
 */
export function tabsWithContent(page) {
    const blocks = Array.from(page.querySelector(DETAILS_GROUP)?.children ?? []);
    const filled = blocks.map((block) => block.childElementCount > 0);
    const content = {
        'next-up': isShown(page.querySelector(NEXT_UP)),
        playback: isShown(page.querySelector(TRACK_SELECTIONS)),
        credits: filled.slice(0, -1).includes(true),
        info: filled.slice(-1).includes(true) || isShown(page.querySelector(ITEM_TAGS)) || isShown(page.querySelector(EXTERNAL_LINKS)),
    };
    return PANEL_TABS.map((tab) => tab.id).filter((id) => content[id]);
}

/** The tab to show: the chosen one while it has something to show, else the first that has, else none. */
export function chooseTab(chosen, available) {
    return available.includes(chosen) ? chosen : (available[0] ?? null);
}

/** Whether a text clamped to a few lines is cut off: its full height exceeds the shown one, as Jellyfin tests it. */
export function isCutOff(fullHeight, shownHeight) {
    return Math.abs(fullHeight - shownHeight) > CLAMP_TOLERANCE_PX;
}

/**
 * The label of the tags: Jellyfin's translated text in front of the tag links ("Tags: "), without the colon;
 * `fallback` where Jellyfin writes none.
 */
export function tagsLabel(text, fallback) {
    const label = String(text ?? '').trim().replace(/[:：]$/u, '').trim();
    return label || fallback;
}

/** A runtime as Jellyfin writes it on its pages ("44m", "2h 6m"; datetime.getDisplayDuration in 12.1). */
export function displayDuration(ticks) {
    const totalMinutes = Math.round(ticks / TICKS_PER_MINUTE) || 1;
    const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
    const minutes = totalMinutes % MINUTES_PER_HOUR;
    return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

/**
 * An episode's number as Jellyfin writes it ("S1:E3", "S1:E3-4"; itemHelper.getDisplayName). A special (season 0)
 * or an episode without numbers gets its season's name instead, if it has one.
 */
export function episodeCode(item) {
    if (item.ParentIndexNumber > 0 && item.IndexNumber != null) {
        const end = item.IndexNumberEnd ? `-${item.IndexNumberEnd}` : '';
        return `S${item.ParentIndexNumber}:E${item.IndexNumber}${end}`;
    }
    return item.SeasonName ?? '';
}

/**
 * What the paused player shows of an item: the title (an episode's show, as a movie's own name), the line under it
 * (an episode's number and name), the chips (year, runtime, age rating) and the overview. An episode without its
 * show's name keeps its own name as the title. Empty parts are empty strings.
 */
export function playerInfo(item) {
    const series = item.Type === 'Episode' ? item.SeriesName ?? '' : '';
    const episode = item.Type === 'Episode' ? [episodeCode(item), series ? item.Name : ''].filter(Boolean).join(EPISODE_SEPARATOR) : '';
    const year = item.ProductionYear ?? YEAR_PREFIX.exec(item.PremiereDate ?? '')?.[1];
    const runtime = item.RunTimeTicks ? displayDuration(item.RunTimeTicks) : '';
    const chips = [year ? String(year) : '', runtime, item.OfficialRating ?? ''].filter(Boolean);
    return { title: series || (item.Name ?? ''), episode, chips, overview: item.Overview ?? '' };
}

/**
 * The path of the picture for Jellyfin's up next card, or null: the episode after `playingId` among `episodes` (the
 * playing one and the one after it, in the show's order), if the card's `title` names it. The card names the item
 * Jellyfin will play next, which a playlist or shuffle can make another one. The episode's own picture, else its
 * show's thumb, else its show's backdrop.
 */
export function upNextPicturePath(episodes, playingId, title) {
    const index = episodes.findIndex((episode) => normalizeId(episode.Id) === normalizeId(playingId));
    const next = index >= 0 ? episodes[index + 1] : undefined;
    const picture = next?.Name && title.includes(next.Name) ? pictureOf(next) : null;
    if (!picture) {
        return null;
    }
    const query = new URLSearchParams({
        fillWidth: String(UP_NEXT_PICTURE_WIDTH), quality: String(UP_NEXT_PICTURE_QUALITY), tag: picture.tag,
    });
    return `Items/${encodeURIComponent(picture.id)}/Images/${picture.type}?${query}`;
}

/**
 * Whether `itemId` plays as the last item of `session`'s play queue (a SessionInfoDto), where Jellyfin's next track
 * button does nothing: null while the session shows no item or another one (the server may not know yet), false for
 * an empty queue or one that starts over at its end. The queue entry is found by its playlist item id, which tells
 * apart one item queued twice, else by the item's id.
 */
export function isLastInQueue(session, itemId) {
    if (!session || normalizeId(session.NowPlayingItem?.Id) !== normalizeId(itemId)) {
        return null;
    }
    const queue = session.NowPlayingQueue ?? [];
    if (queue.length === 0 || session.PlayState?.RepeatMode === REPEAT_ALL) {
        return false;
    }
    const last = queue[queue.length - 1];
    const playlistItemId = session.PlaylistItemId ?? session.PlayState?.PlaylistItemId;
    return playlistItemId ? last.PlaylistItemId === playlistItemId : normalizeId(last.Id) === normalizeId(itemId);
}

/** An episode's landscape picture as Jellyfin's API names it: whose it is, which type, and its tag. */
function pictureOf(episode) {
    if (episode.ImageTags?.Primary) {
        return { id: episode.Id, type: 'Primary', tag: episode.ImageTags.Primary };
    }
    if (episode.ParentThumbItemId && episode.ParentThumbImageTag) {
        return { id: episode.ParentThumbItemId, type: 'Thumb', tag: episode.ParentThumbImageTag };
    }
    const backdrop = episode.ParentBackdropImageTags?.[0];
    return episode.ParentBackdropItemId && backdrop ? { id: episode.ParentBackdropItemId, type: 'Backdrop', tag: backdrop } : null;
}

/**
 * The control bar's layout for the room it has (all in px): the design's one row with the transport in the middle and
 * the next track label; that row without the label; or two rows, the transport above the rest, with the label if it
 * fits there. `end` is the end group's width without the label, `label` the width the label adds.
 */
export function controlsLayout({ start, center, end, label }, gap, row) {
    const fitsOneRow = (side) => side + gap + center + gap + side <= row;
    if (fitsOneRow(Math.max(start, end + label))) {
        return { compact: false, stacked: false };
    }
    if (fitsOneRow(Math.max(start, end))) {
        return { compact: true, stacked: false };
    }
    return { compact: start + gap + end + label > row, stacked: true };
}

/* ---------- start-up ---------- */

function waitForApiClient(win) {
    return new Promise((resolve, reject) => {
        let polls = 0;
        const timer = win.setInterval(() => {
            polls += 1;
            if (win.ApiClient || polls >= API_CLIENT_MAX_POLLS) {
                win.clearInterval(timer);
                return win.ApiClient ? resolve(win.ApiClient) : reject(new Error('ApiClient not available'));
            }
            return undefined;
        }, API_CLIENT_POLL_MS);
    });
}

export async function start(win) {
    try {
        const apiClient = await waitForApiClient(win);
        const [config, strings] = await Promise.all([CONFIG_PATH, STRINGS_PATH].map((path) => fetchJson(win, apiClient, path)));
        startFeatures(win, apiClient, config, strings);
    } catch (error) {
        win.console.debug('Ambient Dark: client features not started', error);
    }
}

async function fetchJson(win, apiClient, path) {
    const response = await win.fetch(apiClient.getUrl(path));
    if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${path}`);
    }
    return response.json();
}

/** Starts what `config` (/AmbientDark/client-config) switches on, with its texts from `strings` (/AmbientDark/strings). */
export function startFeatures(win, apiClient, config, strings) {
    textTables.set(win.document, strings ?? {});
    watchLanguage(win);
    if (config.forceNoPagination) {
        startNoPagination(win, apiClient);
    }
    if (config.enableAlphaHighlight) {
        startAlphaHighlight(win);
    }
    if (config.alphaClickJumps) {
        win.addEventListener('click', (event) => onLetterClick(win, event), true);
    }
    if (config.enableAvatarGallery) {
        startAvatarGallery(win, apiClient);
    }
    const fit = tileNameFit(config);
    if (fit) {
        startTileNameFit(win, fit);
    }
    watchPlaybackInfo(win);
    startPageLayouts(win, apiClient);
}

/* ---------- texts ---------- */

/** The text of `key` in the document's language: Jellyfin writes the user's display language into <html lang>. */
function textOf(doc, key, args) {
    return translate(textTables.get(doc) ?? {}, doc.documentElement.lang, key, args);
}

/** Gives an element the text of `key` and marks it, so a change of language writes it again. */
function writeText(element, key) {
    element.setAttribute(TEXT_KEY_ATTRIBUTE, key);
    element.textContent = textOf(element.ownerDocument, key);
}

/** Gives an element the text of `key` as its aria-label and marks it, likewise. */
function writeAriaLabel(element, key) {
    element.setAttribute(ARIA_LABEL_KEY_ATTRIBUTE, key);
    element.setAttribute('aria-label', textOf(element.ownerDocument, key));
}

/**
 * Writes the marked texts again when <html lang> changes: Jellyfin sets it from the user's settings once they have
 * loaded and whenever the display language is changed, and keeps pages built before for going back.
 */
function watchLanguage(win) {
    const doc = win.document;
    const rewrite = () => {
        doc.querySelectorAll(`[${TEXT_KEY_ATTRIBUTE}]`)
            .forEach((element) => writeText(element, element.getAttribute(TEXT_KEY_ATTRIBUTE)));
        doc.querySelectorAll(`[${ARIA_LABEL_KEY_ATTRIBUTE}]`)
            .forEach((element) => writeAriaLabel(element, element.getAttribute(ARIA_LABEL_KEY_ATTRIBUTE)));
    };
    new win.MutationObserver(rewrite).observe(doc.documentElement, { attributes: true, attributeFilter: ['lang'] });
}

function observeDom(win, callback) {
    let timer = 0;
    const observer = new win.MutationObserver(() => {
        win.clearTimeout(timer);
        timer = win.setTimeout(callback, DOM_SETTLE_MS);
    });
    observer.observe(win.document.body, { childList: true, subtree: true });
}

/* ---------- no pagination ---------- */

function startNoPagination(win, apiClient) {
    const apply = () => {
        try {
            applyNoPagination(win.localStorage, apiClient.getCurrentUserId());
        } catch (error) {
            win.console.debug('Ambient Dark: page size not set', error);
        }
    };
    apply();
    win.setInterval(apply, PAGINATION_INTERVAL_MS);
}

/* ---------- A–Z bar ---------- */

const buttonLetter = (button) => (button.textContent || '').trim().toUpperCase();

function visibleCards(doc) {
    return Array.from(doc.querySelectorAll(CARDS_WITH_PREFIX)).filter((card) => card.offsetParent !== null);
}

function headerBottom(doc) {
    const header = doc.querySelector(HEADER_SELECTOR);
    return header ? header.getBoundingClientRect().bottom : 0;
}

function startAlphaHighlight(win) {
    let scheduled = false;
    const update = () => {
        scheduled = false;
        highlightCurrentLetter(win.document);
    };
    const schedule = () => {
        if (!scheduled) {
            scheduled = true;
            win.requestAnimationFrame(update);
        }
    };
    win.addEventListener('scroll', schedule, { capture: true, passive: true });
    win.addEventListener('resize', schedule, { passive: true });
    observeDom(win, schedule);
}

function highlightCurrentLetter(doc) {
    const buttons = Array.from(doc.querySelectorAll(LETTER_BUTTONS));
    if (buttons.length === 0) {
        return;
    }
    const cards = visibleCards(doc);
    const index = findFirstBelow(cards.length, (i) => cards[i].getBoundingClientRect().bottom, headerBottom(doc));
    const letter = index >= 0 ? letterForPrefix(cards[index].dataset.prefix) : null;
    for (const button of buttons) {
        button.classList.toggle(CURRENT_CLASS, letter !== null && buttonLetter(button) === letter);
    }
}

function onLetterClick(win, event) {
    const button = event.target instanceof win.Element ? event.target.closest(LETTER_BUTTONS) : null;
    if (!button) {
        return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    const doc = win.document;
    const cards = visibleCards(doc);
    const index = findJumpIndex(cards.map((card) => letterForPrefix(card.dataset.prefix)), buttonLetter(button));
    if (index >= 0) {
        cards[index].style.scrollMarginTop = `${headerBottom(doc)}px`;
        cards[index].scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
}

/* ---------- library tile names ---------- */

/**
 * Gives every library tile the scale its name needs in the design `fit` (the CSS multiplies the font size by it). A
 * name is measured once; Jellyfin re-renders the home page with new cards, which the DOM observer picks up.
 */
function startTileNameFit(win, fit) {
    const context = win.document.createElement('canvas').getContext('2d');
    if (!context) {
        return;
    }
    const measure = (text) => {
        context.font = fit.font;
        return context.measureText(text).width / TILE_FONT_SIZE_PX + text.length * fit.letterSpacingEm;
    };
    const fitAll = () => {
        for (const card of win.document.querySelectorAll(TILE_CARDS)) {
            fitTileName(win, card, fit, measure);
        }
    };
    fitAll();
    observeDom(win, fitAll);
}

async function fitTileName(win, card, fit, measure) {
    const name = card.querySelector(TILE_LABEL)?.getAttribute('aria-label');
    if (!name || card.dataset.ambientdarkFitted === name) {
        return;
    }
    card.dataset.ambientdarkFitted = name;
    try {
        // Measured in the fallback font until the tile font has loaded, which only some characters need.
        await win.document.fonts?.load(fit.font, name);
    } catch (error) {
        win.console.debug('Ambient Dark: tile font not loaded', error);
    }
    card.style.setProperty(TILE_NAME_SCALE, String(tileNameScale(name, measure, fit)));
}

/* ---------- page layouts: detail pages and the player ---------- */

let panelCount = 0;

/**
 * In the desktop and mobile layouts (PANEL_LAYOUTS):
 * - on a movie, series, season, episode, album, playlist or artist page (DETAIL_PAGE_KINDS), marks the page with its
 *   kind for 12-detail-layout.css and gathers Jellyfin's next episode, track pickers, credits, tags and links into a
 *   panel with tabs, which that section places next to the poster and the info, or under them on smaller screens. Each
 *   page shows the tabs it has content for. An album's page gets its artist's picture beside the artist's name, and
 *   its tracks without a number their place in the list;
 * - marks the playing track in the track lists of detail pages;
 * - in the video player, groups the controls and adds the playing item's info, which 12-player.css shows while the
 *   video is paused, and the next episode's picture to Jellyfin's up next card;
 * - arranges the now-playing bar for 12-now-playing.css.
 * Jellyfin looks the parts it fills up by class anywhere in the page, so it keeps filling them after the move.
 */
function startPageLayouts(win, apiClient) {
    const doc = win.document;
    const update = (changes) => {
        if (!PANEL_LAYOUTS.some((layout) => doc.documentElement.classList.contains(layout))) {
            return;
        }
        for (const page of doc.querySelectorAll(DETAIL_PAGES)) {
            updateDetailPage(apiClient, page, changes);
        }
        markPlayingTracks(doc);
        const player = doc.querySelector(SHOWN_PLAYER_PAGE);
        if (player) {
            updatePlayerPage(win, apiClient, player);
        }
        markPlayerState(doc, player);
        updateNowPlayingBar(doc);
    };
    update(allChanged());
    observeEachFrame(win, update);
}

/** The changes of observeEachFrame that stand for everything: the first run, a resize, fonts that have loaded. */
const allChanged = () => ({ everything: true, targets: new Set(), added: new Set() });

/**
 * Calls `callback(changes)` in the next frame after elements or classes change, the window is resized or fonts have
 * loaded, so the page is never painted half done. `changes` holds what changed since the last call: `targets`, the
 * elements whose classes or children changed, and `added`, the elements put in; or `everything`.
 */
function observeEachFrame(win, callback) {
    let scheduled = false;
    let changes = { everything: false, targets: new Set(), added: new Set() };
    const run = () => {
        scheduled = false;
        const done = changes;
        changes = { everything: false, targets: new Set(), added: new Set() };
        callback(done);
    };
    const schedule = () => {
        if (!scheduled) {
            scheduled = true;
            win.requestAnimationFrame(run);
        }
    };
    const observer = new win.MutationObserver((records) => {
        for (const record of records) {
            changes.targets.add(record.target);
            record.addedNodes.forEach((node) => changes.added.add(node));
        }
        schedule();
    });
    observer.observe(win.document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    const changeAll = () => {
        changes.everything = true;
        schedule();
    };
    win.addEventListener('resize', changeAll, { passive: true });
    win.document.fonts?.addEventListener('loadingdone', changeAll);
}

/** Whether `changes` (of observeEachFrame) reach into `element`: a change in it, or the element put in itself. */
function touches(changes, element) {
    if (changes.everything) {
        return true;
    }
    const inside = (node) => element.contains(node);
    return [...changes.targets].some(inside) || [...changes.added].some((node) => inside(node) || node.contains(element));
}

/** Panels whose height is still to be measured: something in them had focus when they changed. */
const staleHeights = new WeakSet();

/**
 * Brings a detail page up to date after `changes`. A hidden page (kept for going back) waits until it shows again;
 * the panel is measured only when something in it changed, or the whole page did: shown again, resized, new fonts.
 */
function updateDetailPage(apiClient, page, changes) {
    const existing = page.querySelector(`.${PANEL_CLASS}`);
    const stale = staleHeights.has(existing);
    if (page.classList.contains(JELLYFIN_HIDDEN_CLASS) || !(stale || touches(changes, page))) {
        return;
    }
    const kind = detailPageKind(page);
    markPageKind(page, kind);
    if (kind === ALBUM_KIND) {
        addArtistPicture(apiClient, page);
        numberUnnumberedTracks(page);
    }
    const panel = existing ?? (kind ? buildPanel(page.ownerDocument, page) : null);
    if (!panel) {
        return;
    }
    const whole = panel !== existing || changes.targets.has(page);
    const panelChanged = whole || stale || touches(changes, panel);
    if (panelChanged) {
        updatePanel(panel, page);
    }
    updateOverviewExpand(page, changes, panelChanged);
}

/**
 * Writes `kind` into the page's PAGE_KIND_ATTRIBUTE, or removes it for null. Jellyfin fills a page bit by bit and
 * keeps it for going back, so the kind is written again whenever the page changes; an unchanged one is left alone.
 */
function markPageKind(page, kind) {
    if (!kind) {
        page.removeAttribute(PAGE_KIND_ATTRIBUTE);
    } else if (page.getAttribute(PAGE_KIND_ATTRIBUTE) !== kind) {
        page.setAttribute(PAGE_KIND_ATTRIBUTE, kind);
    }
}

/**
 * Shows Jellyfin's "Show more" under a clamped overview exactly while the text is cut off. Jellyfin tests that once,
 * as it fills the page; the panel narrows the middle column afterwards, which can cut the text off with the link
 * still hidden. An overview the user has opened is left alone. Measuring lays the page out, so an overview is
 * measured only after `changes` in it or when `always` (the panel changed, which can change the overview's width).
 */
function updateOverviewExpand(page, changes, always) {
    for (const overview of page.querySelectorAll(`${OVERVIEW}.${OVERVIEW_CLAMP_CLASS}`)) {
        if (always || touches(changes, overview)) {
            const expand = overview.parentElement.querySelector(OVERVIEW_EXPAND);
            expand?.classList.toggle(JELLYFIN_HIDDEN_CLASS, !isCutOff(overview.scrollHeight, overview.offsetHeight));
        }
    }
}

function buildPanel(doc, page) {
    const host = page.querySelector(PANEL_HOST);
    if (!host) {
        return null;
    }
    panelCount += 1;
    const panel = createElement(doc, 'aside', PANEL_CLASS);
    writeAriaLabel(panel, PANEL_LABEL_KEY);
    const tabs = createElement(doc, 'div', PANEL_TABS_CLASS);
    tabs.setAttribute('role', 'tablist');
    const body = createElement(doc, 'div', PANEL_BODY_CLASS);
    body.id = `ambientdark-detail-${panelCount}`;
    body.setAttribute('role', 'tabpanel');
    tabs.append(...PANEL_TABS.map((tab) => createTab(doc, tab, body.id)));
    tabs.addEventListener('click', (event) => onTabClick(panel, event));
    body.append(...PANEL_PARTS.map((selector) => page.querySelector(selector)).filter(Boolean));
    panel.append(tabs, body);
    host.append(panel);
    return panel;
}

function createTab(doc, tab, bodyId) {
    const button = createElement(doc, 'button', PANEL_TAB_CLASS);
    writeText(button, tab.key);
    button.type = 'button';
    button.id = `${bodyId}-${tab.id}`;
    button.dataset.tab = tab.id;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', bodyId);
    return button;
}

/** A click on a tab: the panel remembers the choice, so the tab comes back when Jellyfin re-renders the parts. */
function onTabClick(panel, event) {
    const button = event.target.closest?.(`.${PANEL_TAB_CLASS}`);
    if (button) {
        panel.dataset.chosen = button.dataset.tab;
        selectTab(panel, button.dataset.tab);
    }
}

function updatePanel(panel, page) {
    const available = tabsWithContent(page);
    for (const button of panel.querySelectorAll(`.${PANEL_TAB_CLASS}`)) {
        button.hidden = !available.includes(button.dataset.tab);
    }
    panel.querySelector(`.${PANEL_TABS_CLASS}`).hidden = available.length < MIN_TABS_FOR_BAR;
    const tags = page.querySelector(ITEM_TAGS);
    tags?.setAttribute(PANEL_LABEL_ATTRIBUTE, tagsLabel(leadingText(tags), textOf(panel.ownerDocument, TAGS_LABEL_KEY)));
    const tab = chooseTab(panel.dataset.chosen, available);
    panel.hidden = tab === null;
    fitPanelHeight(panel, available);
    selectTab(panel, tab);
}

/**
 * Gives the panel body the height of its tallest tab, so the panel keeps its size when the tab changes and the rows
 * under it stay put. Each tab is shown and measured before the frame is painted; the caller then shows the chosen one.
 * Beside a poster the CSS caps the panel at the poster's height, and a taller tab scrolls.
 *
 * While something in the body has focus the height stays as it is: showing the other tabs would hide it for a moment,
 * which closes an open track picker. Jellyfin marks a picker's label when it gains focus, so every click on a picker
 * would otherwise close its own dropdown. The panel stays in staleHeights until it is measured, at the next change
 * after the focus has left.
 */
function fitPanelHeight(panel, available) {
    const body = panel.querySelector(`.${PANEL_BODY_CLASS}`);
    if (body.contains(panel.ownerDocument.activeElement)) {
        staleHeights.add(panel);
        return;
    }
    staleHeights.delete(panel);
    body.style.height = '';
    body.style.flexShrink = MEASURE_WITHOUT_SHRINK;
    const heights = available.map((id) => {
        panel.dataset.tab = id;
        return body.getBoundingClientRect().height;
    });
    body.style.flexShrink = '';
    const tallest = Math.ceil(Math.max(0, ...heights));
    if (tallest > 0) {
        body.style.height = `${tallest}px`;
    }
}

function selectTab(panel, id) {
    panel.dataset.tab = id ?? '';
    for (const button of panel.querySelectorAll(`.${PANEL_TAB_CLASS}`)) {
        const selected = button.dataset.tab === id;
        button.setAttribute('aria-selected', String(selected));
        if (selected) {
            panel.querySelector(`.${PANEL_BODY_CLASS}`).setAttribute('aria-labelledby', button.id);
        }
    }
}

/** The text an element starts with, such as Jellyfin's "Tags: " in front of the tag links. */
function leadingText(element) {
    const first = element.firstChild;
    return first !== null && first.nodeType === first.TEXT_NODE ? first.textContent : '';
}

/* ---------- video player ---------- */

/**
 * Writes onto <html> whether the player shows paused (PLAYER_PAUSED_ATTRIBUTE) and whether it shows the playing item's
 * info then (PLAYER_PAUSED_INFO_ATTRIBUTE): 12-player.css dims the picture, shows the info and empties the top bar,
 * which lies outside the player page. It also writes whether the controls show (PLAYER_CONTROLS_ATTRIBUTE) and the up
 * next card does (markUpNext), which the skip button in the page's body follows. Asking the page with :has() instead
 * made every style update in the player several times slower. `player` is the player page on screen; without one
 * nothing is paused or shown.
 */
function markPlayerState(doc, player) {
    const root = doc.documentElement;
    const paused = player !== null && player.querySelector(PAUSED_ICON) !== null;
    const info = paused ? player.querySelector(`.${PLAYER_INFO_CLASS}`) : null;
    root.toggleAttribute(PLAYER_PAUSED_ATTRIBUTE, paused);
    root.toggleAttribute(PLAYER_PAUSED_INFO_ATTRIBUTE, info !== null && !info.hidden);
    root.toggleAttribute(PLAYER_CONTROLS_ATTRIBUTE, isShownBy(player?.querySelector(OSD_BOTTOM), OSD_BOTTOM_HIDDEN_CLASS));
    markUpNext(root, player?.querySelector(UP_NEXT_CARD));
}

/** Whether Jellyfin shows `element`: there, without its `hide` class and without `hiddenClass`, its fade-out class. */
function isShownBy(element, hiddenClass) {
    return Boolean(element) && !element.classList.contains(JELLYFIN_HIDDEN_CLASS) && !element.classList.contains(hiddenClass);
}

/**
 * Writes onto <html> whether the up next card shows (PLAYER_UP_NEXT_ATTRIBUTE) and, while it does, its height
 * (UP_NEXT_HEIGHT_PROPERTY): the skip button goes above it. Jellyfin shows the card only while the controls are hidden.
 */
function markUpNext(root, card) {
    const shown = isShownBy(card, UP_NEXT_HIDDEN_CLASS);
    root.toggleAttribute(PLAYER_UP_NEXT_ATTRIBUTE, shown);
    const height = shown ? Math.round(card.getBoundingClientRect().height) : 0;
    if (height > 0) {
        setStyleProperty(root, UP_NEXT_HEIGHT_PROPERTY, `${height}px`);
    }
}

/** Sets a CSS property on `element`'s style, leaving an unchanged one alone. */
function setStyleProperty(element, name, value) {
    if (element.style.getPropertyValue(name) !== value) {
        element.style.setProperty(name, value);
    }
}

/**
 * Runs on every change in the page while it is open, so it only writes what has changed: each write would wake the
 * DOM observer again. The playing item's info loads once per item.
 */
function updatePlayerPage(win, apiClient, page) {
    arrangeControls(win.document, page);
    watchSliders(win, page);
    layoutControls(win, page);
    const info = page.querySelector(`.${PLAYER_INFO_CLASS}`) ?? createPlayerInfo(win.document, page);
    writeControlsHeight(page);
    showEndsAt(info, page);
    updateUpNext(win, apiClient, page, info);
    const itemId = page.querySelector(PLAYING_ITEM_BUTTON)?.dataset.id ?? '';
    if (info.dataset.itemId === itemId) {
        return;
    }
    info.dataset.itemId = itemId;
    delete info.dataset.seriesId;
    info.hidden = true;
    page.querySelector(NEXT_TRACK_BUTTON)?.classList.remove(LAST_ITEM_CLASS);
    if (itemId) {
        loadPlayingItem(win, apiClient, page, itemId);
        loadQueuePosition(win, apiClient, page, itemId);
    }
}

/**
 * Moves Jellyfin's controls into the groups of OSD_GROUPS and labels the next track button, once per player page. The
 * volume and its mute button stay where they are (OSD_VOLUME).
 */
function arrangeControls(doc, page) {
    const buttons = page.querySelector(OSD_BUTTONS);
    if (!buttons || buttons.classList.contains(OSD_BUTTONS_CLASS)) {
        return;
    }
    const groups = new Map(OSD_GROUPS.map(({ id }) => [id, createElement(doc, 'div', `${OSD_GROUP_CLASS} ${OSD_GROUP_CLASS}-${id}`)]));
    for (const { id, parts } of OSD_GROUPS) {
        groups.get(id).append(...parts.map((selector) => buttons.querySelector(selector)).filter(Boolean));
    }
    const others = [...buttons.querySelectorAll('button')].filter((button) => !button.closest(OSD_VOLUME));
    groups.get(OSD_OTHERS_GROUP).append(...others);
    buttons.append(...groups.values());
    const next = buttons.querySelector(NEXT_TRACK_BUTTON);
    const name = next?.getAttribute('aria-label');
    if (name) {
        // The button keeps its name for screen readers; the label only shows it.
        const label = createElement(doc, 'span', OSD_LABEL_CLASS, name);
        label.setAttribute('aria-hidden', 'true');
        next.prepend(label);
    }
    buttons.classList.add(OSD_BUTTONS_CLASS);
}

/**
 * Puts the listeners on the player's sliders, once per slider: each one keeps the focus while it is pressed, and the
 * seek slider's fill follows a drag.
 */
function watchSliders(win, page) {
    for (const selector of OSD_SLIDERS) {
        const slider = page.querySelector(selector);
        if (!slider || watchedSliders.has(slider)) {
            continue;
        }
        watchedSliders.add(slider);
        slider.addEventListener('pointerdown', () => holdFocusWhilePressed(win, slider), { passive: true });
        if (selector === SEEK_SLIDER) {
            slider.addEventListener('input', () => fillSlider(slider), { passive: true });
        }
    }
}

/**
 * Lets a pressed slider keep the focus until the press ends. Since 10.10 Jellyfin moves the focus to the play button
 * whenever the mouse moves or the seek bubble changes, unless its focus code takes the focused element as focusable,
 * and it never takes a range input as such. Firefox ends a slider's drag when the slider loses the focus, so the
 * slider stopped after a few pixels while its bubble went on following the mouse. With Jellyfin's mark on the slider,
 * Jellyfin keeps the focus on it.
 */
function holdFocusWhilePressed(win, slider) {
    if (slider.classList.contains(JELLYFIN_FOCUSABLE_CLASS)) {
        // Jellyfin's own mark (its TV layout sets it), or a press whose end is still to come.
        return;
    }
    slider.classList.add(JELLYFIN_FOCUSABLE_CLASS);
    const pressEnd = new win.AbortController();
    const release = () => {
        slider.classList.remove(JELLYFIN_FOCUSABLE_CLASS);
        pressEnd.abort();
    };
    for (const type of PRESS_END_EVENTS) {
        win.addEventListener(type, release, { capture: true, passive: true, signal: pressEnd.signal });
    }
}

/**
 * Sets the fill of an emby-slider to its value; an unchanged width is left alone, so the page isn't touched. The
 * player's seek slider gets it on each input event, so its fill follows a drag as the thumb does: Jellyfin moves it
 * only once the drag ends, so until then the bar showed the old position. Jellyfin sets it again when the drag ends
 * and as the video plays.
 */
function fillSlider(slider) {
    const fill = slider.parentElement?.querySelector(SLIDER_FILL);
    const width = `${sliderPercent(slider.value, slider.min, slider.max)}%`;
    if (fill && fill.style.width !== width) {
        fill.style.width = width;
    }
}

/**
 * Fills Jellyfin's Playback Info panel as soon as it opens. Jellyfin fills it on the player's time updates only, and a
 * paused player sends none, so the panel opened while paused as an empty box with its close button until the video
 * played again. The panel starts listening to the player's time updates the moment it opens, through Jellyfin's event
 * helper (window.Events, the object the web client's own code uses); Jellyfin doesn't share the player otherwise. So
 * `on` is wrapped: a time update listener added while a panel is open gets one time update on that same object, once
 * the caller is done. That works in the browser and in Jellyfin Desktop, whose player has no video element in the
 * page. The time is the same, so the rest of the player stays as it is; the progress report Jellyfin may send carries
 * the same position. Without the helper nothing is wrapped.
 */
function watchPlaybackInfo(win) {
    const events = win.Events;
    if (typeof events?.on !== 'function' || typeof events.trigger !== 'function') {
        return;
    }
    const on = events.on;
    events.on = function onFillingPlaybackInfo(target, type, ...rest) {
        const result = on.call(this, target, type, ...rest);
        if (type === TIME_UPDATE && win.document.querySelector(OPEN_PLAYBACK_INFO)) {
            win.queueMicrotask(() => sendTimeUpdate(win, events, target));
        }
        return result;
    };
}

function sendTimeUpdate(win, events, player) {
    try {
        events.trigger(player, TIME_UPDATE);
    } catch (error) {
        win.console.debug('Ambient Dark: Playback Info not filled', error);
    }
}

/** Where `value` sits between `min` and `max`, in percent; an input's empty min and max are 0 and 100. */
export function sliderPercent(value, min, max) {
    const low = Number.parseFloat(min) || 0;
    const high = max === '' ? PERCENT : Number.parseFloat(max);
    if (!(high > low)) {
        return 0;
    }
    return Math.min(Math.max(((Number.parseFloat(value) - low) / (high - low)) * PERCENT, 0), PERCENT);
}

/**
 * Picks the bar's layout (controlsLayout) from the widths of the groups' visible controls. Those don't change with the
 * layout, and the label is measured while it is hidden too, so the choice doesn't flip back and forth. The start side
 * is the volume's column and the start group.
 */
function layoutControls(win, page) {
    const buttons = page.querySelector(`.${OSD_BUTTONS_CLASS}`);
    const row = buttons?.clientWidth ?? 0;
    if (row === 0) {
        return;
    }
    const [start, center, end] = OSD_GROUPS.map(({ id }) => groupWidth(win, buttons.querySelector(`.${OSD_GROUP_CLASS}-${id}`)));
    const gap = cssPixels(win.getComputedStyle(buttons).columnGap);
    const volume = buttons.querySelector(`:scope > ${OSD_VOLUME}`);
    const compact = buttons.classList.contains(OSD_COMPACT_CLASS);
    const label = labelWidth(buttons, compact);
    const startSide = isDisplayed(win, volume) ? outerWidth(win, volume) + gap + start : start;
    const widths = { start: startSide, center, end: compact ? end : end - label, label };
    const layout = controlsLayout(widths, gap, row);
    buttons.classList.toggle(OSD_COMPACT_CLASS, layout.compact);
    buttons.classList.toggle(OSD_STACKED_CLASS, layout.stacked);
}

/** The width a group's controls take in one line: the ones Jellyfin hides left out, the gaps between them counted. */
function groupWidth(win, group) {
    const shown = [...group.children].filter((child) => isDisplayed(win, child));
    const gaps = Math.max(shown.length - 1, 0) * cssPixels(win.getComputedStyle(group).columnGap);
    return shown.reduce((sum, child) => sum + outerWidth(win, child), 0) + gaps;
}

function isDisplayed(win, element) {
    return Boolean(element) && win.getComputedStyle(element).display !== 'none';
}

/** A shown element's width with its margins. */
function outerWidth(win, element) {
    const style = win.getComputedStyle(element);
    return element.offsetWidth + cssPixels(style.marginLeft) + cssPixels(style.marginRight);
}

/**
 * The width the next track label adds to its button: shown, exactly what makes the button wider than a circle;
 * hidden, the label's own width, which is a little more, so the label only comes back where it fits.
 */
function labelWidth(buttons, compact) {
    const next = buttons.querySelector(NEXT_TRACK_BUTTON);
    const label = next?.querySelector(`.${OSD_LABEL_CLASS}`);
    if (!label || next.offsetWidth === 0) {
        return 0;
    }
    return compact ? label.offsetWidth : next.offsetWidth - next.offsetHeight;
}

function cssPixels(value) {
    return Number.parseFloat(value) || 0;
}

/**
 * Keeps the paused info and the skip button above the controls, however many rows they take: writes the controls'
 * height from the bottom edge onto <html> while they show (the skip button is outside the player page). Jellyfin hides
 * them after a few idle seconds; the info then stays where it was.
 */
function writeControlsHeight(page) {
    const bottom = page.querySelector(OSD_BOTTOM);
    const controls = bottom?.querySelector(OSD_CONTROLS);
    if (!controls || bottom.classList.contains(JELLYFIN_HIDDEN_CLASS)) {
        return;
    }
    const edge = bottom.getBoundingClientRect();
    if (edge.height === 0) {
        return;
    }
    const height = `${Math.round(edge.bottom - controls.getBoundingClientRect().top)}px`;
    setStyleProperty(page.ownerDocument.documentElement, OSD_HEIGHT_PROPERTY, height);
}

/** The info shown while paused, hidden until the playing item has loaded; it goes in front of the controls. */
function createPlayerInfo(doc, page) {
    const info = createElement(doc, 'section', PLAYER_INFO_CLASS);
    info.hidden = true;
    const chips = createElement(doc, 'ul', PLAYER_CHIPS_CLASS);
    chips.append(createElement(doc, 'li', `${PLAYER_CHIP_CLASS} ${PLAYER_ENDS_AT_CLASS}`));
    info.append(
        createElement(doc, 'h2', PLAYER_TITLE_CLASS),
        createElement(doc, 'p', PLAYER_EPISODE_CLASS),
        chips,
        createElement(doc, 'p', PLAYER_OVERVIEW_CLASS),
    );
    const bottom = page.querySelector(OSD_BOTTOM);
    if (bottom) {
        bottom.before(info);
    } else {
        page.append(info);
    }
    return info;
}

/** The end time as the last chip: Jellyfin's own text ("Ends at 9:52 PM", translated), without its leading spaces. */
function showEndsAt(info, page) {
    const chip = info.querySelector(`.${PLAYER_ENDS_AT_CLASS}`);
    const text = page.querySelector(ENDS_AT_TEXT)?.textContent.trim() ?? '';
    if (chip.textContent !== text) {
        chip.textContent = text;
    }
    chip.hidden = text === '';
}

async function loadPlayingItem(win, apiClient, page, itemId) {
    const query = new URLSearchParams({ userId: apiClient.getCurrentUserId() });
    try {
        const response = await authorizedFetch(win, apiClient, `Items/${encodeURIComponent(itemId)}?${query}`);
        const item = await response.json();
        const info = page.querySelector(`.${PLAYER_INFO_CLASS}`);
        // Another item may have started while this one loaded.
        if (info?.dataset.itemId === itemId) {
            info.dataset.seriesId = item.SeriesId ?? '';
            fillPlayerInfo(info, playerInfo(item));
        }
    } catch (error) {
        win.console.debug('Ambient Dark: playing item not loaded', error);
    }
}

/**
 * Hides the next track button on the queue's last item (see LAST_ITEM_CLASS). The browser's own session is the one
 * with its device id; without one, or while the server doesn't answer, the button stays as Jellyfin shows it.
 */
async function loadQueuePosition(win, apiClient, page, itemId) {
    const deviceId = apiClient.deviceId?.();
    if (!deviceId) {
        return;
    }
    const path = `${SESSIONS_PATH}?${new URLSearchParams({ deviceId })}`;
    try {
        for (let attempt = 1; attempt <= SESSION_ATTEMPTS; attempt += 1) {
            const sessions = await (await authorizedFetch(win, apiClient, path)).json();
            const last = isLastInQueue(Array.isArray(sessions) ? sessions[0] : null, itemId);
            // Another item may have started meanwhile.
            if (last !== null || page.querySelector(`.${PLAYER_INFO_CLASS}`)?.dataset.itemId !== itemId) {
                markLastItem(page, itemId, last === true);
                return;
            }
            await new Promise((resolve) => win.setTimeout(resolve, SESSION_RETRY_DELAY_MS));
        }
    } catch (error) {
        win.console.debug('Ambient Dark: play queue not loaded', error);
    }
}

/** Marks the next track button while `itemId` still plays: a class change, so the bar lays its controls out again. */
function markLastItem(page, itemId, last) {
    const next = page.querySelector(NEXT_TRACK_BUTTON);
    if (next && page.querySelector(`.${PLAYER_INFO_CLASS}`)?.dataset.itemId === itemId) {
        next.classList.toggle(LAST_ITEM_CLASS, last);
    }
}

function fillPlayerInfo(info, { title, episode, chips, overview }) {
    const doc = info.ownerDocument;
    showText(info.querySelector(`.${PLAYER_TITLE_CLASS}`), title);
    showText(info.querySelector(`.${PLAYER_EPISODE_CLASS}`), episode);
    showText(info.querySelector(`.${PLAYER_OVERVIEW_CLASS}`), overview);
    const endsAt = info.querySelector(`.${PLAYER_ENDS_AT_CLASS}`);
    for (const chip of info.querySelectorAll(`.${PLAYER_CHIP_CLASS}:not(.${PLAYER_ENDS_AT_CLASS})`)) {
        chip.remove();
    }
    endsAt.before(...chips.map((text) => createElement(doc, 'li', PLAYER_CHIP_CLASS, text)));
    info.hidden = title === '';
}

function showText(element, text) {
    element.textContent = text;
    element.hidden = text === '';
}

/** Per up next card: the title its picture is for, and the picture's address ('' for none). */
const upNextPictures = new WeakMap();

/**
 * Puts the next episode's picture into Jellyfin's up next card, which names the next item but shows no picture.
 * Jellyfin writes the card anew for each next item, so the picture goes back in whenever it is missing; it is looked up
 * once per title. The playing item must have loaded first: only an episode (with its show's id) has a next episode.
 */
function updateUpNext(win, apiClient, page, info) {
    const card = page.querySelector(UP_NEXT_CARD);
    const title = card?.querySelector(UP_NEXT_TITLE)?.textContent.trim() ?? '';
    const seriesId = info.dataset.seriesId;
    if (title === '' || seriesId === undefined) {
        return;
    }
    const known = upNextPictures.get(card);
    if (known?.title === title) {
        addUpNextPicture(card, known);
        return;
    }
    const entry = { title, src: '' };
    upNextPictures.set(card, entry);
    if (seriesId !== '') {
        loadUpNextPicture(win, apiClient, info, card, entry);
    }
}

async function loadUpNextPicture(win, apiClient, info, card, entry) {
    const playingId = info.dataset.itemId;
    const query = new URLSearchParams({
        userId: apiClient.getCurrentUserId(), startItemId: playingId, limit: String(UP_NEXT_EPISODES),
    });
    try {
        const response = await authorizedFetch(win, apiClient, `Shows/${encodeURIComponent(info.dataset.seriesId)}/Episodes?${query}`);
        const { Items: episodes = [] } = await response.json();
        const path = upNextPicturePath(episodes, playingId, entry.title);
        entry.src = path ? apiClient.getUrl(path) : '';
        // The card may name another item by now.
        if (upNextPictures.get(card) === entry) {
            addUpNextPicture(card, entry);
        }
    } catch (error) {
        win.console.debug('Ambient Dark: up next picture not loaded', error);
    }
}

/**
 * The picture as the card's first part, decorative (the card names the item). One that fails to load is taken out
 * and stays out for that title.
 */
function addUpNextPicture(card, entry) {
    if (entry.src === '' || card.querySelector(`.${UP_NEXT_PICTURE_CLASS}`)) {
        return;
    }
    const picture = createElement(card.ownerDocument, 'img', UP_NEXT_PICTURE_CLASS);
    picture.alt = '';
    picture.decoding = 'async';
    picture.addEventListener('error', () => {
        entry.src = '';
        picture.remove();
    });
    picture.src = entry.src;
    card.prepend(picture);
}

/* ---------- music: album artist, track numbers and playing track ---------- */

/** The artist's id in Jellyfin's link to the artist's page ("#/details?id=…&serverId=…"), or null. */
export function artistIdFromHref(href) {
    const match = ARTIST_ID_PARAMETER.exec(String(href ?? ''));
    return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Puts the first artist's picture in front of the artist's name above an album's title, as a small decorative circle
 * (the name says who it is). Jellyfin writes the name line anew as it fills the page, so the picture goes back in
 * whenever it is missing. An artist without a picture makes the request fail: the picture is taken out and not asked
 * for again.
 */
function addArtistPicture(apiClient, page) {
    const link = page.querySelector(ALBUM_ARTIST_LINK);
    const artistId = artistIdFromHref(link?.getAttribute('href'));
    if (!artistId || missingArtistPictures.has(artistId) || link.querySelector(`.${ARTIST_PICTURE_CLASS}`)) {
        return;
    }
    const query = new URLSearchParams({
        fillWidth: String(ARTIST_PICTURE_SIZE), fillHeight: String(ARTIST_PICTURE_SIZE), quality: String(ARTIST_PICTURE_QUALITY),
    });
    const picture = createElement(page.ownerDocument, 'img', ARTIST_PICTURE_CLASS);
    picture.alt = '';
    picture.decoding = 'async';
    picture.addEventListener('error', () => {
        missingArtistPictures.add(artistId);
        picture.remove();
    });
    picture.src = apiClient.getUrl(`Items/${encodeURIComponent(artistId)}/Images/Primary?${query}`);
    link.prepend(picture);
}

/**
 * Gives each track of an album without a number in its tags its place in the list (1, 2, 3 …), as the CSS counts a
 * playlist's tracks: Jellyfin leaves the number column empty for those. A number Jellyfin wrote stays. Jellyfin writes
 * the list anew when it changes, so a number written here never outlives its row.
 */
function numberUnnumberedTracks(page) {
    page.querySelectorAll(ALBUM_TRACK_ROWS).forEach((row, index) => {
        const cell = row.querySelector(TRACK_NUMBER);
        if (cell && cell.textContent.trim() === '') {
            cell.textContent = String(index + 1);
        }
    });
}

/**
 * Marks the rows of the playing item in the track lists of detail pages (an album's tracks), and whether it is paused,
 * for 12-detail-layout.css. The playing item is the one the now-playing bar shows; with the bar hidden nothing plays.
 * A row's classes change only when its state does, so the page isn't touched on every frame.
 */
function markPlayingTracks(doc) {
    const playingId = doc.querySelector(NOW_PLAYING_ITEM)?.getAttribute('data-id') ?? '';
    const paused = playingId !== '' && doc.querySelector(NOW_PLAYING_PAUSED) !== null;
    for (const row of doc.querySelectorAll(`.${PLAYING_TRACK_CLASS}`)) {
        if (row.getAttribute('data-id') !== playingId) {
            row.classList.remove(PLAYING_TRACK_CLASS, PAUSED_TRACK_CLASS);
        }
    }
    if (playingId === '') {
        return;
    }
    for (const row of doc.querySelectorAll(TRACK_ROWS)) {
        if (row.getAttribute('data-id') === playingId) {
            markPlayingRow(row, paused);
        }
    }
}

function markPlayingRow(row, paused) {
    if (!row.classList.contains(PLAYING_TRACK_CLASS)) {
        row.classList.add(PLAYING_TRACK_CLASS);
    }
    if (row.classList.contains(PAUSED_TRACK_CLASS) !== paused) {
        row.classList.toggle(PAUSED_TRACK_CLASS, paused);
    }
}

/* ---------- now-playing bar ---------- */

/**
 * Brings Jellyfin's now-playing bar into the design of 12-now-playing.css: arranges it once, then copies the time
 * Jellyfin writes ("1:47 / 4:18") into the two times beside the seek slider whenever it changes.
 */
function updateNowPlayingBar(doc) {
    const bar = doc.querySelector(NOW_PLAYING_BAR);
    if (!bar) {
        return;
    }
    if (!bar.classList.contains(NOW_PLAYING_ARRANGED_CLASS)) {
        arrangeNowPlayingBar(doc, bar);
    }
    showNowPlayingTimes(bar);
    fillBarSliders(bar);
}

/**
 * Keeps the fill of the bar's seek and volume sliders at their value, which Jellyfin no longer draws once the sliders
 * are moved (NOW_PLAYING_SLIDERS). Jellyfin writes the time each time it sets the position, which wakes the script; a
 * drag, which Jellyfin's time leaves alone, is followed by the slider's input events.
 */
function fillBarSliders(bar) {
    for (const selector of NOW_PLAYING_SLIDERS) {
        const slider = bar.querySelector(selector);
        if (slider && !filledBarSliders.has(slider)) {
            filledBarSliders.add(slider);
            slider.addEventListener('input', () => fillSlider(slider), { passive: true });
        }
        if (slider) {
            fillSlider(slider);
        }
    }
}

/**
 * Moves Jellyfin's parts of the bar where the design has them: shuffle and repeat around the transport, the seek
 * slider into a row under it between the two times, the favourite button next to the track's name, and the mute
 * button and volume slider into one pill. Jellyfin keeps its own references to these parts and looks them up by class
 * in the bar, so they keep working where they are. A bar without one of the main parts is left as it is.
 */
function arrangeNowPlayingBar(doc, bar) {
    const [info, center, position] = [NOW_PLAYING_INFO, NOW_PLAYING_CENTER, NOW_PLAYING_POSITION].map((selector) => bar.querySelector(selector));
    if (!info || !center || !position) {
        return;
    }
    const shuffle = bar.querySelector(NOW_PLAYING_SHUFFLE);
    const repeat = bar.querySelector(NOW_PLAYING_REPEAT);
    const time = center.querySelector(NOW_PLAYING_TIME);
    if (shuffle) {
        center.prepend(shuffle);
    }
    if (repeat) {
        center.insertBefore(repeat, time);
    }
    const seek = createElement(doc, 'div', NOW_PLAYING_SEEK_CLASS);
    seek.append(createElement(doc, 'span', NOW_PLAYING_TIME_CLASS), position, createElement(doc, 'span', NOW_PLAYING_TIME_CLASS));
    center.after(seek);
    const favorite = bar.querySelector(NOW_PLAYING_FAVORITE);
    if (favorite) {
        info.append(favorite);
    }
    groupVolume(doc, bar);
    bar.classList.add(NOW_PLAYING_ARRANGED_CLASS);
}

/** Puts the bar's mute button and volume slider into one pill, where the mute button was. */
function groupVolume(doc, bar) {
    const mute = bar.querySelector(NOW_PLAYING_MUTE);
    const volume = bar.querySelector(NOW_PLAYING_VOLUME);
    if (!mute || !volume) {
        return;
    }
    const pill = createElement(doc, 'div', NOW_PLAYING_VOLUME_CLASS);
    mute.before(pill);
    pill.append(mute, volume);
}

/** Splits Jellyfin's "1:47 / 4:18" into the time played and the length, each beside the seek slider. */
function showNowPlayingTimes(bar) {
    const [played, length] = bar.querySelectorAll(`.${NOW_PLAYING_TIME_CLASS}`);
    if (!played || !length) {
        return;
    }
    const [playedText = '', lengthText = ''] = (bar.querySelector(NOW_PLAYING_TIME)?.textContent ?? '').split(NOW_PLAYING_TIME_SEPARATOR);
    setText(played, playedText);
    setText(length, lengthText);
}

/** Writes `text` into `element` only when it differs, so an unchanged time causes no change in the page. */
function setText(element, text) {
    if (element.textContent !== text) {
        element.textContent = text;
    }
}

/* ---------- avatar gallery ---------- */

/** Per window: the gallery pick handed to the profile page, as { file, pick }. */
const pendingPicks = new WeakMap();

function startAvatarGallery(win, apiClient) {
    const ensure = () => {
        hookImageCalls(win, win.ApiClient);
        addAvatarButton(win, apiClient);
    };
    observeDom(win, ensure);
    win.addEventListener('hashchange', ensure);
    ensure();
}

/*
 * Jellyfin's profile page sets and removes the picture with window.ApiClient.uploadUserImage and
 * deleteUserImage (jellyfin-web 12.1). Ambient Dark wraps both on that object:
 * - a gallery pick handed to the page is saved by Ambient Dark's apply endpoint, not by Jellyfin's upload
 *   (which the server refuses for non-admins while own uploads are off);
 * - the top-bar avatar follows the change; Jellyfin itself only updates it on the next page load.
 */
function hookImageCalls(win, client) {
    const hookable = typeof client?.uploadUserImage === 'function' && typeof client.deleteUserImage === 'function';
    if (!hookable || client[IMAGE_HOOKS_MARKER]) {
        return;
    }
    const upload = client.uploadUserImage;
    const remove = client.deleteUserImage;
    const isOwn = (userId) => normalizeId(userId) === normalizeId(client.getCurrentUserId());
    client.uploadUserImage = async (userId, imageType, file) => {
        const pending = pendingPicks.get(win);
        const result = pending && isSameFile(pending.file, file)
            ? await pending.pick.apply()
            : await upload.call(client, userId, imageType, file);
        if (isOwn(userId)) {
            showInTopBar(win, file);
        }
        return result;
    };
    client.deleteUserImage = async (userId, ...rest) => {
        const result = await remove.call(client, userId, ...rest);
        if (isOwn(userId)) {
            showNoPictureInTopBar(win);
        }
        return result;
    };
    client[IMAGE_HOOKS_MARKER] = true;
}

function visibleProfilePage(doc) {
    return Array.from(doc.querySelectorAll(PROFILE_PAGE)).find((element) => element.offsetParent !== null);
}

function addAvatarButton(win, apiClient) {
    const doc = win.document;
    const page = visibleProfilePage(doc);
    const anchor = page?.querySelector('#btnDeleteImage') ?? page?.querySelector('#btnAddImage');
    if (!anchor || page.querySelector(`.${AVATAR_BUTTON_CLASS}`)) {
        return;
    }
    if (!isOwnProfile(win.location.href, apiClient.getCurrentUserId())) {
        return;
    }
    const button = createElement(doc, 'button', `raised emby-button ${AVATAR_BUTTON_CLASS}`);
    writeText(button, AVATAR_DIALOG_KEY);
    button.type = 'button';
    button.addEventListener('click', () => openAvatarDialog(win, apiClient));
    anchor.insertAdjacentElement('afterend', button);
}

function createElement(doc, tag, className, text) {
    const element = doc.createElement(tag);
    element.className = className;
    if (text) {
        element.textContent = text;
    }
    return element;
}

async function authorizedFetch(win, apiClient, path, init = {}) {
    const response = await win.fetch(apiClient.getUrl(path), { ...init, headers: authHeaders(apiClient.accessToken()) });
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return response;
}

async function openAvatarDialog(win, apiClient) {
    const dialog = createDialog(win);
    win.document.body.appendChild(dialog.root);
    try {
        const response = await authorizedFetch(win, apiClient, AVATARS_PATH);
        const avatars = await response.json();
        dialog.setMessage(avatars.length === 0 ? 'avatar.none' : null);
        for (const group of groupAvatars(avatars, textOf(win.document, 'avatar.otherGroup'))) {
            dialog.body.appendChild(createAvatarGroup(win, apiClient, group, dialog));
        }
    } catch (error) {
        dialog.setMessage('avatar.loadFailed', true);
        win.console.debug('Ambient Dark: avatar list failed', error);
    }
}

function createDialog(win) {
    const doc = win.document;
    const root = createElement(doc, 'div', 'ambientdark-avatar-backdrop');
    const panel = createElement(doc, 'div', 'ambientdark-avatar-dialog');
    const header = createElement(doc, 'div', 'ambientdark-avatar-header');
    const title = createElement(doc, 'h2', 'ambientdark-avatar-title');
    const closeButton = createElement(doc, 'button', 'ambientdark-avatar-close', '×');
    const body = doc.createElement('div');
    const message = createElement(doc, 'p', 'ambientdark-avatar-message');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    writeAriaLabel(panel, AVATAR_DIALOG_KEY);
    writeText(title, AVATAR_DIALOG_KEY);
    closeButton.type = 'button';
    writeAriaLabel(closeButton, 'avatar.close');
    showMessage(message, 'avatar.loading', false);
    header.append(title, closeButton);
    panel.append(header, body, message);
    root.append(panel);

    const onKey = (event) => event.key === 'Escape' && close();
    const close = () => {
        root.querySelectorAll('img').forEach((image) => image.src.startsWith('blob:') && win.URL.revokeObjectURL(image.src));
        root.remove();
        doc.removeEventListener('keydown', onKey);
    };
    root.addEventListener('click', (event) => event.target === root && close());
    closeButton.addEventListener('click', close);
    doc.addEventListener('keydown', onKey);

    const setMessage = (key, isError = false) => showMessage(message, key, isError);
    const setBusy = (busy) => body.querySelectorAll('button').forEach((button) => { button.disabled = busy; });
    return { root, body, setMessage, setBusy, close };
}

/** Shows the text of `key` in the dialog's message line, as an error or not; without a key the line is empty. */
function showMessage(message, key, isError) {
    if (key) {
        writeText(message, key);
    } else {
        message.removeAttribute(TEXT_KEY_ATTRIBUTE);
        message.textContent = '';
    }
    message.classList.toggle('ambientdark-error', isError);
}

/** One group: its title (if the gallery has groups) and a grid of its pictures. */
function createAvatarGroup(win, apiClient, group, dialog) {
    const doc = win.document;
    const section = createElement(doc, 'section', 'ambientdark-avatar-group');
    const grid = createElement(doc, 'div', 'ambientdark-avatar-grid');
    if (group.title) {
        section.setAttribute('aria-label', group.title);
        section.append(createElement(doc, 'h3', 'ambientdark-avatar-group-title', group.title));
    }
    grid.append(...group.avatars.map((avatar) => createAvatarItem(win, apiClient, avatar, dialog)));
    section.append(grid);
    return section;
}

function createAvatarItem(win, apiClient, avatar, dialog) {
    const doc = win.document;
    const item = createElement(doc, 'button', 'ambientdark-avatar-item');
    const image = doc.createElement('img');
    item.type = 'button';
    image.alt = '';
    item.append(image, createElement(doc, 'span', 'ambientdark-avatar-label', avatar.caption || avatar.label));
    loadImage(win, apiClient, avatar.url, image);
    item.addEventListener('click', () => applyAvatar(win, apiClient, avatar, dialog));
    return item;
}

async function loadImage(win, apiClient, path, image) {
    try {
        const response = await authorizedFetch(win, apiClient, path);
        image.src = win.URL.createObjectURL(await response.blob());
    } catch (error) {
        win.console.debug('Ambient Dark: avatar image failed', error);
    }
}

/*
 * No page reload: Jellyfin web keeps the user in a cache (IndexedDB, fresh for 1 minute), so after a
 * reload the profile page would still show the old picture and no Delete button. Jellyfin refreshes
 * that cache after its own upload, so the pick is handed to the profile page's upload field when
 * possible; the upload hook then saves it through Ambient Dark.
 */
async function applyAvatar(win, apiClient, avatar, dialog) {
    dialog.setBusy(true);
    try {
        const blob = await (await authorizedFetch(win, apiClient, avatar.url)).blob();
        if (!(await handOverToProfilePage(win, apiClient, blob, avatar))) {
            await applyOnServer(win, apiClient, avatar);
            showOnProfilePage(win, blob);
            showInTopBar(win, blob);
        }
        dialog.close();
    } catch (error) {
        dialog.setBusy(false);
        dialog.setMessage('avatar.applyFailed', true);
        win.console.debug('Ambient Dark: applying the avatar failed', error);
    }
}

function applyOnServer(win, apiClient, avatar) {
    return authorizedFetch(win, apiClient, `${AVATARS_PATH}/${encodeURIComponent(avatar.id)}/apply`, { method: 'POST' });
}

/**
 * Puts the image into the profile page's own upload field, as if the user had chosen that file.
 * Jellyfin previews it and calls uploadUserImage (saved by Ambient Dark, see hookImageCalls), then refreshes
 * its cached user and shows its Delete button. Resolves true once saved, false when the page can't
 * take it (no upload field, no userId in the URL, no hooks, unknown image type, old browser) or
 * doesn't pick it up in time; rejects when saving failed.
 */
async function handOverToProfilePage(win, apiClient, blob, avatar) {
    const input = visibleProfilePage(win.document)?.querySelector(PROFILE_UPLOAD_INPUT);
    const usable = input && profileUserId(win.location.href) && blob.type.startsWith(IMAGE_TYPE_PREFIX)
        && win.ApiClient?.[IMAGE_HOOKS_MARKER];
    const file = usable ? putIntoInput(win, input, blob, avatar.label) : null;
    if (!file) {
        return false;
    }
    const pick = createPick(win, apiClient, avatar);
    pendingPicks.set(win, { file, pick });
    input.dispatchEvent(new win.Event('change', { bubbles: true }));
    win.setTimeout(pick.expire, HANDOVER_TIMEOUT_MS);
    return pick.done;
}

/** Puts the image into the file field; returns the File, or null in browsers without DataTransfer. */
function putIntoInput(win, input, blob, fileName) {
    try {
        const file = new win.File([blob], fileName, { type: blob.type });
        const transfer = new win.DataTransfer();
        transfer.items.add(file);
        input.files = transfer.files;
        return file;
    } catch (error) {
        win.console.debug('Ambient Dark: profile page upload not available', error);
        return null;
    }
}

/** A handed-over pick: `done` settles when the upload hook saved it, or with false when it expires first. */
function createPick(win, apiClient, avatar) {
    let settle;
    const done = new Promise((resolve, reject) => {
        settle = { resolve, reject };
    });
    const pick = {
        claimed: false,
        done,
        apply() {
            pick.claimed = true;
            const request = applyOnServer(win, apiClient, avatar);
            request.then(() => settle.resolve(true), settle.reject);
            return request;
        },
        expire() {
            if (!pick.claimed) {
                settle.resolve(false);
            }
        },
    };
    return pick;
}

/** Fallback path: show the new picture on the profile page until Jellyfin reloads the user. */
function showOnProfilePage(win, blob) {
    const image = visibleProfilePage(win.document)?.querySelector(PROFILE_IMAGE);
    if (image) {
        image.style.backgroundImage = `url("${win.URL.createObjectURL(blob)}")`;
    }
}

/** Jellyfin doesn't refresh the top-bar avatar after an upload; show the new one until the next page load. */
function showInTopBar(win, blob) {
    const url = win.URL.createObjectURL(blob);
    win.document.querySelectorAll(TOP_BAR_AVATARS).forEach((avatar) => {
        avatar.classList.remove(AVATAR_CLEARED_CLASS);
        avatar.classList.add(AVATAR_OVERRIDE_CLASS);
        avatar.style.backgroundImage = `url("${url}")`;
    });
}

/** Nor after a delete: show the default person icon instead of the old picture until the next page load. */
function showNoPictureInTopBar(win) {
    win.document.querySelectorAll(TOP_BAR_AVATARS).forEach((avatar) => {
        avatar.classList.remove(AVATAR_OVERRIDE_CLASS);
        avatar.classList.add(AVATAR_CLEARED_CLASS);
        avatar.style.removeProperty('background-image');
    });
}

if (typeof window !== 'undefined' && window.document) {
    start(window);
}
