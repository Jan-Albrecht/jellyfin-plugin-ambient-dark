import { test } from 'node:test';
import assert from 'node:assert/strict';
import { start, startFeatures } from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';
import { createWindow, createApiClient, createFetch, fakeJellyfinProfilePage, flush, SERVER, STRINGS } from './helpers.mjs';

const LETTERS = '<div class="alphaPicker-fixed-right"><button class="MuiToggleButton-root">#</button>'
    + '<button class="MuiToggleButton-root">A</button><button class="MuiToggleButton-root">B</button></div>';
const CARDS = '<div class="MuiAppBar-root"></div>'
    + '<div class="card" data-prefix="ALI"></div><div class="card" data-prefix="BOB"></div><div class="card" data-prefix="BEN"></div>';
const PROFILE = '<div id="userProfilePage"><div id="image"></div><input id="uploadImage" type="file">'
    + '<button id="btnAddImage"></button><button id="btnDeleteImage"></button></div>';
const TOP_BAR = '<div class="MuiAppBar-root"><div class="MuiAvatar-root"><svg></svg></div></div>';
const OWN_PROFILE_URL = `${SERVER}web/#/userprofile?userId=u1`;
const AVATARS = [{ id: 'a1', label: 'Robot', url: 'AmbientDark/avatars/a1' }];
const GALLERY_ROUTES = { 'GET AmbientDark/avatars': AVATARS, 'GET AmbientDark/avatars/a1': {}, 'POST AmbientDark/avatars/a1/apply': 204 };

const APPLY = 'POST AmbientDark/avatars/a1/apply';
const applied = (calls) => calls.filter((call) => call.key === APPLY).length;
const topBarAvatar = (win) => win.document.querySelector('.MuiAvatar-root');

/** Profile page with top bar, gallery fetches and the ApiClient as window.ApiClient, gallery started. */
function startProfilePage(routes = GALLERY_ROUTES) {
    const win = createWindow(TOP_BAR + PROFILE, OWN_PROFILE_URL);
    const { fetch, calls } = createFetch(routes);
    const apiClient = createApiClient();
    win.fetch = fetch;
    win.ApiClient = apiClient;
    return { win, calls, apiClient };
}

async function chooseFirstAvatar(win) {
    win.document.querySelector('.ambientdark-avatar-button').click();
    await flush();
    win.document.querySelector('.ambientdark-avatar-item').click();
    await flush();
    await flush();
}

function placeCards(win, bottoms) {
    win.document.querySelector('.MuiAppBar-root').getBoundingClientRect = () => ({ bottom: 60 });
    win.document.querySelectorAll('.card').forEach((card, index) => {
        card.getBoundingClientRect = () => ({ bottom: bottoms[index] });
    });
}

const letterButton = (win, letter) =>
    Array.from(win.document.querySelectorAll('.MuiToggleButton-root')).find((b) => b.textContent === letter);

const libraryTile = (type, name) => `<div class="card" data-type="${type}"><a class="cardImageContainer" aria-label="${name}"></a></div>`;
const TILES = libraryTile('CollectionFolder', 'Movies') + libraryTile('UserView', 'Collections') + libraryTile('Movie', 'Some Long Film Title');
const NAME_SCALE = '--ambientdark-name-scale';
/** The client config for Cinema tiles, whose names the script fits. */
const CINEMA = { fitTileNames: true, tileDesign: 'Cinema' };
/** Canvas text width per character at the script's 100px font: half an em. */
const CHARACTER_PX = 50;

/** jsdom has no canvas: a 2D context whose text is CHARACTER_PX per character; records what was measured. */
function fakeCanvas(win) {
    const measured = [];
    win.HTMLCanvasElement.prototype.getContext = () => ({
        font: '',
        measureText(text) {
            measured.push(text);
            return { width: text.length * CHARACTER_PX };
        },
    });
    return measured;
}

