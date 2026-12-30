/* Ambient Dark admin page. Loaded by Jellyfin via data-controller="__plugin/AmbientDarkConfigJs". */

const pluginId = '565ef841-7f04-45ca-959b-3e0efd29738d';
const STRINGS_PATH = 'AmbientDark/strings';
const AVATARS_PATH = 'AmbientDark/avatars';
const STATUS_PATH = 'AmbientDark/status';
const REPOSITORY_PATH = 'AmbientDark/repository';
const MANIFEST_PATH = 'AmbientDark/repository/manifest.json';
const THEME_PATH = 'AmbientDark/theme.css';
const TILE_PREVIEW_PATH = 'AmbientDark/tile-preview.css';
const GLOW_PREVIEW_PATH = 'AmbientDark/glow-preview.css';
/** The style element that shows the glow switch on the page behind the settings before it is saved. */
const GLOW_STYLE_ID = 'ambientDarkGlowPreview';
/** A property theme.css declares: without it, the theme doesn't style the page and the glow preview stays out. */
const THEME_PROPERTY = '--t-bg';
/**
 * The page without the glow: the plain background theme.css has without its glow section (13-ambient-glow.css). The
 * "html" outweighs the section's own selector.
 */
export const NO_GLOW_CSS = 'html .backgroundContainer:not(.withBackdrop) { background-image: none !important; }';
/** Where the theme's font URLs (fonts/…) resolve, as they do from theme.css. */
const THEME_FOLDER = 'AmbientDark/';
/** The accent new installs start with: PluginConfiguration.DefaultAccentColor, which a C# test compares. */
export const DEFAULT_ACCENT = '#8080FF';
/**
 * The accent swatches on the settings page, the default first, each with the key of its name. A swatch "Custom"
 * follows them for any other colour. One colour per colour family, ordered from cool to warm, each readable as text
 * on the theme's dark background. Changing one: its name in every strings file and the check marks the tests expect.
 */
export const ACCENT_PRESETS = [
    { colour: DEFAULT_ACCENT, key: 'settings.accent.violet' },
    { colour: '#00A4DC', key: 'settings.accent.cyan' },
    { colour: '#3DD9A0', key: 'settings.accent.teal' },
    { colour: '#FFB547', key: 'settings.accent.amber' },
    { colour: '#F47521', key: 'settings.accent.orange' },
    { colour: '#E50914', key: 'settings.accent.red' },
];
/** The check mark on a chosen swatch: dark on light colours, white on dark ones (as the theme's text on the accent). */
export const SWATCH_INK_DARK = '#141414';
export const SWATCH_INK_LIGHT = '#FFFFFF';
const SWATCH_CHOSEN_CLASS = 'ambientdark-swatch-chosen';
/** The tile design buttons, each naming its design (LibraryTileDesigns on the server), the default first. */
const DESIGN_BUTTON = '.ambientdark-segment[data-design]';
/** WCAG 2 relative luminance: the channel weights, the sRGB curve and the flare added to both sides of a contrast. */
const LUMINANCE_WEIGHTS = [0.2126, 0.7152, 0.0722];
const SRGB_LINEAR_LIMIT = 0.04045;
const SRGB_LINEAR_SLOPE = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_GAMMA = 2.4;
const CONTRAST_FLARE = 0.05;
const MAX_CHANNEL = 255;
const HEX_COLOUR = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;
const HEX_RADIX = 16;
/** The language the texts fall back to; it has every key. */
const FALLBACK_LANGUAGE = 'en';
/** A placeholder in a text: {0}, {1} … */
const PLACEHOLDER = /\{(\d+)\}/g;
/** Answers in JSON (application/json, application/problem+json), such as the server's ErrorDto. */
const JSON_CONTENT = 'json';

/**
 * The libraries the tile preview shows, with the keys of their names and Jellyfin's icons for them (Material Icons
 * "movie" and "tv").
 */
const PREVIEW_LIBRARIES = [
    {
        key: 'settings.tileDesign.movies',
        collectionType: 'movies',
        icon: 'M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z',
    },
    {
        key: 'settings.tileDesign.shows',
        collectionType: 'tvshows',
        icon: 'M21 3H3c-1.1 0-2 .89-2 2v12c0 1.1.9 2 2 2h5v2h8v-2h5c1.1 0 1.99-.9 1.99-2L23 5c0-1.11-.9-2-2-2zm0 14H3V5h18v12z',
    },
];

