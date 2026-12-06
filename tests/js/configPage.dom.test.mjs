import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import initPage, { DEFAULT_ACCENT } from '../../src/Jellyfin.Plugin.AmbientDark/Configuration/configPage.js';
import { createWindow, createFetch, flush, SERVER } from './helpers.mjs';

const pageHtml = readFileSync(new URL('../../src/Jellyfin.Plugin.AmbientDark/Configuration/configPage.html', import.meta.url), 'utf8');
const AVATARS = [
    { id: 'a1', label: 'One', url: 'AmbientDark/avatars/a1' },
    { id: 'a2', label: 'Two', url: 'AmbientDark/avatars/a2' },
];
const STATUS = { injectionMode: 'ServeTime', scriptActive: true, version: '1.0.0.0', lastError: null };
const REPOSITORY = { listed: false, manifestUrl: 'http://localhost:8096/AmbientDark/repository/manifest.json' };

let saved;
let alerts;
let fetchCalls;

function setUp(routes, config = { BrandFirst: 'Ambient', EnableLogo: true }) {
    const win = createWindow(pageHtml.match(/<body>([\s\S]*)<\/body>/)[1]);
    const fake = createFetch({ 'GET AmbientDark/status': STATUS, 'GET AmbientDark/repository': REPOSITORY, 'GET AmbientDark/avatars': AVATARS, 'GET AmbientDark/avatars/a1': {}, 'GET AmbientDark/avatars/a2': {}, ...routes });
    fetchCalls = fake.calls;
    Object.assign(globalThis, {
        window: win,
        document: win.document,
        fetch: fake.fetch,
        ApiClient: {
            getUrl: (path) => SERVER + path,
            accessToken: () => 'tok',
            getPluginConfiguration: async () => ({ ...config }),
            updatePluginConfiguration: async (_id, value) => {
                saved = value;
                return {};
            },
        },
        Dashboard: {
            showLoadingMsg: () => {},
            hideLoadingMsg: () => {},
            alert: (message) => alerts.push(message),
            processPluginConfigurationUpdateResult: () => {},
        },
    });
    const view = win.document.querySelector('#ambientDarkConfigPage');
    initPage(view);
    return { win, view };
}

async function show(view, win) {
    view.dispatchEvent(new win.Event('viewshow'));
    await flush();
    await flush();
}

beforeEach(() => {
    saved = undefined;
    alerts = [];
    // The page logs failed image loads on purpose; keep the test output readable.
    globalThis.console.debug = () => {};
});

test('viewshow fills the form, the status box and the gallery', async () => {
    const { win, view } = setUp({});
    await show(view, win);

    assert.equal(view.querySelector('[data-config="BrandFirst"]').value, 'Ambient');
    assert.equal(view.querySelector('[data-config="EnableLogo"]').checked, true);
    assert.match(view.querySelector('#ambientDarkStatusFlashFix').textContent, /^Active/);
    assert.equal(view.querySelector('#ambientDarkThemeLink').href, `${SERVER}AmbientDark/theme.css`);
    assert.match(view.querySelector('#ambientDarkStatusRepository').textContent, /^Not listed.*localhost:8096/);
    assert.equal(view.querySelectorAll('.ambientdark-admin-avatar').length, 2);
});

test('links in the status box use the accent, not the browser default blue', () => {
    const rule = pageHtml.match(/\.ambientdark-status a[^{]*\{([^}]*)\}/);
    assert.ok(rule, 'the page styles links in the status box');
    assert.match(rule[0], /\.ambientdark-status a:visited/);
    assert.match(rule[1], /color:\s*var\(--jf-palette-primary-main\)/);
});

test('submit saves the form values into the configuration', async () => {
    const { win, view } = setUp({});
    await show(view, win);
    view.querySelector('[data-config="BrandFirst"]').value = 'Night';
    view.querySelector('[data-config="EnableLogo"]').checked = false;

    view.querySelector('#ambientDarkConfigForm').dispatchEvent(new win.Event('submit', { cancelable: true }));
    await flush();

    assert.equal(saved.BrandFirst, 'Night');
    assert.equal(saved.EnableLogo, false);
});