const nameScale = (card) => card.style.getPropertyValue(NAME_SCALE);

test('start loads the client config and starts the enabled features', async () => {
    const win = createWindow('');
    const { fetch, calls } = createFetch({ 'GET AmbientDark/client-config': { forceNoPagination: true } });
    win.fetch = fetch;
    win.ApiClient = createApiClient('u7');

    await start(win);

    assert.equal(calls[0].key, 'GET AmbientDark/client-config');
    assert.equal(win.localStorage.getItem('u7-libraryPageSize'), '0');
});

test('start loads the texts together with the client config and starts the features with them', async () => {
    const win = createWindow(PROFILE, OWN_PROFILE_URL);
    const { fetch, calls } = createFetch({ 'GET AmbientDark/client-config': { enableAvatarGallery: true }, 'GET AmbientDark/strings': STRINGS });
    win.fetch = fetch;
    win.ApiClient = createApiClient('u1');

    await start(win);

    assert.deepEqual(calls.map((call) => call.key), ['GET AmbientDark/client-config', 'GET AmbientDark/strings']);
    assert.equal(win.document.querySelector('.ambientdark-avatar-button').textContent, STRINGS.en['avatar.choose']);
});

test('start gives up quietly when the texts cannot be loaded', async () => {
    const win = createWindow('');
    win.fetch = createFetch({ 'GET AmbientDark/client-config': { forceNoPagination: true }, 'GET AmbientDark/strings': 500 }).fetch;
    win.ApiClient = createApiClient('u7');
    let logged = false;
    win.console.debug = () => {
        logged = true;
    };

    await start(win);

    assert.equal(logged, true);
    assert.equal(win.localStorage.getItem('u7-libraryPageSize'), null, 'no feature starts without its texts');
});

test('start gives up quietly when ApiClient never appears', async () => {
    const win = createWindow('');
    let logged = false;
    win.console.debug = () => {
        logged = true;
    };

    await start(win);

    assert.equal(logged, true);
});

test('no pagination survives a storage error', () => {
    const win = createWindow('');
    const apiClient = { ...createApiClient(), getCurrentUserId: () => { throw new Error('signed out'); } };

    assert.doesNotThrow(() => startFeatures(win, apiClient, { forceNoPagination: true }));
});

test('A–Z highlight marks the letter of the first card below the header', () => {
    const win = createWindow(LETTERS + CARDS);
    placeCards(win, [40, 300, 600]);

    startFeatures(win, createApiClient(), { enableAlphaHighlight: true });
    win.dispatchEvent(new win.Event('scroll'));

    assert.equal(letterButton(win, 'B').classList.contains('ambientdark-current'), true);
    assert.equal(letterButton(win, 'A').classList.contains('ambientdark-current'), false);
});

test('A–Z highlight does nothing without an alphabet bar', () => {
    const win = createWindow(CARDS);
    placeCards(win, [40, 300, 600]);

    startFeatures(win, createApiClient(), { enableAlphaHighlight: true });

    assert.doesNotThrow(() => win.dispatchEvent(new win.Event('resize')));
});

test('A–Z click jumps to the first card with that letter instead of filtering', () => {
    const win = createWindow(LETTERS + CARDS);
    placeCards(win, [40, 300, 600]);
    startFeatures(win, createApiClient(), { alphaClickJumps: true });
    let reachedPage = false;
    win.document.body.addEventListener('click', () => {
        reachedPage = true;
    });

    letterButton(win, 'B').click();
    win.document.querySelector('.card').click();

    const bob = win.document.querySelector('[data-prefix="BOB"]');
    assert.equal(bob.dataset.scrolled, 'true');
    assert.equal(bob.style.scrollMarginTop, '60px');
    assert.equal(reachedPage, true, 'clicks outside the A–Z bar keep working');
});