/**
 * The tile preview shows the tiles as a miniature: laid out as wide as on a computer's home page (the frame's
 * max-width in configPage.html is TILE_PREVIEW_WIDTH times this), then scaled down, so names keep their size within
 * the tile.
 */
export const TILE_PREVIEW_SCALE = 0.7;
/** The width the preview lays the two tiles out in, before scaling: about a computer's home page row of them. */
export const TILE_PREVIEW_WIDTH = 760;

/**
 * Layout of the preview page around the theme's tile rules: the scale, Jellyfin's 16:9 card shape, two columns and
 * the icon as an inline SVG (the preview has no Material Icons font).
 */
const PREVIEW_LAYOUT = `html{color-scheme:dark;zoom:${TILE_PREVIEW_SCALE}}`
    + 'body{margin:0;padding:12px;background:var(--t-bg);font-family:var(--t-font)}'
    + '.previewCards,.homeLibraryButtonContainer{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}'
    + '.homeLibraryButtonContainer{margin-top:16px}'
    + '.cardScalable{position:relative}.cardPadder{padding-bottom:56.25%}'
    + '.homeLibraryButton{color:inherit;text-decoration:none}'
    + '.homeLibraryIcon svg{width:1em;height:1em;fill:currentColor}';

/** The texts of the injection modes (StatusDto.InjectionMode); a mode the page doesn't know reads as None. */
const MODE_KEYS = {
    ServeTime: 'settings.mode.serveTime',
    IndexFile: 'settings.mode.indexFile',
    Branding: 'settings.mode.branding',
    None: 'settings.mode.none',
};

/**
 * The texts of the reasons the server refuses an upload with (ErrorDto.code, the codes of AvatarValidationException;
 * tests/js/shared-rules.test.mjs compares both lists).
 */
export const ERROR_KEYS = {
    noImage: 'errors.noImage',
    unsupportedFormat: 'errors.unsupportedFormat',
    tooLarge: 'errors.tooLarge',
};

/** The texts of the manifest problems the server names with a code (RepositoryProblem's codes), compared likewise. */
export const PROBLEM_KEYS = {
    noAnswer: 'repository.problem.noAnswer',
    notInManifest: 'repository.problem.notInManifest',
    noVersion: 'repository.problem.noVersion',
};

/**
 * Where the page's elements take their texts from: each names the key of its text in one of these attributes, for
 * its content, its markup (a few descriptions hold <code>; the texts come with the plugin, never from users) or its
 * title.
 */
const TEXT_TARGETS = [
    ['data-ambientdark-text', (element, text) => {
        element.textContent = text;
    }],
    ['data-ambientdark-html', (element, text) => {
        element.innerHTML = text;
    }],
    ['data-ambientdark-title', (element, text) => {
        element.title = text;
    }],
];

/* ---------- pure helpers (unit-tested) ---------- */

/**
 * The language of `available` (codes such as "en" and "de") for a page in `lang`, the language Jellyfin writes into
 * <html lang> (the user's display language, such as "de" or "en-us"): the same code, else its base language, else
 * English. A copy of pickLanguage in ambient-dark.js: change both (tests/js/shared-rules.test.mjs fails while they
 * differ).
 */
export function pickLanguage(lang, available) {
    const wanted = String(lang ?? '').toLowerCase().replaceAll('_', '-');
    const [base] = wanted.split('-');
    return [wanted, base].find((code) => available.includes(code)) ?? FALLBACK_LANGUAGE;
}

/**
 * The text of `key` in the language picked for `lang`, with {0}, {1} … replaced by `args`: from `strings`
 * (/AmbientDark/strings: { en: { key: text }, de: … }), else in English, else the key itself. A copy of translate in
 * ambient-dark.js: change both (tests/js/shared-rules.test.mjs fails while they differ).
 */
export function translate(strings, lang, key, args = []) {
    const texts = strings[pickLanguage(lang, Object.keys(strings))] ?? {};
    const text = texts[key] ?? strings[FALLBACK_LANGUAGE]?.[key] ?? key;
    return text.replace(PLACEHOLDER, (placeholder, index) => (Number(index) < args.length ? String(args[index]) : placeholder));
}

