/* Ambient Dark admin page. Loaded by Jellyfin via data-controller="__plugin/AmbientDarkConfigJs". */

const pluginId = '565ef841-7f04-45ca-959b-3e0efd29738d';
const STRINGS_PATH = 'AmbientDark/strings';
const AVATARS_PATH = 'AmbientDark/avatars';
const STATUS_PATH = 'AmbientDark/status';
const REPOSITORY_PATH = 'AmbientDark/repository';
const MANIFEST_PATH = 'AmbientDark/repository/manifest.json';
const THEME_PATH = 'AmbientDark/theme.css';
const TILE_PREVIEW_PATH = 'AmbientDark/tile-preview.css';
/** Where the theme's font URLs (fonts/…) resolve, as they do from theme.css. */
const THEME_FOLDER = 'AmbientDark/';
/** The accent new installs start with: PluginConfiguration.DefaultAccentColor, which a C# test compares. */
export const DEFAULT_ACCENT = '#8080FF';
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
 * Layout of the preview page around the theme's tile rules: Jellyfin's 16:9 card shape, two columns and the icon
 * as an inline SVG (the preview has no Material Icons font).
 */
const PREVIEW_LAYOUT = 'html{color-scheme:dark}'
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
 * its content, its markup (a few descriptions hold <code>; the texts come with the plugin, never from users), its
 * title or, on an emby-select, its label.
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
    ['data-ambientdark-select-label', showSelectLabel],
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

/**
 * emby-select copies its "label" attribute into a label in front of it once, when Jellyfin upgrades the element,
 * which can be before the texts are written: both get the text.
 */
function showSelectLabel(select, text) {
    select.setAttribute('label', text);
    const label = select.parentElement?.querySelector(`label.selectLabel[for="${select.id}"]`);
    if (label) {
        label.textContent = text;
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
        if (input.type === 'select-one' && input.selectedIndex < 0) {
            // A value the list doesn't offer: the server reads it as the default, which is listed first.
            input.selectedIndex = 0;
        }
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

/* ---------- tile design preview ---------- */

/** Shows the design and accent chosen on the page. Of overlapping requests (a dragged colour) only the last one shows. */
async function updateTilePreview(view, state) {
    const design = view.querySelector('#ambientDarkTileDesign').value;
    const accent = view.querySelector('#ambientDarkAccent').value;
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
    const update = () => updateTilePreview(view, state);
    view.querySelector('#ambientDarkTileDesign').addEventListener('change', update);
    view.querySelector('#ambientDarkAccent').addEventListener('input', update);
    fitPreviewHeight(view.querySelector('#ambientDarkTilePreview'));
}

/* ---------- page wiring ---------- */

/**
 * The page's state. Its texts are in the language Jellyfin shows the page in: Jellyfin writes the user's display
 * language into <html lang>.
 */
function createState(view) {
    const state = { avatars: [], dragIndex: -1, imageUrls: new Map(), previewTicket: 0, strings: null };
    const lang = () => view.ownerDocument.documentElement.lang;
    state.text = (key, args) => translate(state.strings ?? {}, lang(), key, args);
    state.language = () => pickLanguage(lang(), Object.keys(state.strings ?? {}));
    return state;
}

/** Puts the default accent back into the colour field; like every other field, Save applies it. */
function addAccentReset(view, state) {
    view.querySelector('#ambientDarkAccentReset').addEventListener('click', () => {
        view.querySelector('#ambientDarkAccent').value = DEFAULT_ACCENT;
        updateTilePreview(view, state);
    });
}

async function onShow(view, state) {
    Dashboard.showLoadingMsg();
    try {
        await Promise.all([loadTexts(view, state), loadConfig(view)]);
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
    addAccentReset(view, state);
    addTilePreview(view, state);
    addDropzone(view, state);
}
