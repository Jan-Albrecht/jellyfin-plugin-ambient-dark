/*
 * Ambient Dark client script: avatar gallery button, A–Z position highlight,
 * A–Z click jumps, "no pagination", fitting the library tile names and the
 * panel on movie, show, season and episode pages.
 * Loaded as a module from index.html.
 * Never throws on unknown markup: Jellyfin web updates change class names.
 */

const CONFIG_PATH = 'AmbientDark/client-config';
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
const OTHER_GROUP = 'Other';

/* Library tile names (08-library-tiles-*.css) */
const TILE_CARDS = '.card[data-type="CollectionFolder"], .card[data-type="UserView"]';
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

/* Detail panel of movie, series and season pages (12-detail-layout.css) */
/** Jellyfin's layouts (a class on <html>) that get the panel; the TV layout keeps Jellyfin's page. */
export const PANEL_LAYOUTS = ['layout-desktop', 'layout-mobile'];
const DETAIL_PAGES = '.itemDetailPage';
/**
 * The detail pages this theme lays out, told by what Jellyfin shows on them: a page of a kind has every element of
 * `shows` and none of `lacks`. tools/detail-pages/build-css.mjs builds the page selectors of 12-detail-layout.css from
 * these, so the script and the CSS always agree.
 * - movie: an end time, and no series or artist name above the title (an episode has both);
 * - series: the title over its seasons, which Jellyfin shows on a series page only;
 * - season: its episode list, which Jellyfin pads below on season and album pages only, and a link to the series
 *   above the title;
 * - episode: a link to its season in the title line ("Season 1 - 1. Pilot"), which only an episode has.
 */
export const DETAIL_PAGE_KINDS = {
    movie: { shows: ['.itemMiscInfo-primary .endsAt'], lacks: ['.nameContainer .parentName'] },
    series: { shows: ['#listChildrenCollapsible > .sectionTitle:not(.hide)'], lacks: ['.nameContainer .parentName'] },
    season: {
        shows: ['#listChildrenCollapsible.verticalSection-extrabottompadding', '.nameContainer .parentName [data-type="Series"]'],
        lacks: [],
    },
    episode: { shows: ['.nameContainer .subtitle [data-type="Season"]'], lacks: [] },
};
const PANEL_HOST = '.detailPagePrimaryContainer';
const PANEL_CLASS = 'ambientdark-detail-panel';
const PANEL_TABS_CLASS = 'ambientdark-detail-tabs';
const PANEL_TAB_CLASS = 'ambientdark-detail-tab';
const PANEL_BODY_CLASS = 'ambientdark-detail-body';
const PANEL_LABEL = 'Details';
const NEXT_UP = '.nextUpSection';
const TRACK_SELECTIONS = '.trackSelections';
const DETAILS_GROUP = '.itemDetailsGroup';
const ITEM_TAGS = '.itemTags';
const EXTERNAL_LINKS = '.itemExternalLinks';
/** Jellyfin's parts the panel holds, in this order; the CSS shows each tab its share of them. */
export const PANEL_PARTS = [NEXT_UP, TRACK_SELECTIONS, DETAILS_GROUP, ITEM_TAGS, EXTERNAL_LINKS];
/**
 * The panel's tabs; the ids are the data-tab values the CSS knows. Next up shows on series pages only, Playback on
 * movie and episode pages only.
 */
export const PANEL_TABS = [
    { id: 'next-up', label: 'Next up' },
    { id: 'playback', label: 'Playback' },
    { id: 'credits', label: 'Credits' },
    { id: 'info', label: 'Info' },
];
/** Carries the tags' label to the CSS, which shows it above the tag chips. */
export const PANEL_LABEL_ATTRIBUTE = 'data-ambientdark-label';
const JELLYFIN_HIDDEN_CLASS = 'hide';
const DEFAULT_TAGS_LABEL = 'Tags';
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

/* ---------- pure helpers (unit-tested) ---------- */

/**
 * Splits the gallery list into its groups (Avatars/AvatarGroups.cs). The server already sorts it by group, so a
 * group is a run of neighbours. Images without a group are titled "Other"; if no image has a group,
 * there is one run without a title. A copy of groupAvatars in configPage.js: change both
 * (tests/js/shared-rules.test.mjs fails while they differ).
 */