/** Writes the page's texts: every element that names a key in one of TEXT_TARGETS gets `text(key)`. */
export function applyTexts(view, text) {
    for (const [attribute, write] of TEXT_TARGETS) {
        view.querySelectorAll(`[${attribute}]`).forEach((element) => write(element, text(element.getAttribute(attribute))));
    }
}

/** The value `map` holds as its own under `key`: a name from the server can't reach Object's properties. */
function ownValue(map, key) {
    return Object.hasOwn(map, key) ? map[key] : undefined;
}

export function describeMode(mode, text) {
    return text(ownValue(MODE_KEYS, mode) ?? MODE_KEYS.None);
}

/** What went wrong: in the admin's language for a reason the server names with a code, else as the error says it. */
export function describeError(error, text) {
    const key = ownValue(ERROR_KEYS, error?.code);
    return key ? text(key) : (error?.message ?? text('settings.requestFailed'));
}

/** Why the manifest can't be used: in the admin's language for a problem the server names with a code, else as .NET says it. */
function manifestProblem(repository, text) {
    const key = ownValue(PROBLEM_KEYS, repository.manifestErrorCode);
    return key ? text(key, repository.manifestErrorArgs ?? []) : repository.manifestError;
}

/**
 * The repository that lists Ambient Dark; without a working one the plugin page shows a repository warning. That is
 * the public Ambient Dark repository if it is listed, else the plugin's own entry, which points at the manifest the
 * plugin serves itself. `browserManifestUrl` is that manifest at the address this browser uses for the server.
 */
export function describeRepository(repository, browserManifestUrl, text) {
    if (repository.metaJsonError) {
        return describeMetaJsonError(repository, text);
    }
    if (repository.publicRepositoryUrl) {
        return describePublicRepository(repository, text);
    }
    const page = text('repository.page');
    if (!repository.listed) {
        return text('repository.notListed', [repository.manifestUrl, page]);
    }
    if (repository.manifestError) {
        return text('repository.listedUnusable', [repository.manifestUrl, manifestProblem(repository, text), browserManifestUrl, page]);
    }
    return text('repository.listed', [page]);
}

function describeMetaJsonError(repository, text) {
    return repository.publicRepositoryUrl
        ? text('repository.metaJsonPublic', [repository.publicRepositoryUrl, repository.pluginFolder, repository.metaJsonError])
        : text('repository.metaJsonOwn', [repository.pluginFolder, repository.metaJsonError]);
}

function describePublicRepository(repository, text) {
    const url = repository.publicRepositoryUrl;
    return repository.manifestError
        ? text('repository.publicUnusable', [url, manifestProblem(repository, text), text('repository.page')])
        : text('repository.public', [url]);
}

export function readInputValue(input) {
    if (input.type === 'checkbox') {
        return input.checked;
    }
    return input.value;
}

export function writeInputValue(input, value) {
    if (input.type === 'checkbox') {
        input.checked = Boolean(value);
    } else {
        input.value = value ?? '';
    }
}

/** Copy of `items` with one item moved; out-of-range indexes leave the order unchanged. */
export function moveItem(items, fromIndex, toIndex) {
    const result = items.slice();
    const inRange = (index) => index >= 0 && index < result.length;
    if (!inRange(fromIndex) || !inRange(toIndex)) {
        return result;
    }
    const [moved] = result.splice(fromIndex, 1);
    result.splice(toIndex, 0, moved);
    return result;
}

/**
 * Splits the gallery list into its groups (Avatars/AvatarGroups.cs). The server already sorts it by group, so a
 * group is a run of neighbours. Images without a group are titled `otherTitle` ("Other"); if no image has a group,
 * there is one run without a title. A copy of groupAvatars in ambient-dark.js: change both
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

/** Images can only be reordered inside their group; the group comes from the file name. */
export function isSameGroup(a, b) {
    return Boolean(a && b) && (a.group || null) === (b.group || null);
}

/** The preset of `colour` (#RRGGBB in any case), or null for any other colour: the swatch "Custom". */
export function presetOf(colour) {
    const wanted = String(colour ?? '').toLowerCase();
    return ACCENT_PRESETS.find((preset) => preset.colour.toLowerCase() === wanted) ?? null;
}

/**
 * The check mark's colour on `colour` (#RRGGBB): the dark ink where it contrasts at least as well as white, as the
 * theme picks the text colour on the accent (AccentPalette.Ink). White for anything that is not #RRGGBB.
 */