test('avatar button appears on the own profile page only', () => {
    const own = createWindow(PROFILE, `${SERVER}web/#/userprofile?userId=u1`);
    const other = createWindow(PROFILE, `${SERVER}web/#/userprofile?userId=someone-else`);

    startFeatures(own, createApiClient('u1'), { enableAvatarGallery: true }, STRINGS);
    startFeatures(other, createApiClient('u1'), { enableAvatarGallery: true }, STRINGS);

    assert.equal(own.document.querySelectorAll('.ambientdark-avatar-button').length, 1);
    assert.equal(other.document.querySelector('.ambientdark-avatar-button'), null);
});

test('avatar dialog lists the gallery images', async () => {
    const win = createWindow(PROFILE);
    const { fetch, calls } = createFetch(GALLERY_ROUTES);
    win.fetch = fetch;
    startFeatures(win, createApiClient(), { enableAvatarGallery: true }, STRINGS);

    win.document.querySelector('.ambientdark-avatar-button').click();
    await flush();

    const item = win.document.querySelector('.ambientdark-avatar-item');
    assert.equal(item.textContent, 'Robot');
    assert.equal(item.querySelector('img').src, 'blob:avatar');
    assert.equal(calls[0].init.headers.Authorization, 'MediaBrowser Token="tok"');
});

test('choosing an avatar goes through the profile page but is saved by Ambient Dark, without a reload', async () => {
    const { win, calls, apiClient } = startProfilePage();
    const page = fakeJellyfinProfilePage(win);
    startFeatures(win, apiClient, { enableAvatarGallery: true }, STRINGS);

    await chooseFirstAvatar(win);

    assert.equal(page.files.length, 1);
    assert.equal(page.files[0].name, 'Robot');
    assert.equal(page.files[0].type, 'image/png');
    assert.equal(applied(calls), 1);
    assert.deepEqual(apiClient.jellyfinCalls, [], 'Jellyfin\'s own upload is not used');
    assert.equal(page.refreshed, 1, 'Jellyfin refreshes its cached user and shows Delete Image');
    assert.ok(topBarAvatar(win).classList.contains('ambientdark-avatar-override'));
    assert.equal(win.document.querySelector('.ambientdark-avatar-backdrop'), null, 'dialog closes');
});

test('a failed save during the hand-over shows an error in the dialog', async () => {
    const { win, apiClient } = startProfilePage({ ...GALLERY_ROUTES, [APPLY]: 403 });
    const page = fakeJellyfinProfilePage(win);
    startFeatures(win, apiClient, { enableAvatarGallery: true }, STRINGS);

    await chooseFirstAvatar(win);

    assert.equal(page.failed, 1);
    assert.match(win.document.querySelector('.ambientdark-avatar-message').textContent, /Could not set/);
    assert.equal(topBarAvatar(win).classList.contains('ambientdark-avatar-override'), false);
});

test('deleting the picture resets the top-bar avatar without a reload', async () => {
    const { win, apiClient } = startProfilePage();
    fakeJellyfinProfilePage(win);
    startFeatures(win, apiClient, { enableAvatarGallery: true }, STRINGS);
    await chooseFirstAvatar(win);

    win.document.querySelector('#btnDeleteImage').click();
    await flush();

    const avatar = topBarAvatar(win);
    assert.deepEqual(apiClient.jellyfinCalls, ['delete u1'], 'Jellyfin deletes the picture itself');
    assert.ok(avatar.classList.contains('ambientdark-avatar-cleared'));
    assert.equal(avatar.classList.contains('ambientdark-avatar-override'), false);
    assert.equal(avatar.style.backgroundImage, '');
});

test('Jellyfin\'s own upload still works and updates the top-bar avatar', async () => {
    const { win, apiClient } = startProfilePage();
    startFeatures(win, apiClient, { enableAvatarGallery: true }, STRINGS);

    await win.ApiClient.deleteUserImage('u1', 'Primary');
    await win.ApiClient.uploadUserImage('u1', 'Primary', new win.File(['x'], 'me.png', { type: 'image/png' }));

    const avatar = topBarAvatar(win);
    assert.deepEqual(apiClient.jellyfinCalls, ['delete u1', 'upload u1']);
    assert.ok(avatar.classList.contains('ambientdark-avatar-override'));
    assert.equal(avatar.classList.contains('ambientdark-avatar-cleared'), false);
});