test('Reset to default puts the default accent back, and Save applies it', async () => {
    const { win, view } = setUp({}, { AccentColor: '#ff8800' });
    await show(view, win);
    const accent = view.querySelector('#ambientDarkAccent');
    assert.equal(accent.value, '#ff8800');

    view.querySelector('#ambientDarkAccentReset').click();
    await flush();

    // Colour fields report lower case; the server reads either.
    assert.equal(accent.value, DEFAULT_ACCENT.toLowerCase());
    assert.equal(saved, undefined, 'resetting alone saves nothing');

    view.querySelector('#ambientDarkConfigForm').dispatchEvent(new win.Event('submit', { cancelable: true }));
    await flush();

    assert.equal(saved.AccentColor, DEFAULT_ACCENT.toLowerCase());
});

test('submit keeps settings that are not on the page', async () => {
    const { win, view } = setUp({}, { BrandFirst: 'Ambient', RepositoryAdded: true });
    await show(view, win);

    view.querySelector('#ambientDarkConfigForm').dispatchEvent(new win.Event('submit', { cancelable: true }));
    await flush();

    assert.equal(saved.RepositoryAdded, true);
});

test('a failing server call is reported to the admin', async () => {
    const { win, view } = setUp({ 'GET AmbientDark/status': 500 });
    await show(view, win);

    assert.match(alerts[0], /Ambient Dark: error 500/);
});

test('uploading files posts each one and lists errors', async () => {
    const { win, view } = setUp({ 'POST AmbientDark/avatars': 400 });
    await show(view, win);
    const input = view.querySelector('#ambientDarkAvatarFiles');
    Object.defineProperty(input, 'files', { value: [new win.File(['x'], 'bad.gif')], configurable: true });

    input.dispatchEvent(new win.Event('change'));
    await flush();
    await flush();

    assert.ok(fetchCalls.some((call) => call.key === 'POST AmbientDark/avatars'));
    assert.match(view.querySelector('#ambientDarkAvatarMessage').textContent, /bad\.gif: error 400/);
});

test('dropping files on the drop zone uploads them', async () => {
    const { win, view } = setUp({ 'POST AmbientDark/avatars': {} });
    await show(view, win);
    const dropzone = view.querySelector('#ambientDarkDropzone');
    const drop = new win.Event('drop', { cancelable: true });
    drop.dataTransfer = { files: [new win.File(['x'], 'cat.png')] };

    dropzone.dispatchEvent(new win.Event('dragover', { cancelable: true }));
    assert.ok(dropzone.classList.contains('ambientdark-dragover'));
    dropzone.dispatchEvent(new win.Event('dragleave'));
    dropzone.dispatchEvent(drop);
    await flush();

    assert.ok(fetchCalls.some((call) => call.key === 'POST AmbientDark/avatars'));
});

test('dragging a tile saves the new order', async () => {
    const { win, view } = setUp({ 'POST AmbientDark/avatars/order': 204 });
    await show(view, win);
    const [first, second] = view.querySelectorAll('.ambientdark-admin-avatar');
    const dragStart = new win.Event('dragstart');
    dragStart.dataTransfer = {};

    first.dispatchEvent(dragStart);
    second.dispatchEvent(new win.Event('dragover', { cancelable: true }));
    second.dispatchEvent(new win.Event('drop', { cancelable: true }));
    first.dispatchEvent(new win.Event('dragend'));
    await flush();

    const order = fetchCalls.find((call) => call.key === 'POST AmbientDark/avatars/order');
    assert.deepEqual(JSON.parse(order.init.body), { ids: ['a2', 'a1'] });
    assert.equal(view.querySelector('.ambientdark-admin-avatar span').textContent, 'Two');
});

const GROUPED = [
    { id: 'a1', label: 'basic-One', group: 'Basic', caption: 'One', url: 'AmbientDark/avatars/a1' },
    { id: 'a2', label: 'cars-Two', group: 'Cars', caption: 'Two', url: 'AmbientDark/avatars/a2' },
    { id: 'a3', label: 'cars-Three', group: 'Cars', caption: 'Three', url: 'AmbientDark/avatars/a3' },
];
const GROUPED_ROUTES = { 'GET AmbientDark/avatars': GROUPED, 'GET AmbientDark/avatars/a3': {}, 'POST AmbientDark/avatars/order': 204 };

function dragOnto(win, from, to) {
    const dragStart = new win.Event('dragstart');
    dragStart.dataTransfer = {};
    from.dispatchEvent(dragStart);
    to.dispatchEvent(new win.Event('drop', { cancelable: true }));
}