export function swatchInk(colour) {
    const channels = hexChannels(colour);
    if (!channels) {
        return SWATCH_INK_LIGHT;
    }
    const accent = relativeLuminance(channels) + CONTRAST_FLARE;
    return accent / DARK_INK_LUMINANCE >= LIGHT_INK_LUMINANCE / accent ? SWATCH_INK_DARK : SWATCH_INK_LIGHT;
}

/** The red, green and blue of a #RRGGBB colour (0–255), or null for anything else. */
function hexChannels(colour) {
    return HEX_COLOUR.exec(String(colour ?? ''))?.slice(1).map((hex) => Number.parseInt(hex, HEX_RADIX)) ?? null;
}

function relativeLuminance(channels) {
    return channels.reduce((sum, channel, index) => {
        const value = channel / MAX_CHANNEL;
        const linear = value <= SRGB_LINEAR_LIMIT ? value / SRGB_LINEAR_SLOPE : ((value + SRGB_OFFSET) / (1 + SRGB_OFFSET)) ** SRGB_GAMMA;
        return sum + (LUMINANCE_WEIGHTS[index] * linear);
    }, 0);
}

/** The two inks' luminance with the flare, for swatchInk: fixed colours, so worked out once. */
const DARK_INK_LUMINANCE = relativeLuminance(hexChannels(SWATCH_INK_DARK)) + CONTRAST_FLARE;
const LIGHT_INK_LUMINANCE = relativeLuminance(hexChannels(SWATCH_INK_LIGHT)) + CONTRAST_FLARE;

/** Address of the tile sections for a design and accent that are not saved yet. */
export function tilePreviewUrl(design, accent) {
    return `${TILE_PREVIEW_PATH}?${new URLSearchParams({ design, accent })}`;
}

/**
 * The preview page: Jellyfin's markup for a movie and a show library, as big tiles and as "My Media (small)"
 * buttons, styled by `css` (the theme's tile sections). `themeFolderUrl` is the folder theme.css is served from;
 * the libraries are named by `text(key)`, in `language`.
 */
export function tilePreviewDocument(css, themeFolderUrl, text, language) {
    // Only the end of the style element could leave it; "\/" is the same character in CSS.
    const styles = css.replace(/<\/style/gi, '<\\/style');
    const libraries = PREVIEW_LIBRARIES.map((library) => ({ ...library, name: escapeAttribute(text(library.key)) }));
    return `<!DOCTYPE html><html lang="${escapeAttribute(language)}"><head><meta charset="utf-8">`
        + `<base href="${escapeAttribute(themeFolderUrl)}"><style>${styles}</style><style>${PREVIEW_LAYOUT}</style></head><body>`
        + `<div class="previewCards">${libraries.map(previewCard).join('')}</div>`
        + `<div class="homeLibraryButtonContainer">${libraries.map(previewButton).join('')}</div>`
        + '</body></html>';
}

function previewCard(library) {
    return `<div class="card backdropCard" data-type="CollectionFolder" data-collectiontype="${library.collectionType}">`
        + '<div class="cardBox"><div class="cardScalable"><div class="cardPadder"></div>'
        + `<a class="cardImageContainer cardContent" aria-label="${library.name}"></a><div class="cardOverlayContainer"></div>`
        + `</div><div class="cardText">${library.name}</div></div></div>`;
}

function previewButton(library) {
    return '<a class="raised homeLibraryButton"><span class="material-icons homeLibraryIcon">'
        + `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${library.icon}"/></svg></span>`
        + `<span class="homeLibraryText">${library.name}</span></a>`;
}

