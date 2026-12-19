// Jellyfin 12.1 detail pages as the client script and the detail page CSS see them, for the tests of both.

/**
 * The kinds of page detailPage builds; a song's, a person's and a music genre's page get no kind of their own, a
 * playlist of videos (with an end time, like a movie) is a playlist.
 */
export const PAGE_KINDS = [
    'movie', 'episode', 'series', 'season', 'album', 'song', 'playlist', 'video-playlist', 'artist', 'person', 'music-genre',
];
const PLAYLIST_KINDS = ['playlist', 'video-playlist'];
/** The pages Jellyfin fills with the rows of what a name stands for (scripts/itemsByName). */
const NAME_KINDS = ['artist', 'person', 'music-genre'];
/** The pages that offer Instant Mix: of those here, the music pages but a playlist's. */
const MIX_KINDS = ['album', 'song', 'artist', 'music-genre'];
/** The tracks on the album page, by id. */
export const ALBUM_TRACKS = ['t1', 't2', 't3'];

/** Jellyfin renders one block per kind into .itemDetailsGroup: authors, creators, directors, writers, studios, genres. */
export function detailsGroup({ director, genres }) {
    const group = (label, name) => `<div class="detailsGroupItem"><p class="label">${label}</p><div><a href="#">${name}</a></div></div>`;
    const blocks = ['', '', director ? group('Director', 'Yuen Woo-ping') : '', '', '', genres ? group('Genres', 'Action') : ''];
    return blocks.map((block) => `<div>${block}</div>`).join('');
}

const SERIES_LINK = '<a href="#" class="button-link itemAction" data-type="Series" data-isfolder="true">The Show</a>';
/** Jellyfin's link to an album artist's page (getArtistLinksHtml). */
export const ARTIST_LINK = '<a style="color:inherit;" class="button-link" is="emby-linkbutton" href="#/details?id=ar1&amp;serverId=s1">Marrow Coast</a>';
const ALBUM_LINK = '<a style="color:inherit;" class="button-link itemAction" href="#" data-type="MusicAlbum" data-isfolder="true">Blue Hour</a>';

/**
 * Jellyfin's name block (renderName): an episode's and a season's under a link to the series; an album's and a song's
 * over the music line, with the album artists, and for a song a link to its album.
 */
function nameBlock(kind) {
    if (kind === 'album') {
        return `<h1 class="itemName infoText parentNameLast"><bdi>Blue Hour</bdi></h1><h3 class="parentName musicParentName focuscontainer-x">${ARTIST_LINK}</h3>`;
    }
    if (kind === 'song') {
        return `<h1 class="itemName infoText parentNameLast"><bdi>Low Tide Static</bdi></h1><h3 class="parentName musicParentName focuscontainer-x">${ARTIST_LINK} - ${ALBUM_LINK}</h3>`;
    }
    return videoNameBlock(kind);
}

function videoNameBlock(kind) {
    if (kind === 'episode') {
        const season = '<a href="#" class="button-link itemAction" data-type="Season" data-isfolder="true">Season 1</a>';
        return `<h1 class="parentName"><bdi>${SERIES_LINK}</bdi></h1><h3 class="itemName infoText subtitle"><bdi>${season} - Pilot</bdi></h3>`;
    }
    if (kind === 'season') {
        return `<h1 class="parentName"><bdi>${SERIES_LINK}</bdi></h1><h3 class="itemName infoText subtitle"><bdi>Season 1</bdi></h3>`;
    }
    return '<h1 class="itemName infoText parentNameLast"><bdi>Blades</bdi></h1>';
}

/**
 * Jellyfin's list of a series' seasons, a season's episodes or an album's tracks (renderChildren): it shows the title
 * over a series' seasons and pads a season's episode list and an album's track list below; on other pages both stay
 * as the template has them.
 */
function childrenList(kind) {
    if (NAME_KINDS.includes(kind)) {
        return nameRows(kind);
    }
    const padded = kind === 'season' || kind === 'album' ? ' verticalSection-extrabottompadding' : '';
    const titleHidden = kind === 'series' ? '' : ' hide';
    if (PLAYLIST_KINDS.includes(kind)) {
        return playlistItems();
    }
    const items = kind === 'album' ? ALBUM_TRACKS.map(trackRow).join('') : '';
    return `<div id="listChildrenCollapsible" class="verticalSection detailVerticalSection${padded}">
        <h2 class="sectionTitle sectionTitle-cards${titleHidden}"><span>Seasons</span></h2>
        <div id="childrenContent"><div class="itemsContainer vertical-list">${items}</div></div></div>`;
}

/**
 * The rows of an artist's, a person's or a music genre's page (scripts/itemsByName): one per kind of item, written
 * before Jellyfin knows which have items and hidden once it finds none. Each page gets the audiobooks and books rows;
 * a music genre's gets a row of artists, which an artist's never has.
 */
function nameRows(kind) {
    const types = { artist: ['MusicAlbum'], person: ['Movie'], 'music-genre': ['MusicArtist', 'MusicAlbum'] }[kind];
    const row = (type) => `<div class="verticalSection${['Audiobook', 'Book'].includes(type) ? ' hide' : ''}" data-type="${type}">
        <div class="sectionTitleContainer sectionTitleContainer-cards"><h2 class="sectionTitle sectionTitle-cards">${type}</h2></div>
        <div is="emby-itemscontainer" class="itemsContainer padded-right vertical-wrap"><div class="card overflowSquareCard" data-type="${type}"></div></div></div>`;
    return `<div id="listChildrenCollapsible" class="verticalSection detailVerticalSection">
        <h2 class="sectionTitle sectionTitle-cards hide"><span></span></h2>
        <div id="childrenContent">${[...types, 'Audiobook', 'Book'].map(row).join('')}</div></div>`;
}