test('the gallery shows groups with headings, captions and the full name as tooltip', async () => {
    const { win, view } = setUp(GROUPED_ROUTES);
    await show(view, win);

    const titles = [...view.querySelectorAll('.ambientdark-admin-avatar-group-title')].map((title) => title.textContent);
    assert.deepEqual(titles, ['Basic', 'Cars']);
    assert.deepEqual([...view.querySelectorAll('.ambientdark-admin-avatar span')].map((span) => span.textContent), ['One', 'Two', 'Three']);
    assert.equal(view.querySelector('.ambientdark-admin-avatar').title, 'basic-One');
    assert.equal(view.querySelectorAll('.ambientdark-admin-avatars').length, 2);
});

test('images move only within their group', async () => {
    const { win, view } = setUp(GROUPED_ROUTES);
    await show(view, win);
    const [one, two, three] = view.querySelectorAll('.ambientdark-admin-avatar');

    dragOnto(win, one, two);
    await flush();
    assert.equal(fetchCalls.some((call) => call.key === 'POST AmbientDark/avatars/order'), false);
    assert.match(view.querySelector('#ambientDarkAvatarMessage').textContent, /within their group/);

    dragOnto(win, three, two);
    await flush();
    const order = fetchCalls.find((call) => call.key === 'POST AmbientDark/avatars/order');
    assert.deepEqual(JSON.parse(order.init.body), { ids: ['a1', 'a3', 'a2'] });
});

test('dropping a tile on itself or a failed order save is handled', async () => {
    const { win, view } = setUp({ 'POST AmbientDark/avatars/order': 500 });
    await show(view, win);
    const [first, second] = view.querySelectorAll('.ambientdark-admin-avatar');
    const dragStart = new win.Event('dragstart');
    dragStart.dataTransfer = {};

    first.dispatchEvent(dragStart);
    first.dispatchEvent(new win.Event('drop', { cancelable: true }));
    assert.equal(fetchCalls.some((call) => call.key === 'POST AmbientDark/avatars/order'), false);

    first.dispatchEvent(dragStart);
    second.dispatchEvent(new win.Event('drop', { cancelable: true }));
    await flush();
    assert.match(view.querySelector('#ambientDarkAvatarMessage').textContent, /Order not saved/);
});

test('delete asks first and removes the image', async () => {
    const { win, view } = setUp({ 'DELETE AmbientDark/avatars/a1': 204 });
    await show(view, win);

    win.confirm = () => false;
    view.querySelector('.ambientdark-admin-avatar-delete').click();
    await flush();
    assert.equal(fetchCalls.some((call) => call.key.startsWith('DELETE')), false);

    win.confirm = () => true;
    view.querySelector('.ambientdark-admin-avatar-delete').click();
    await flush();
    assert.ok(fetchCalls.some((call) => call.key === 'DELETE AmbientDark/avatars/a1'));
});

test('a failed delete shows a message', async () => {
    const { win, view } = setUp({ 'DELETE AmbientDark/avatars/a1': 500, 'GET AmbientDark/avatars/a1': 500 });
    await show(view, win);
    win.confirm = () => true;

    view.querySelector('.ambientdark-admin-avatar-delete').click();
    await flush();

    assert.match(view.querySelector('#ambientDarkAvatarMessage').textContent, /Not deleted/);
});

test('an empty gallery says so', async () => {
    const { win, view } = setUp({ 'GET AmbientDark/avatars': [] });
    await show(view, win);

    assert.equal(view.querySelector('#ambientDarkAvatarMessage').textContent, 'No images yet.');
});

// Jellyfin lays a checkbox and its description side by side unless the container has this class.
test('every checkbox with a description shows it below the checkbox', () => {
    const win = createWindow(pageHtml.match(/<body>([\s\S]*)<\/body>/)[1]);
    const described = [...win.document.querySelectorAll('.checkboxContainer')]
        .filter((container) => container.querySelector('.checkboxFieldDescription'));

    assert.ok(described.length > 0);
    for (const container of described) {
        const setting = container.querySelector('input').dataset.config;
        assert.ok(container.classList.contains('checkboxContainer-withDescription'), `${setting}: description is not below`);
    }
});