function escapeAttribute(text) {
    return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/* ---------- server calls ---------- */

async function request(path, init = {}) {
    const headers = { Authorization: `MediaBrowser Token="${ApiClient.accessToken()}"`, ...(init.headers ?? {}) };
    const response = await fetch(ApiClient.getUrl(path), { ...init, headers });
    if (!response.ok) {
        throw await requestError(response);
    }
    return response;
}

/** The error of a refused request: the answer's text, or for an answer in JSON (ErrorDto) its message and code. */
async function requestError(response) {
    const answer = await response.text();
    const error = new Error(answer || `HTTP ${response.status}`);
    if (answer && response.headers.get('Content-Type')?.includes(JSON_CONTENT)) {
        const body = JSON.parse(answer);
        error.code = body?.code;
        error.message = body?.message ?? error.message;
    }
    return error;
}

const setText = (view, selector, text) => {
    view.querySelector(selector).textContent = text;
};

function showError(error, state) {
    Dashboard.hideLoadingMsg();
    Dashboard.alert('Ambient Dark: ' + describeError(error, state.text));
}

/** The texts come once per page; they are written on every visit, as the language can change in between. */
async function loadTexts(view, state) {
    state.strings ??= await (await request(STRINGS_PATH)).json();
    applyTexts(view, state.text);
}

async function loadConfig(view) {
    const config = await ApiClient.getPluginConfiguration(pluginId);
    view.querySelectorAll('[data-config]').forEach((input) => writeInputValue(input, config[input.dataset.config]));
}

async function saveConfig(view) {
    const config = await ApiClient.getPluginConfiguration(pluginId);
    view.querySelectorAll('[data-config]').forEach((input) => {
        config[input.dataset.config] = readInputValue(input);
    });
    const result = await ApiClient.updatePluginConfiguration(pluginId, config);
    Dashboard.processPluginConfigurationUpdateResult(result);
}

async function loadStatus(view, state) {
    const status = await (await request(STATUS_PATH)).json();
    setText(view, '#ambientDarkStatusFlashFix', describeMode(status.injectionMode, state.text));
    setText(view, '#ambientDarkStatusScript', state.text(status.scriptActive ? 'settings.status.scriptLoaded' : 'settings.status.scriptNotLoaded'));
    setText(view, '#ambientDarkStatusVersion', status.version);
    setText(view, '#ambientDarkStatusReason', status.lastError ?? '');
    view.querySelector('#ambientDarkThemeLink').href = ApiClient.getUrl(THEME_PATH);
    const repository = await (await request(REPOSITORY_PATH)).json();
    setText(view, '#ambientDarkStatusRepository', describeRepository(repository, ApiClient.getUrl(MANIFEST_PATH), state.text));
}

/* ---------- avatar gallery ---------- */

async function loadAvatars(view, state) {
    state.avatars = await (await request(AVATARS_PATH)).json();
    renderAvatars(view, state);
}

function renderAvatars(view, state) {
    let index = 0;
    const sections = groupAvatars(state.avatars, state.text('avatar.otherGroup')).map((group) =>
        createGroupSection(group.title, group.avatars.map((avatar) => createTile(view, state, avatar, index++))));
    view.querySelector('#ambientDarkAvatarGrid').replaceChildren(...sections);
    setText(view, '#ambientDarkAvatarMessage', state.avatars.length === 0 ? state.text('settings.avatars.empty') : '');
}

function createGroupSection(title, tiles) {
    const section = document.createElement('div');
    const grid = document.createElement('div');
    section.className = 'ambientdark-admin-avatar-group';
    grid.className = 'ambientdark-admin-avatars';
    if (title) {
        const heading = document.createElement('h4');
        heading.className = 'ambientdark-admin-avatar-group-title';
        heading.textContent = title;
        section.append(heading);
    }
    grid.append(...tiles);
    section.append(grid);
    return section;
}

function createTile(view, state, avatar, index) {
    const tile = document.createElement('div');
    const image = document.createElement('img');
    const label = document.createElement('span');
    const remove = document.createElement('button');
    tile.className = 'ambientdark-admin-avatar';
    tile.draggable = true;
    tile.dataset.index = String(index);
    tile.title = avatar.label;
    image.alt = avatar.label;
    label.textContent = avatar.caption || avatar.label;
    remove.type = 'button';
    remove.className = 'ambientdark-admin-avatar-delete';
    remove.textContent = state.text('settings.avatars.delete');
    remove.addEventListener('click', () => deleteAvatar(view, state, avatar));
    tile.append(image, label, remove);
    showImage(state, avatar, image);
    addDragHandlers(view, state, tile);
    return tile;
}

async function showImage(state, avatar, image) {
    try {
        if (!state.imageUrls.has(avatar.id)) {
            const blob = await (await request(avatar.url)).blob();
            state.imageUrls.set(avatar.id, URL.createObjectURL(blob));
        }
        image.src = state.imageUrls.get(avatar.id);
    } catch (error) {
        console.debug('Ambient Dark: avatar image failed', error);
    }
}

function addDragHandlers(view, state, tile) {
    tile.addEventListener('dragstart', (event) => {
        state.dragIndex = Number(tile.dataset.index);
        event.dataTransfer.effectAllowed = 'move';
        tile.classList.add('ambientdark-dragging');
    });
    tile.addEventListener('dragend', () => tile.classList.remove('ambientdark-dragging'));
    tile.addEventListener('dragover', (event) => event.preventDefault());
    tile.addEventListener('drop', (event) => {
        event.preventDefault();
        event.stopPropagation();
        reorder(view, state, state.dragIndex, Number(tile.dataset.index));
    });
}

async function reorder(view, state, fromIndex, toIndex) {
    if (fromIndex === toIndex) {
        return;
    }
    if (!isSameGroup(state.avatars[fromIndex], state.avatars[toIndex])) {
        setText(view, '#ambientDarkAvatarMessage', state.text('settings.avatars.sameGroupOnly'));
        return;
    }
    state.avatars = moveItem(state.avatars, fromIndex, toIndex);
    renderAvatars(view, state);
    try {
        await request(AVATARS_PATH + '/order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: state.avatars.map((avatar) => avatar.id) }),
        });
    } catch (error) {
        setText(view, '#ambientDarkAvatarMessage', state.text('settings.avatars.orderNotSaved', [describeError(error, state.text)]));
    }
}