export function groupAvatars(avatars) {
    const hasGroups = avatars.some((avatar) => avatar.group);
    const runs = [];
    for (const avatar of avatars) {
        const title = hasGroups ? (avatar.group || OTHER_GROUP) : null;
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

/** The label of the tags: Jellyfin's translated text in front of the tag links ("Tags: "), without the colon. */
export function tagsLabel(text) {
    const label = String(text ?? '').trim().replace(/[:：]$/u, '').trim();
    return label || DEFAULT_TAGS_LABEL;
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
        const response = await win.fetch(apiClient.getUrl(CONFIG_PATH));
        startFeatures(win, apiClient, await response.json());
    } catch (error) {
        win.console.debug('Ambient Dark: client features not started', error);
    }
}

export function startFeatures(win, apiClient, config) {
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
    startDetailPanel(win);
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

/* ---------- detail panel ---------- */

let panelCount = 0;

/**
 * On a movie, series, season or episode page (DETAIL_PAGE_KINDS) in the desktop and mobile layouts, gathers Jellyfin's
 * next episode, track pickers, credits, tags and links into a panel with tabs, which 12-detail-layout.css places next
 * to the poster and the info, or under them on smaller screens. Each page shows the tabs it has content for. Jellyfin
 * looks these parts up by class anywhere in the page, so it keeps filling them after the move.
 */
function startDetailPanel(win) {
    const doc = win.document;
    const update = () => {
        if (!PANEL_LAYOUTS.some((layout) => doc.documentElement.classList.contains(layout))) {
            return;
        }
        for (const page of doc.querySelectorAll(DETAIL_PAGES)) {
            updateDetailPage(doc, page);
        }
    };
    update();
    observeEachFrame(win, update);
}

/**
 * Calls `callback` in the next frame after elements or classes change, the window is resized or fonts have loaded, so
 * the page is never painted half done.
 */
function observeEachFrame(win, callback) {
    let scheduled = false;
    const run = () => {
        scheduled = false;
        callback();
    };
    const schedule = () => {
        if (!scheduled) {
            scheduled = true;
            win.requestAnimationFrame(run);
        }
    };
    const observer = new win.MutationObserver(schedule);
    observer.observe(win.document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    win.addEventListener('resize', schedule, { passive: true });
    win.document.fonts?.addEventListener('loadingdone', schedule);
}

function updateDetailPage(doc, page) {
    const panel = page.querySelector(`.${PANEL_CLASS}`) ?? (detailPageKind(page) ? buildPanel(doc, page) : null);
    if (panel) {
        updatePanel(panel, page);
        updateOverviewExpand(page);
    }
}

/**
 * Shows Jellyfin's "Show more" under a clamped overview exactly while the text is cut off. Jellyfin tests that once,
 * as it fills the page; the panel narrows the middle column afterwards, which can cut the text off with the link
 * still hidden. An overview the user has opened is left alone.
 */
function updateOverviewExpand(page) {
    for (const overview of page.querySelectorAll(`${OVERVIEW}.${OVERVIEW_CLAMP_CLASS}`)) {
        const expand = overview.parentElement.querySelector(OVERVIEW_EXPAND);
        expand?.classList.toggle(JELLYFIN_HIDDEN_CLASS, !isCutOff(overview.scrollHeight, overview.offsetHeight));
    }
}

function buildPanel(doc, page) {
    const host = page.querySelector(PANEL_HOST);
    if (!host) {
        return null;
    }
    panelCount += 1;
    const panel = createElement(doc, 'aside', PANEL_CLASS);
    panel.setAttribute('aria-label', PANEL_LABEL);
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
    const button = createElement(doc, 'button', PANEL_TAB_CLASS, tab.label);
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
    tags?.setAttribute(PANEL_LABEL_ATTRIBUTE, tagsLabel(leadingText(tags)));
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
 * would otherwise close its own dropdown. The next change after the focus leaves measures again.
 */
function fitPanelHeight(panel, available) {
    const body = panel.querySelector(`.${PANEL_BODY_CLASS}`);
    if (body.contains(panel.ownerDocument.activeElement)) {
        return;
    }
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
    const button = createElement(doc, 'button', `raised emby-button ${AVATAR_BUTTON_CLASS}`, 'Choose avatar');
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
        dialog.setMessage(avatars.length === 0 ? 'No avatars yet. Ask your admin to add some.' : '');
        for (const group of groupAvatars(avatars)) {
            dialog.body.appendChild(createAvatarGroup(win, apiClient, group, dialog));
        }
    } catch (error) {
        dialog.setMessage('Could not load the avatars.', true);
        win.console.debug('Ambient Dark: avatar list failed', error);
    }
}

function createDialog(win) {
    const doc = win.document;
    const root = createElement(doc, 'div', 'ambientdark-avatar-backdrop');
    const panel = createElement(doc, 'div', 'ambientdark-avatar-dialog');
    const header = createElement(doc, 'div', 'ambientdark-avatar-header');
    const closeButton = createElement(doc, 'button', 'ambientdark-avatar-close', '×');
    const body = createElement(doc, 'div', 'ambientdark-avatar-groups');
    const message = createElement(doc, 'p', 'ambientdark-avatar-message', 'Loading…');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Choose avatar');
    closeButton.type = 'button';
    closeButton.setAttribute('aria-label', 'Close');
    header.append(createElement(doc, 'h2', 'ambientdark-avatar-title', 'Choose avatar'), closeButton);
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

    const setMessage = (text, isError = false) => {
        message.textContent = text;
        message.classList.toggle('ambientdark-error', isError);
    };
    const setBusy = (busy) => body.querySelectorAll('button').forEach((button) => { button.disabled = busy; });
    return { root, body, setMessage, setBusy, close };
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
        dialog.setMessage('Could not set the avatar.', true);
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