/**
 * A playlist's items as Jellyfin's playlist viewer (scripts/playlistViewer) shows them: it pads the list's content
 * below, leaves the section's title hidden and empty, and lists the items with a drag handle for a playlist the user
 * may change.
 */
function playlistItems() {
    return `<div id="listChildrenCollapsible" class="verticalSection detailVerticalSection">
        <h2 class="sectionTitle sectionTitle-cards hide"><span></span></h2>
        <div id="childrenContent" class="verticalSection-extrabottompadding"><div class="itemsContainer vertical-list">${ALBUM_TRACKS.map(playlistRow).join('')}</div></div></div>`;
}

/**
 * An item of a playlist as Jellyfin's list view writes it (getListViewHtml with dragHandle, playlistId and
 * showParentTitle): its cover, and its name as a secondary line, after the empty parent title it leaves out.
 */
export function playlistRow(id, index) {
    return `<div class="listItem listItem-border" data-playlistitemid="p${index + 1}" data-action="playallfromhere" data-isfolder="false" data-id="${id}" data-serverid="s1" data-type="Audio" data-mediatype="Audio" data-playlistid="pl1">
        <span class="listViewDragHandle material-icons listItemIcon listItemIcon-transparent drag_handle" aria-hidden="true"></span>
        <div data-action="playallfromhere" class="listItemImage itemAction lazy" item-icon></div>
        <div class="listItemBody itemAction"><div class="secondary listItemBodyText"><bdi>Track ${index + 1}</bdi></div></div>
        <div class="secondary listItemMediaInfo"><div class="mediaInfoItem">4:18</div></div>
        <div class="listViewUserDataButtons">
            <button is="emby-ratingbutton" type="button" class="listItemButton paper-icon-button-light" data-id="${id}" data-isfavorite="false"><span class="material-icons favorite"></span></button>
            <button is="paper-icon-button-light" class="listItemButton itemAction" data-action="menu" title="More"><span class="material-icons more_vert"></span></button>
        </div></div>`;
}

/** A track of an album as Jellyfin's list view writes it (getListViewHtml with showIndexNumberLeft, image: false). */
export function trackRow(id, index) {
    return `<div class="listItem listItem-border" data-action="playallfromhere" data-isfolder="false" data-id="${id}" data-serverid="s1" data-type="Audio" data-mediatype="Audio">
        <div class="listItem-indexnumberleft">${index + 1}</div>
        <div class="listItemBody itemAction listItemBody-noleftpadding"><div class="listItemBodyText"><bdi>Track ${index + 1}</bdi></div></div>
        <div class="secondary listItemMediaInfo"><div class="mediaInfoItem">4:18</div></div>
        <div class="listViewUserDataButtons">
            <button is="emby-ratingbutton" type="button" class="listItemButton paper-icon-button-light" data-id="${id}" data-isfavorite="false"><span class="material-icons favorite"></span></button>
            <button is="paper-icon-button-light" class="listItemButton itemAction" data-action="menu" title="More"><span class="material-icons more_vert"></span></button>
        </div></div>`;
}

/**
 * The parts of Jellyfin 12.1's detail page the panel uses (src/apps/legacy/controllers/itemDetails/index.html), for
 * a `kind` of page: one of PAGE_KINDS. A movie, an episode and a playlist of videos show when they end and have track
 * pickers. Jellyfin clamps the overview and hides its "Show more" link until it finds the text cut off.
 */
export function detailPage(options = {}) {
    const playable = ['movie', 'episode', 'video-playlist'].includes(options.kind ?? 'movie');
    const { kind = 'movie', tracks = playable, director = true, genres = true, tags = true, links = true } = options;
    const { nextUp = false, endsAt = playable } = options;
    const hidden = (shown) => (shown ? '' : ' hide');
    return `<div class="page itemDetailPage">
        <div class="detailPageWrapperContainer"><div class="detailPagePrimaryContainer">
            <div class="detailImageContainer hide-mobile"></div>
            <div class="detailRibbon"><div class="infoWrapper">
                <div class="nameContainer">${nameBlock(kind)}</div>
                <div class="itemMiscInfo itemMiscInfo-primary"><div class="mediaInfoItem">2026</div>${endsAt ? '<div class="endsAt mediaInfoItem">Ends at 9:59 PM</div>' : ''}</div>
            </div><div class="mainDetailButtons"><button type="button" class="button-flat btnInstantMix detailButton${hidden(MIX_KINDS.includes(kind))}"></button></div></div>
            <div class="detailPagePrimaryContent"><div class="detailSection">
                <form class="trackSelections${hidden(tracks)}"><div class="selectContainer"><select class="selectAudio"></select></div></form>
                <div class="detailSectionContent">
                    <p class="overview detail-clamp-text">An empire is coming apart.</p>
                    <div class="overview-controls"><a class="overview-expand hide" href="#">Show more</a></div>
                    <div class="itemTags${hidden(tags)}">${tags ? 'Tags: <a href="#">wuxia</a>, <a href="#">epic</a>' : ''}</div>
                    <div class="itemExternalLinks${hidden(links)}">${links ? '<a href="#">IMDb</a>, <a href="#">TMDB</a>' : ''}</div>
                </div>
                <div class="itemDetailsGroup">${detailsGroup({ director, genres })}</div>
                <div class="nextUpSection verticalSection detailVerticalSection${hidden(nextUp)}">
                    <h2 class="sectionTitle sectionTitle-cards">Next Up</h2>
                    <div class="nextUpItems">${nextUp ? '<div class="card overflowBackdropCard" data-type="Episode"></div>' : ''}</div></div>
                ${childrenList(kind)}
            </div></div>
        </div></div>
    </div>`;
}