test('changing another user\'s picture leaves the top bar alone', async () => {
    const { win, apiClient } = startProfilePage();
    startFeatures(win, apiClient, { enableAvatarGallery: true }, STRINGS);

    await win.ApiClient.uploadUserImage('u2', 'Primary', new win.File(['x'], 'kid.png', { type: 'image/png' }));
    await win.ApiClient.deleteUserImage('u2', 'Primary');

    assert.deepEqual(apiClient.jellyfinCalls, ['upload u2', 'delete u2']);
    assert.equal(topBarAvatar(win).className, 'MuiAvatar-root');
});

test('the ApiClient is wrapped only once', async () => {
    const { win, apiClient } = startProfilePage();
    startFeatures(win, apiClient, { enableAvatarGallery: true }, STRINGS);
    const wrapped = win.ApiClient.uploadUserImage;

    win.document.body.appendChild(win.document.createElement('div'));
    await flush();
    win.dispatchEvent(new win.HashChangeEvent('hashchange'));

    assert.equal(win.ApiClient.uploadUserImage, wrapped);
});

test('when the profile page never takes the file, Ambient Dark saves it directly', async () => {
    const { win, calls, apiClient } = startProfilePage();
    Object.defineProperty(win.document.querySelector('#uploadImage'), 'files', { value: null, writable: true });
    startFeatures(win, apiClient, { enableAvatarGallery: true }, STRINGS);

    await chooseFirstAvatar(win);

    assert.equal(applied(calls), 1);
    assert.match(win.document.querySelector('#image').style.backgroundImage, /blob:avatar/);
    assert.ok(topBarAvatar(win).classList.contains('ambientdark-avatar-override'));
});

test('without Jellyfin\'s picture calls on ApiClient, Ambient Dark saves the avatar directly', async () => {
    const { win, calls, apiClient } = startProfilePage();
    win.ApiClient = { getCurrentUserId: () => 'u1' };
    const page = fakeJellyfinProfilePage(win);
    startFeatures(win, apiClient, { enableAvatarGallery: true }, STRINGS);

    await chooseFirstAvatar(win);

    assert.equal(page.files.length, 0, 'nothing is handed to the page');
    assert.equal(applied(calls), 1);
});

test('a browser without DataTransfer falls back to the server', async () => {
    const { win, calls, apiClient } = startProfilePage();
    win.DataTransfer = undefined;
    startFeatures(win, apiClient, { enableAvatarGallery: true }, STRINGS);

    await chooseFirstAvatar(win);

    assert.equal(applied(calls), 1);
});

test('without a userId in the URL the server sets the avatar', async () => {
    const win = createWindow(PROFILE);
    const { fetch, calls } = createFetch(GALLERY_ROUTES);
    win.fetch = fetch;
    win.ApiClient = createApiClient();
    startFeatures(win, win.ApiClient, { enableAvatarGallery: true }, STRINGS);

    await chooseFirstAvatar(win);

    assert.equal(applied(calls), 1);
});

test('avatar dialog shows errors and closes with Escape or the backdrop', async () => {
    const win = createWindow(PROFILE);
    win.fetch = createFetch({ 'GET AmbientDark/avatars': new Error('offline') }).fetch;
    startFeatures(win, createApiClient(), { enableAvatarGallery: true }, STRINGS);

    win.document.querySelector('.ambientdark-avatar-button').click();
    await flush();
    assert.match(win.document.querySelector('.ambientdark-avatar-message').className, /ambientdark-error/);
    win.document.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape' }));
    assert.equal(win.document.querySelector('.ambientdark-avatar-backdrop'), null);

    win.document.querySelector('.ambientdark-avatar-button').click();
    await flush();
    win.document.querySelector('.ambientdark-avatar-backdrop').click();
    assert.equal(win.document.querySelector('.ambientdark-avatar-backdrop'), null);
});