async function uploadFiles(view, state, files) {
    const errors = [];
    for (const file of files) {
        const form = new FormData();
        form.append('file', file);
        try {
            await request(AVATARS_PATH, { method: 'POST', body: form });
        } catch (error) {
            errors.push(`${file.name}: ${describeError(error, state.text)}`);
        }
    }
    await loadAvatars(view, state);
    if (errors.length > 0) {
        setText(view, '#ambientDarkAvatarMessage', errors.join(' · '));
    }
}

async function deleteAvatar(view, state, avatar) {
    if (!window.confirm(state.text('settings.avatars.confirmDelete', [avatar.label]))) {
        return;
    }
    try {
        await request(`${AVATARS_PATH}/${encodeURIComponent(avatar.id)}`, { method: 'DELETE' });
        URL.revokeObjectURL(state.imageUrls.get(avatar.id) ?? '');
        state.imageUrls.delete(avatar.id);
        await loadAvatars(view, state);
    } catch (error) {
        setText(view, '#ambientDarkAvatarMessage', state.text('settings.avatars.notDeleted', [describeError(error, state.text)]));
    }
}

function addDropzone(view, state) {
    const dropzone = view.querySelector('#ambientDarkDropzone');
    const fileInput = view.querySelector('#ambientDarkAvatarFiles');
    fileInput.addEventListener('change', () => {
        const files = Array.from(fileInput.files);
        fileInput.value = '';
        uploadFiles(view, state, files);
    });
    dropzone.addEventListener('dragover', (event) => {
        event.preventDefault();
        dropzone.classList.add('ambientdark-dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('ambientdark-dragover'));
    dropzone.addEventListener('drop', (event) => {
        event.preventDefault();
        dropzone.classList.remove('ambientdark-dragover');
        uploadFiles(view, state, Array.from(event.dataTransfer.files));
    });
}

/* ---------- fields the previews follow ---------- */

/** The colour field behind "Custom": it holds the accent Save stores, whichever swatch wrote it. */
const accentField = (view) => view.querySelector('#ambientDarkAccent');
const glowField = (view) => view.querySelector('[data-config="EnableAmbientGlow"]');

/* ---------- tile design preview ---------- */

/** Address of the background glow in an accent that is not saved yet. */
export function glowPreviewUrl(accent) {
    return `${GLOW_PREVIEW_PATH}?${new URLSearchParams({ accent })}`;
}

/** Shows the design and accent chosen on the page. Of overlapping requests (a dragged colour) only the last one shows. */
async function updateTilePreview(view, state) {
    const design = view.querySelector('#ambientDarkTileDesign').value;
    const accent = accentField(view).value;
    const ticket = ++state.previewTicket;
    try {
        const css = await (await request(tilePreviewUrl(design, accent))).text();
        if (ticket === state.previewTicket) {
            const page = tilePreviewDocument(css, ApiClient.getUrl(THEME_FOLDER), state.text, state.language());
            view.querySelector('#ambientDarkTilePreview').srcdoc = page;
            setText(view, '#ambientDarkTilePreviewMessage', '');
        }
    } catch (error) {
        if (ticket === state.previewTicket) {
            setText(view, '#ambientDarkTilePreviewMessage', state.text('settings.tileDesign.previewUnavailable', [describeError(error, state.text)]));
        }
    }
}

/** Makes the preview frame as tall as its page: when a page has loaded and when the frame's width changes. */
function fitPreviewHeight(frame) {
    const fit = () => {
        const height = Math.ceil(frame.contentDocument?.body?.getBoundingClientRect().height ?? 0);
        if (height > 0) {
            frame.style.height = `${height}px`;
        }
    };
    frame.addEventListener('load', fit);
    if (typeof ResizeObserver === 'function') {
        // A frame after the observer's turn: changing the height inside it would report a resize loop.
        new ResizeObserver(() => window.requestAnimationFrame(fit)).observe(frame);
    }
}

function addTilePreview(view, state) {
    accentField(view).addEventListener('input', () => updateTilePreview(view, state));
    fitPreviewHeight(view.querySelector('#ambientDarkTilePreview'));
}

/* ---------- background glow behind the page ---------- */

function themeLoaded(view) {
    const root = view.ownerDocument.documentElement;
    return view.ownerDocument.defaultView.getComputedStyle(root).getPropertyValue(THEME_PROPERTY).trim() !== '';
}

function glowStyle(view) {
    const page = view.ownerDocument;
    let style = page.getElementById(GLOW_STYLE_ID);
    if (!style) {
        style = page.createElement('style');
        style.id = GLOW_STYLE_ID;
        page.head.append(style);
    }
    return style;
}

/**
 * Shows the glow on or off, in `accent`, on the page behind the settings, as theme.css will show it once saved. The
 * style stays until the next page load, which brings a theme.css of the saved settings. Of overlapping requests (a
 * dragged colour) only the last one shows.
 */
async function showGlow(view, state, enabled, accent) {
    if (!themeLoaded(view)) {
        return;
    }
    const ticket = ++state.glowTicket;
    try {
        const css = enabled ? await (await request(glowPreviewUrl(accent))).text() : NO_GLOW_CSS;
        if (ticket === state.glowTicket) {
            glowStyle(view).textContent = css;
        }
    } catch (error) {
        if (ticket === state.glowTicket) {
            showError(error, state);
        }
    }
}

/** The glow switch and colour chosen on the page, saved or not. */
function showGlowChoice(view, state) {
    return showGlow(view, state, glowField(view).checked, accentField(view).value);
}

/** The glow switch and colour as saved: loaded with the page, or stored by Save. */
function rememberSavedGlow(view, state) {
    state.savedGlow = { enabled: glowField(view).checked, accent: accentField(view).value };
}

/** Leaving the page without saving: the page behind shows the saved glow again. */
function restoreSavedGlow(view, state) {
    const saved = state.savedGlow;
    if (saved && (saved.enabled !== glowField(view).checked || saved.accent !== accentField(view).value)) {
        showGlow(view, state, saved.enabled, saved.accent);
    }
}

function addGlowPreview(view, state) {
    glowField(view).addEventListener('change', () => showGlowChoice(view, state));
    accentField(view).addEventListener('input', () => showGlowChoice(view, state));
    view.addEventListener('viewbeforehide', () => restoreSavedGlow(view, state));
}

/* ---------- page wiring ---------- */

/**
 * The page's state. Its texts are in the language Jellyfin shows the page in: Jellyfin writes the user's display
 * language into <html lang>.
 */
function createState(view) {
    const state = {
        avatars: [],
        dragIndex: -1,
        glowTicket: 0,
        imageUrls: new Map(),
        previewTicket: 0,
        savedGlow: null,
        strings: null,
    };
    const lang = () => view.ownerDocument.documentElement.lang;
    state.text = (key, args) => translate(state.strings ?? {}, lang(), key, args);
    state.language = () => pickLanguage(lang(), Object.keys(state.strings ?? {}));
    return state;
}

/* ---------- accent swatches ---------- */

/**
 * Adds a swatch for each preset before "Custom". The colour field behind "Custom" (the browser's colour picker) holds
 * the colour that Save stores: a preset writes its colour into it and tells it as the picker does, with an "input"
 * event, so the swatches, the tile preview and the glow follow every new colour the same way. Like every other field,
 * Save applies it.
 */
function addAccentSwatches(view) {
    const input = accentField(view);
    const custom = view.querySelector('.ambientdark-swatch-custom');
    for (const preset of ACCENT_PRESETS) {
        const swatch = createSwatch(preset);
        swatch.addEventListener('click', () => {
            input.value = preset.colour;
            input.dispatchEvent(new input.ownerDocument.defaultView.Event('input'));
        });
        custom.before(swatch);
    }
    input.addEventListener('input', () => showAccentChoice(view));
}

function createSwatch(preset) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.className = 'ambientdark-swatch';
    swatch.dataset.accent = preset.colour;
    swatch.style.setProperty('--ambientdark-swatch', preset.colour);
    swatch.style.setProperty('--ambientdark-swatch-ink', swatchInk(preset.colour));
    const dot = document.createElement('span');
    dot.className = 'ambientdark-swatch-dot';
    const name = document.createElement('span');
    name.setAttribute('data-ambientdark-text', preset.key);
    swatch.append(dot, name);
    return swatch;
}

/**
 * Marks the swatch of the colour field's colour: its preset, else "Custom", which then shows the colour. The sample
 * under the swatches takes the colour too.
 */
function showAccentChoice(view) {
    const colour = accentField(view).value;
    const preset = presetOf(colour);
    const sample = view.querySelector('#ambientDarkAccentSample');
    sample.style.setProperty('--ambientdark-sample', colour);
    sample.style.setProperty('--ambientdark-sample-ink', swatchInk(colour));
    view.querySelectorAll('.ambientdark-swatch[data-accent]').forEach((swatch) => {
        const chosen = swatch.dataset.accent === preset?.colour;
        swatch.classList.toggle(SWATCH_CHOSEN_CLASS, chosen);
        swatch.setAttribute('aria-pressed', String(chosen));
    });
    const custom = view.querySelector('.ambientdark-swatch-custom');
    custom.classList.toggle(SWATCH_CHOSEN_CLASS, !preset);
    if (preset) {
        custom.style.removeProperty('--ambientdark-swatch');
    } else {
        custom.style.setProperty('--ambientdark-swatch', colour);
        custom.style.setProperty('--ambientdark-swatch-ink', swatchInk(colour));
    }
}

/* ---------- tile design buttons ---------- */

/** The design buttons: each writes its design into the saved field and shows it in the preview. */
function addDesignChoice(view, state) {
    const field = view.querySelector('#ambientDarkTileDesign');
    view.querySelectorAll(DESIGN_BUTTON).forEach((button) => button.addEventListener('click', () => {
        field.value = button.dataset.design;
        showDesignChoice(view);
        updateTilePreview(view, state);
    }));
}

/**
 * Marks the button of the saved design. A design the buttons don't offer (none saved yet, or an older one) reads as
 * the first, as the server reads it: the default.
 */
function showDesignChoice(view) {
    const field = view.querySelector('#ambientDarkTileDesign');
    const buttons = [...view.querySelectorAll(DESIGN_BUTTON)];
    if (!buttons.some((button) => button.dataset.design === field.value)) {
        field.value = buttons[0].dataset.design;
    }
    buttons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.design === field.value)));
}

async function onShow(view, state) {
    Dashboard.showLoadingMsg();
    try {
        await Promise.all([loadTexts(view, state), loadConfig(view)]);
        rememberSavedGlow(view, state);
        showAccentChoice(view);
        showDesignChoice(view);
        await Promise.all([loadStatus(view, state), loadAvatars(view, state), updateTilePreview(view, state)]);
        Dashboard.hideLoadingMsg();
    } catch (error) {
        showError(error, state);
    }
}

async function onSave(view, state) {
    Dashboard.showLoadingMsg();
    try {
        await saveConfig(view);
        rememberSavedGlow(view, state);
        await loadStatus(view, state);
    } catch (error) {
        showError(error, state);
    }
}

export default function (view) {
    const state = createState(view);
    view.addEventListener('viewshow', () => onShow(view, state));
    view.querySelector('#ambientDarkConfigForm').addEventListener('submit', (event) => {
        event.preventDefault();
        onSave(view, state);
    });
    addAccentSwatches(view);
    addDesignChoice(view, state);
    addTilePreview(view, state);
    addGlowPreview(view, state);
    addDropzone(view, state);
}
