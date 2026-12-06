import { test } from 'node:test';
import assert from 'node:assert/strict';
import { start, startFeatures } from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';
import { createWindow, createApiClient, createFetch, fakeJellyfinProfilePage, flush, SERVER } from './helpers.mjs';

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

test('start loads the client config and starts the enabled features', async () => {
    const win = createWindow('');
    const { fetch, calls } = createFetch({ 'GET AmbientDark/client-config': { forceNoPagination: true } });
    win.fetch = fetch;
    win.ApiClient = createApiClient('u7');

    await start(win);

    assert.equal(calls[0].key, 'GET AmbientDark/client-config');
    assert.equal(win.localStorage.getItem('u7-libraryPageSize'), '0');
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

    startFeatures(own, createApiClient('u1'), { enableAvatarGallery: true });
    startFeatures(other, createApiClient('u1'), { enableAvatarGallery: true });

    assert.equal(own.document.querySelectorAll('.ambientdark-avatar-button').length, 1);
    assert.equal(other.document.querySelector('.ambientdark-avatar-button'), null);
});

test('avatar dialog lists the gallery images', async () => {
    const win = createWindow(PROFILE);
    const { fetch, calls } = createFetch(GALLERY_ROUTES);
    win.fetch = fetch;
    startFeatures(win, createApiClient(), { enableAvatarGallery: true });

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
    startFeatures(win, apiClient, { enableAvatarGallery: true });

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
    startFeatures(win, apiClient, { enableAvatarGallery: true });

    await chooseFirstAvatar(win);

    assert.equal(page.failed, 1);
    assert.match(win.document.querySelector('.ambientdark-avatar-message').textContent, /Could not set/);
    assert.equal(topBarAvatar(win).classList.contains('ambientdark-avatar-override'), false);
});

test('deleting the picture resets the top-bar avatar without a reload', async () => {
    const { win, apiClient } = startProfilePage();
    fakeJellyfinProfilePage(win);
    startFeatures(win, apiClient, { enableAvatarGallery: true });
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
    startFeatures(win, apiClient, { enableAvatarGallery: true });

    await win.ApiClient.deleteUserImage('u1', 'Primary');
    await win.ApiClient.uploadUserImage('u1', 'Primary', new win.File(['x'], 'me.png', { type: 'image/png' }));

    const avatar = topBarAvatar(win);
    assert.deepEqual(apiClient.jellyfinCalls, ['delete u1', 'upload u1']);
    assert.ok(avatar.classList.contains('ambientdark-avatar-override'));
    assert.equal(avatar.classList.contains('ambientdark-avatar-cleared'), false);
});

test('changing another user\'s picture leaves the top bar alone', async () => {
    const { win, apiClient } = startProfilePage();
    startFeatures(win, apiClient, { enableAvatarGallery: true });

    await win.ApiClient.uploadUserImage('u2', 'Primary', new win.File(['x'], 'kid.png', { type: 'image/png' }));
    await win.ApiClient.deleteUserImage('u2', 'Primary');

    assert.deepEqual(apiClient.jellyfinCalls, ['upload u2', 'delete u2']);
    assert.equal(topBarAvatar(win).className, 'MuiAvatar-root');
});

test('the ApiClient is wrapped only once', async () => {
    const { win, apiClient } = startProfilePage();
    startFeatures(win, apiClient, { enableAvatarGallery: true });
    const wrapped = win.ApiClient.uploadUserImage;

    win.document.body.appendChild(win.document.createElement('div'));
    await flush();
    win.dispatchEvent(new win.HashChangeEvent('hashchange'));

    assert.equal(win.ApiClient.uploadUserImage, wrapped);
});

test('when the profile page never takes the file, Ambient Dark saves it directly', async () => {
    const { win, calls, apiClient } = startProfilePage();
    Object.defineProperty(win.document.querySelector('#uploadImage'), 'files', { value: null, writable: true });
    startFeatures(win, apiClient, { enableAvatarGallery: true });

    await chooseFirstAvatar(win);

    assert.equal(applied(calls), 1);
    assert.match(win.document.querySelector('#image').style.backgroundImage, /blob:avatar/);
    assert.ok(topBarAvatar(win).classList.contains('ambientdark-avatar-override'));
});

test('without Jellyfin\'s picture calls on ApiClient, Ambient Dark saves the avatar directly', async () => {
    const { win, calls, apiClient } = startProfilePage();
    win.ApiClient = { getCurrentUserId: () => 'u1' };
    const page = fakeJellyfinProfilePage(win);
    startFeatures(win, apiClient, { enableAvatarGallery: true });

    await chooseFirstAvatar(win);

    assert.equal(page.files.length, 0, 'nothing is handed to the page');
    assert.equal(applied(calls), 1);
});

test('a browser without DataTransfer falls back to the server', async () => {
    const { win, calls, apiClient } = startProfilePage();
    win.DataTransfer = undefined;
    startFeatures(win, apiClient, { enableAvatarGallery: true });

    await chooseFirstAvatar(win);

    assert.equal(applied(calls), 1);
});

test('without a userId in the URL the server sets the avatar', async () => {
    const win = createWindow(PROFILE);
    const { fetch, calls } = createFetch(GALLERY_ROUTES);
    win.fetch = fetch;
    win.ApiClient = createApiClient();
    startFeatures(win, win.ApiClient, { enableAvatarGallery: true });

    await chooseFirstAvatar(win);

    assert.equal(applied(calls), 1);
});

test('avatar dialog shows errors and closes with Escape or the backdrop', async () => {
    const win = createWindow(PROFILE);
    win.fetch = createFetch({ 'GET AmbientDark/avatars': new Error('offline') }).fetch;
    startFeatures(win, createApiClient(), { enableAvatarGallery: true });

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
    startFeatures(win, createApiClient(), { enableAvatarGallery: true });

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
    startFeatures(win, createApiClient(), { enableAvatarGallery: true });

    win.document.querySelector('.ambientdark-avatar-button').click();
    await flush();

    assert.equal(win.document.querySelectorAll('.ambientdark-avatar-grid').length, 1);
    assert.equal(win.document.querySelector('.ambientdark-avatar-group-title'), null);
    assert.equal(win.document.querySelector('.ambientdark-avatar-label').textContent, 'Robot');
});

test('avatar dialog handles an empty gallery and a failed apply', async () => {
    const win = createWindow(PROFILE);
    win.fetch = createFetch({ 'GET AmbientDark/avatars': [] }).fetch;
    startFeatures(win, createApiClient(), { enableAvatarGallery: true });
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

test('avatar button is added when the profile page renders later', async () => {
    const win = createWindow('<main></main>');
    startFeatures(win, createApiClient(), { enableAvatarGallery: true });

    win.document.querySelector('main').innerHTML = PROFILE;
    await flush();

    assert.equal(win.document.querySelectorAll('.ambientdark-avatar-button').length, 1);
});