test('avatar dialog shows the groups with headings and captions', async () => {
    const grouped = [
        { id: 'a1', label: 'basic-Robot', group: 'Basic', caption: 'Robot', url: 'AmbientDark/avatars/a1' },
        { id: 'a2', label: 'cars-red porsche', group: 'Cars', caption: 'red porsche', url: 'AmbientDark/avatars/a2' },
        { id: 'a3', label: 'Owl', group: null, caption: 'Owl', url: 'AmbientDark/avatars/a3' },
    ];
    const win = createWindow(PROFILE);
    win.fetch = createFetch({ 'GET AmbientDark/avatars': grouped, 'GET AmbientDark/avatars/a1': {}, 'GET AmbientDark/avatars/a2': {}, 'GET AmbientDark/avatars/a3': {} }).fetch;
    startFeatures(win, createApiClient(), { enableAvatarGallery: true }, STRINGS);

    win.document.querySelector('.ambientdark-avatar-button').click();
    await flush();

    const sections = [...win.document.querySelectorAll('.ambientdark-avatar-group')];
    const captions = sections.map((section) => [...section.querySelectorAll('.ambientdark-avatar-label')].map((label) => label.textContent));
    assert.deepEqual(sections.map((section) => section.getAttribute('aria-label')), ['Basic', 'Cars', 'Other']);
    assert.deepEqual([...win.document.querySelectorAll('.ambientdark-avatar-group-title')].map((title) => title.textContent), ['Basic', 'Cars', 'Other']);
    assert.deepEqual(captions, [['Robot'], ['red porsche'], ['Owl']]);
});

test('avatar dialog without groups shows one grid and no headings', async () => {
    const win = createWindow(PROFILE);
    win.fetch = createFetch(GALLERY_ROUTES).fetch;
    startFeatures(win, createApiClient(), { enableAvatarGallery: true }, STRINGS);

    win.document.querySelector('.ambientdark-avatar-button').click();
    await flush();

    assert.equal(win.document.querySelectorAll('.ambientdark-avatar-grid').length, 1);
    assert.equal(win.document.querySelector('.ambientdark-avatar-group-title'), null);
    assert.equal(win.document.querySelector('.ambientdark-avatar-label').textContent, 'Robot');
});

test('avatar dialog handles an empty gallery and a failed apply', async () => {
    const win = createWindow(PROFILE);
    win.fetch = createFetch({ 'GET AmbientDark/avatars': [] }).fetch;
    startFeatures(win, createApiClient(), { enableAvatarGallery: true }, STRINGS);
    win.document.querySelector('.ambientdark-avatar-button').click();
    await flush();
    assert.match(win.document.querySelector('.ambientdark-avatar-message').textContent, /No avatars yet/);
    win.document.querySelector('.ambientdark-avatar-close').click();

    win.fetch = createFetch({ 'GET AmbientDark/avatars': AVATARS, 'GET AmbientDark/avatars/a1': 500, 'POST AmbientDark/avatars/a1/apply': 500 }).fetch;
    win.document.querySelector('.ambientdark-avatar-button').click();
    await flush();
    win.document.querySelector('.ambientdark-avatar-item').click();
    await flush();
    assert.match(win.document.querySelector('.ambientdark-avatar-message').textContent, /Could not set/);
    assert.equal(win.document.querySelector('.ambientdark-avatar-item').disabled, false);
});

/** Texts with a small German table, so these tests don't depend on the wording of de.json. */
const WITH_GERMAN = {
    ...STRINGS,
    de: { 'avatar.choose': 'Avatar wählen', 'avatar.close': 'Schließen', 'avatar.otherGroup': 'Andere', 'avatar.none': 'Noch keine Avatare.' },
};

