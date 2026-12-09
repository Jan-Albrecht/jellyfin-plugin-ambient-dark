// Jellyfin 12.1 detail pages as the client script and the detail page CSS see them, for the tests of both.

/** The kinds of page detailPage builds. */
export const PAGE_KINDS = ['movie', 'episode', 'series', 'season'];

/** Jellyfin renders one block per kind into .itemDetailsGroup: authors, creators, directors, writers, studios, genres. */
export function detailsGroup({ director, genres }) {
    const group = (label, name) => `<div class="detailsGroupItem"><p class="label">${label}</p><div><a href="#">${name}</a></div></div>`;
    const blocks = ['', '', director ? group('Director', 'Yuen Woo-ping') : '', '', '', genres ? group('Genres', 'Action') : ''];
    return blocks.map((block) => `<div>${block}</div>`).join('');
}

const SERIES_LINK = '<a href="#" class="button-link itemAction" data-type="Series" data-isfolder="true">The Show</a>';

/** Jellyfin's name block (renderName): an episode's and a season's under a link to the series. */
function nameBlock(kind) {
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
 * Jellyfin's list of a series' seasons or a season's episodes (renderChildren): it shows the title over a series'
 * seasons and pads a season's episode list below; on other pages both stay as the template has them.
 */
function childrenList(kind) {
    const padded = kind === 'season' ? ' verticalSection-extrabottompadding' : '';
    const titleHidden = kind === 'series' ? '' : ' hide';
    return `<div id="listChildrenCollapsible" class="verticalSection detailVerticalSection${padded}">
        <h2 class="sectionTitle sectionTitle-cards${titleHidden}"><span>Seasons</span></h2>
        <div id="childrenContent"><div class="itemsContainer"></div></div></div>`;
}

/**
 * The parts of Jellyfin 12.1's detail page the panel uses (src/apps/legacy/controllers/itemDetails/index.html), for
 * a `kind` of page: movie, episode, series or season. A movie and an episode show when they end and have track
 * pickers. Jellyfin clamps the overview and hides its "Show more" link until it finds the text cut off.
 */
export function detailPage(options = {}) {
    const playable = (options.kind ?? 'movie') === 'movie' || options.kind === 'episode';
    const { kind = 'movie', tracks = playable, director = true, genres = true, tags = true, links = true } = options;
    const { nextUp = false, endsAt = playable } = options;
    const hidden = (shown) => (shown ? '' : ' hide');
    return `<div class="page itemDetailPage">
        <div class="detailPageWrapperContainer"><div class="detailPagePrimaryContainer">
            <div class="detailImageContainer hide-mobile"></div>
            <div class="detailRibbon"><div class="infoWrapper">
                <div class="nameContainer">${nameBlock(kind)}</div>
                <div class="itemMiscInfo itemMiscInfo-primary"><div class="mediaInfoItem">2026</div>${endsAt ? '<div class="endsAt mediaInfoItem">Ends at 9:59 PM</div>' : ''}</div>
            </div><div class="mainDetailButtons"></div></div>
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