test('the avatar button and dialog speak the language Jellyfin shows the page in', async () => {
    const win = createWindow(PROFILE);
    win.document.documentElement.lang = 'de-DE';
    const grouped = [{ id: 'a1', label: 'basic-Robot', group: 'Basic', caption: 'Robot', url: 'AmbientDark/avatars/a1' }, { ...AVATARS[0], id: 'a2', group: null }];
    win.fetch = createFetch({ 'GET AmbientDark/avatars': grouped, 'GET AmbientDark/avatars/a1': {}, 'GET AmbientDark/avatars/a2': {} }).fetch;
    startFeatures(win, createApiClient(), { enableAvatarGallery: true }, WITH_GERMAN);

    const button = win.document.querySelector('.ambientdark-avatar-button');
    assert.equal(button.textContent, 'Avatar wählen');
    button.click();
    const message = win.document.querySelector('.ambientdark-avatar-message');
    assert.equal(message.textContent, STRINGS.en['avatar.loading'], 'a text de lacks comes in English');
    await flush();

    assert.equal(win.document.querySelector('.ambientdark-avatar-title').textContent, 'Avatar wählen');
    assert.equal(win.document.querySelector('.ambientdark-avatar-dialog').getAttribute('aria-label'), 'Avatar wählen');
    assert.equal(win.document.querySelector('.ambientdark-avatar-close').getAttribute('aria-label'), 'Schließen');
    assert.deepEqual([...win.document.querySelectorAll('.ambientdark-avatar-group-title')].map((title) => title.textContent), ['Basic', 'Andere']);
    assert.equal(message.textContent, '');
});

test('the avatar texts change when Jellyfin changes the page\'s language', async () => {
    const win = createWindow(PROFILE);
    win.fetch = createFetch({ 'GET AmbientDark/avatars': [] }).fetch;
    startFeatures(win, createApiClient(), { enableAvatarGallery: true }, WITH_GERMAN);
    win.document.querySelector('.ambientdark-avatar-button').click();
    await flush();
    assert.equal(win.document.querySelector('.ambientdark-avatar-message').textContent, STRINGS.en['avatar.none']);

    win.document.documentElement.lang = 'de';
    await flush();

    assert.equal(win.document.querySelector('.ambientdark-avatar-button').textContent, 'Avatar wählen');
    assert.equal(win.document.querySelector('.ambientdark-avatar-close').getAttribute('aria-label'), 'Schließen');
    assert.equal(win.document.querySelector('.ambientdark-avatar-message').textContent, 'Noch keine Avatare.');
});

test('without texts the avatar button shows its key rather than nothing', () => {
    const win = createWindow(PROFILE);

    startFeatures(win, createApiClient(), { enableAvatarGallery: true }, null);

    assert.equal(win.document.querySelector('.ambientdark-avatar-button').textContent, 'avatar.choose');
});

test('avatar button is added when the profile page renders later', async () => {
    const win = createWindow('<main></main>');
    startFeatures(win, createApiClient(), { enableAvatarGallery: true }, STRINGS);

    win.document.querySelector('main').innerHTML = PROFILE;
    await flush();

    assert.equal(win.document.querySelectorAll('.ambientdark-avatar-button').length, 1);
});

test('tile name fitting shrinks only library names too long for the Cinema tiles', async () => {
    const win = createWindow(TILES);
    const measured = fakeCanvas(win);

    startFeatures(win, createApiClient(), CINEMA);
    await flush();

    const [movies, collections, film] = win.document.querySelectorAll('.card');
    assert.equal(nameScale(movies), '1');
    // COLLECTIONS: 11 capitals of .5em plus .01em letter spacing each = 5.61em on a 4.83em line.
    assert.equal(nameScale(collections), '0.861');
    assert.equal(nameScale(film), '', 'not a library tile');
    assert.ok(measured.includes('COLLECTIONS'));
});

test('tile name fitting fits the names of channels too, which My Media shows like libraries', async () => {
    const win = createWindow(libraryTile('Channel', 'Radio') + libraryTile('Channel', 'Hoerspielklassiker'));
    const measured = fakeCanvas(win);

    startFeatures(win, createApiClient(), CINEMA);
    await flush();

    const [radio, longName] = win.document.querySelectorAll('.card');
    assert.equal(nameScale(radio), '1');
    assert.ok(Number(nameScale(longName)) < 1, 'a long channel name is set smaller');
    assert.ok(measured.includes('RADIO'));
});

test('tile name fitting measures a name once and fits tiles Jellyfin renders later', async () => {
    const win = createWindow(`<main>${TILES}</main>`);
    const measured = fakeCanvas(win);
    startFeatures(win, createApiClient(), CINEMA);
    await flush();
    const measuredAtStart = measured.length;

    win.document.querySelector('main').append(win.document.createElement('div'));
    await flush();
    assert.equal(measured.length, measuredAtStart, 'the same names are not measured again');

    win.document.querySelector('main').insertAdjacentHTML('beforeend', libraryTile('CollectionFolder', 'Documentaries'));
    await flush();
    // DOCUMENTARIES: 13 × .51em = 6.63em on a 4.83em line.
    assert.equal(nameScale(win.document.querySelector('.card:last-child')), '0.729');
});

test('tile name fitting measures Light Streak names as written, in its own font', async () => {
    const win = createWindow(libraryTile('CollectionFolder', 'Movies') + libraryTile('CollectionFolder', 'Dokumentationen'));
    const measured = fakeCanvas(win);
    const loads = [];
    Object.defineProperty(win.document, 'fonts', { value: { load: async (font) => loads.push(font), addEventListener() {} } });

    startFeatures(win, createApiClient(), { fitTileNames: true, tileDesign: 'LightStreak' });
    await flush();

    const [movies, documentaries] = win.document.querySelectorAll('.card');
    assert.equal(nameScale(movies), '1');
    // Dokumentationen: 15 letters of .5em less .0125em letter spacing each = 7.3125em on a 7.13em line.
    assert.equal(nameScale(documentaries), '0.975');
    assert.ok(measured.includes('Dokumentationen'));
    assert.deepEqual([...new Set(loads)], ["700 100px 'Outfit'"]);
});

test('tile name fitting leaves the Glow tiles alone', async () => {
    const win = createWindow(TILES);
    const measured = fakeCanvas(win);

    startFeatures(win, createApiClient(), { fitTileNames: true, tileDesign: 'Glow' });
    await flush();

    assert.deepEqual(measured, []);
    assert.equal(nameScale(win.document.querySelector('.card')), '');
});

test('tile name fitting waits for the tile font and still fits when it fails to load', async () => {
    const win = createWindow(TILES);
    fakeCanvas(win);
    const loads = [];
    const logged = [];
    win.console.debug = (...args) => logged.push(args);
    Object.defineProperty(win.document, 'fonts', {
        value: {
            load: async (font, text) => {
                loads.push([font, text]);
                throw new Error('offline');
            },
            addEventListener() {},
        },
    });

    startFeatures(win, createApiClient(), CINEMA);
    await flush();

    assert.deepEqual(loads[0], ["700 100px 'Outfit'", 'Movies']);
    assert.equal(nameScale(win.document.querySelector('.card')), '1');
    assert.equal(logged.length, 2);
});

test('tile name fitting does nothing without a canvas', () => {
    const win = createWindow(TILES);
    win.HTMLCanvasElement.prototype.getContext = () => null;

    assert.doesNotThrow(() => startFeatures(win, createApiClient(), CINEMA));
    assert.equal(nameScale(win.document.querySelector('.card')), '');
});
