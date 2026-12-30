import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import initPage, { DEFAULT_ACCENT, ACCENT_PRESETS, NO_GLOW_CSS, SWATCH_INK_DARK, SWATCH_INK_LIGHT, swatchInk } from '../../src/Jellyfin.Plugin.AmbientDark/Configuration/configPage.js';
import { createWindow, createFetch, flush, JsonAnswer, SERVER, STRINGS } from './helpers.mjs';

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
    const fake = createFetch({ 'GET AmbientDark/strings': STRINGS, 'GET AmbientDark/status': STATUS, 'GET AmbientDark/repository': REPOSITORY, 'GET AmbientDark/avatars': AVATARS, 'GET AmbientDark/avatars/a1': {}, 'GET AmbientDark/avatars/a2': {}, ...routes });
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

const swatches = (view) => [...view.querySelectorAll('.ambientdark-swatch')];
const chosenSwatches = (view) => swatches(view).filter((swatch) => swatch.classList.contains('ambientdark-swatch-chosen'));
const presetSwatch = (view, colour) => view.querySelector(`.ambientdark-swatch[data-accent="${colour}"]`);
const customSwatch = (view) => view.querySelector('.ambientdark-swatch-custom');

test('the accent row shows a named swatch for each preset, then Custom', async () => {
    const { win, view } = setUp({});
    await show(view, win);

    assert.deepEqual(swatches(view).map((swatch) => swatch.textContent.trim()),
        [...ACCENT_PRESETS.map((preset) => STRINGS.en[preset.key]), STRINGS.en['settings.accent.custom']]);
    const violet = presetSwatch(view, DEFAULT_ACCENT);
    assert.equal(violet.type, 'button', 'a swatch never submits the form');
    assert.equal(violet.style.getPropertyValue('--ambientdark-swatch'), DEFAULT_ACCENT);
    assert.equal(violet.style.getPropertyValue('--ambientdark-swatch-ink'), swatchInk(DEFAULT_ACCENT));
    assert.ok(customSwatch(view).contains(view.querySelector('#ambientDarkAccent')), 'Custom opens the colour field');
});

test('a saved preset marks its swatch, in any case', async () => {
    const { win, view } = setUp({}, { AccentColor: '#ffb547' });
    await show(view, win);

    assert.deepEqual(chosenSwatches(view), [presetSwatch(view, '#FFB547')]);
    assert.equal(presetSwatch(view, '#FFB547').getAttribute('aria-pressed'), 'true');
    assert.equal(presetSwatch(view, DEFAULT_ACCENT).getAttribute('aria-pressed'), 'false');
    assert.equal(customSwatch(view).style.getPropertyValue('--ambientdark-swatch'), '', 'Custom shows its colour wheel');
});

test('a saved colour of the admin\'s own marks Custom, which shows it', async () => {
    const { win, view } = setUp({}, { AccentColor: '#1a237e' });
    await show(view, win);

    assert.deepEqual(chosenSwatches(view), [customSwatch(view)]);
    assert.equal(customSwatch(view).style.getPropertyValue('--ambientdark-swatch'), '#1a237e');
    assert.equal(customSwatch(view).style.getPropertyValue('--ambientdark-swatch-ink'), SWATCH_INK_LIGHT);
});

const sampleColour = (view) => {
    const sample = view.querySelector('#ambientDarkAccentSample');
    return [sample.style.getPropertyValue('--ambientdark-sample'), sample.style.getPropertyValue('--ambientdark-sample-ink')];
};

test('the sample under the swatches shows the chosen colour, from loading to every new choice', async () => {
    const { win, view } = setUp({}, { AccentColor: '#1a237e' });
    await show(view, win);
    assert.deepEqual(sampleColour(view), ['#1a237e', SWATCH_INK_LIGHT]);
    assert.equal(view.querySelector('#ambientDarkAccentSample').getAttribute('aria-hidden'), 'true', 'a picture, not content');

    presetSwatch(view, '#FFB547').click();
    assert.deepEqual(sampleColour(view), ['#ffb547', SWATCH_INK_DARK]);

    const accent = view.querySelector('#ambientDarkAccent');
    accent.value = '#2e7d32';
    accent.dispatchEvent(new win.Event('input'));
    assert.deepEqual(sampleColour(view), ['#2e7d32', SWATCH_INK_LIGHT]);
});

test('the sample names its parts in the page\'s language', async () => {
    const { win, view } = setUp({});
    win.document.documentElement.lang = 'de';
    await show(view, win);
    const titles = [...view.querySelectorAll('#ambientDarkAccentSample .ambientdark-sample-title')].map((title) => title.textContent);

    assert.deepEqual(titles, ['settings.accent.sample.buttons', 'settings.accent.sample.card', 'settings.accent.sample.music'].map((key) => STRINGS.de[key]));
    assert.equal(view.querySelector('.ambientdark-sample-play').textContent, STRINGS.de['settings.accent.sample.play']);
});

test('clicking a preset chooses it and Save stores its colour', async () => {
    const { win, view } = setUp({}, { AccentColor: '#1a237e' });
    await show(view, win);

    presetSwatch(view, '#3DD9A0').click();
    await flush();

    // Colour fields report lower case; the server reads either.
    assert.equal(view.querySelector('#ambientDarkAccent').value, '#3dd9a0');
    assert.deepEqual(chosenSwatches(view), [presetSwatch(view, '#3DD9A0')]);
    assert.equal(customSwatch(view).style.getPropertyValue('--ambientdark-swatch'), '', 'Custom shows its wheel again');
    assert.equal(saved, undefined, 'choosing alone saves nothing');

    view.querySelector('#ambientDarkConfigForm').dispatchEvent(new win.Event('submit', { cancelable: true }));
    await flush();

    assert.equal(saved.AccentColor, '#3dd9a0');
});

test('picking a colour in the colour field marks Custom, and a preset colour marks its swatch', async () => {
    const { win, view } = setUp({});
    await show(view, win);
    const accent = view.querySelector('#ambientDarkAccent');

    accent.value = '#2e7d32';
    accent.dispatchEvent(new win.Event('input'));
    assert.deepEqual(chosenSwatches(view), [customSwatch(view)]);
    assert.equal(customSwatch(view).style.getPropertyValue('--ambientdark-swatch'), '#2e7d32');

    accent.value = '#00a4dc';
    accent.dispatchEvent(new win.Event('input'));
    assert.deepEqual(chosenSwatches(view), [presetSwatch(view, '#00A4DC')]);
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

async function uploadFile(win, view, name) {
    const input = view.querySelector('#ambientDarkAvatarFiles');
    Object.defineProperty(input, 'files', { value: [new win.File(['x'], name)], configurable: true });
    input.dispatchEvent(new win.Event('change'));
    await flush();
    await flush();
    return view.querySelector('#ambientDarkAvatarMessage').textContent;
}

test('a refused upload names its reason in the page\'s language, by the code the server sends', async () => {
    const tooLarge = new JsonAnswer(400, { code: 'tooLarge', message: 'The image is larger than 2 MB.' });
    const german = { ...STRINGS, de: { 'errors.tooLarge': 'Das Bild ist zu groß.' } };
    const { win, view } = setUp({ 'GET AmbientDark/strings': german, 'POST AmbientDark/avatars': tooLarge });
    win.document.documentElement.lang = 'de';
    await show(view, win);

    assert.match(await uploadFile(win, view, 'big.png'), /big\.png: Das Bild ist zu groß\./);
});

test('a refused upload with a code the page doesn\'t know shows the server\'s message', async () => {
    const refusal = new JsonAnswer(400, { code: 'somethingNew', message: 'Said by the server.' });
    const { win, view } = setUp({ 'POST AmbientDark/avatars': refusal });
    await show(view, win);

    assert.match(await uploadFile(win, view, 'odd.png'), /odd\.png: Said by the server\./);
});

test('a JSON answer without a message keeps the answer itself as the error', async () => {
    const { win, view } = setUp({ 'POST AmbientDark/avatars': new JsonAnswer(400, { title: 'Bad Request' }) });
    await show(view, win);

    assert.match(await uploadFile(win, view, 'odd.png'), /odd\.png: \{"title":"Bad Request"\}/);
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

const designButton = (view, design) => view.querySelector(`.ambientdark-segment[data-design="${design}"]`);
const preview = (design, accent) => `GET AmbientDark/tile-preview.css?design=${design}&accent=${encodeURIComponent(accent)}`;
// The colour field without a value reads black.
const NO_ACCENT = '#000000';

test('viewshow shows the saved tile design and accent in the preview', async () => {
    const { win, view } = setUp({ [preview('Cinema', '#ff8800')]: '.cinema{}' }, { LibraryTileDesign: 'Cinema', AccentColor: '#ff8800' });
    await show(view, win);

    assert.equal(view.querySelector('#ambientDarkTileDesign').value, 'Cinema');
    const page = view.querySelector('#ambientDarkTilePreview').srcdoc;
    assert.ok(page.includes('<style>.cinema{}</style>'));
    assert.ok(page.includes(`<base href="${SERVER}AmbientDark/">`), 'fonts resolve as they do from theme.css');
});

test('choosing another design or colour updates the preview before saving', async () => {
    const { win, view } = setUp({ [preview('Cinema', NO_ACCENT)]: '.cinema{}', [preview('Glow', '#3366ff')]: '.glow{}' });
    await show(view, win);
    const accent = view.querySelector('#ambientDarkAccent');
    const frame = view.querySelector('#ambientDarkTilePreview');

    designButton(view, 'Cinema').click();
    await flush();
    assert.ok(frame.srcdoc.includes('.cinema{}'));

    designButton(view, 'Glow').click();
    accent.value = '#3366ff';
    accent.dispatchEvent(new win.Event('input'));
    await flush();
    assert.ok(frame.srcdoc.includes('.glow{}'));
    assert.equal(saved, undefined, 'the preview saves nothing');
});

test('Branding: the logo, colour and design rows, then one preview of the tiles and the sample', async () => {
    const { win, view } = setUp({});
    await show(view, win);
    const branding = view.querySelector('.ambientdark-branding');
    const rows = [...branding.querySelectorAll('.ambientdark-rows > .ambientdark-row')];
    const preview = branding.querySelector('.ambientdark-preview');

    assert.equal(rows.length, 3);
    assert.ok(rows[0].querySelector('[data-config="EnableLogo"]') && rows[0].querySelector('#ambientDarkBrandSecond'));
    assert.ok(rows[1].contains(view.querySelector('#ambientDarkAccent')));
    assert.ok(rows[2].contains(view.querySelector('#ambientDarkTileDesign')));
    assert.ok(preview.contains(view.querySelector('#ambientDarkTilePreview')));
    assert.ok(preview.contains(view.querySelector('#ambientDarkAccentSample')));
    assert.equal(view.querySelector('#ambientDarkBrandFirst').title, STRINGS.en['settings.brandFirst'], 'the name fields are named');
});

test('the design buttons mark the saved design, save the one clicked, and read an unknown one as the default', async () => {
    const { win, view } = setUp({}, { LibraryTileDesign: 'Cinema' });
    await show(view, win);
    const pressed = () => [...view.querySelectorAll('.ambientdark-segment[aria-pressed="true"]')].map((button) => button.dataset.design);

    assert.deepEqual(pressed(), ['Cinema']);
    designButton(view, 'LightStreak').click();
    assert.deepEqual(pressed(), ['LightStreak']);
    view.querySelector('#ambientDarkConfigForm').dispatchEvent(new win.Event('submit'));
    await flush();
    assert.equal(saved.LibraryTileDesign, 'LightStreak');

    const unknown = setUp({}, { LibraryTileDesign: 'Neon' });
    await show(unknown.view, unknown.win);
    assert.equal(unknown.view.querySelector('#ambientDarkTileDesign').value, 'Glow');
    assert.deepEqual([...unknown.view.querySelectorAll('.ambientdark-segment[aria-pressed="true"]')].map((button) => button.dataset.design), ['Glow']);
});

test('clicking a preset shows its colour in the preview', async () => {
    const { win, view } = setUp({}, { AccentColor: '#ff8800' });
    await show(view, win);

    presetSwatch(view, DEFAULT_ACCENT).click();
    await flush();

    assert.ok(fetchCalls.some((call) => call.key === preview('Glow', DEFAULT_ACCENT.toLowerCase())));
});

test('a slow preview answer does not replace a newer one', async () => {
    const { win, view } = setUp({ [preview('Cinema', NO_ACCENT)]: '.cinema{}', [preview('Glow', NO_ACCENT)]: '.glow{}' });
    await show(view, win);
    let release;
    const held = new Promise((resolve) => {
        release = resolve;
    });
    const answer = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
        if (String(url).includes('design=Glow')) {
            await held;
        }
        return answer(url, init);
    };
    designButton(view, 'Glow').click();
    designButton(view, 'Cinema').click();
    await flush();
    release();
    await flush();

    assert.ok(view.querySelector('#ambientDarkTilePreview').srcdoc.includes('.cinema{}'));
});

test('a preview the server cannot build shows a message, not an alert', async () => {
    const { win, view } = setUp({ [preview('Glow', NO_ACCENT)]: 500 });
    await show(view, win);

    assert.equal(view.querySelector('#ambientDarkTilePreviewMessage').textContent, 'Preview not available: error 500');
    assert.deepEqual(alerts, []);
});

const glowCssFile = readFileSync(new URL('../../src/Jellyfin.Plugin.AmbientDark/Resources/css/13-ambient-glow.css', import.meta.url), 'utf8');
const glowPreview = (accent) => `GET AmbientDark/glow-preview.css?accent=${encodeURIComponent(accent)}`;
const glowSwitch = (view) => view.querySelector('[data-config="EnableAmbientGlow"]');
const glowStyleText = (win) => win.document.getElementById('ambientDarkGlowPreview')?.textContent;
const leave = (view, win) => view.dispatchEvent(new win.Event('viewbeforehide'));

/** The page as theme.css styles it: the glow preview only works there. */
function loadTheme(win) {
    const style = win.document.createElement('style');
    style.textContent = ':root { --t-bg: #0f1012; }';
    win.document.head.append(style);
}

test('the glow switch shows on the page behind before saving, and leaving without saving brings the saved glow back', async () => {
    const { win, view } = setUp({ [glowPreview('#ff8800')]: '.glow-orange{}' }, { EnableAmbientGlow: false, AccentColor: '#ff8800' });
    loadTheme(win);
    await show(view, win);
    assert.equal(glowStyleText(win), undefined, 'showing the page changes nothing behind it');

    glowSwitch(view).click();
    await flush();
    assert.equal(glowStyleText(win), '.glow-orange{}');
    glowSwitch(view).click();
    await flush();
    assert.equal(glowStyleText(win), NO_GLOW_CSS);

    glowSwitch(view).click();
    await flush();
    leave(view, win);
    await flush();
    assert.equal(glowStyleText(win), NO_GLOW_CSS, 'the saved setting: off');
    assert.equal(saved, undefined, 'the preview saves nothing');
});

test('a new colour tints the glow behind the page, and a saved one stays when leaving', async () => {
    const violet = DEFAULT_ACCENT.toLowerCase();
    const { win, view } = setUp({ [glowPreview(violet)]: '.glow-violet{}', [glowPreview('#3366ff')]: '.glow-blue{}' }, { EnableAmbientGlow: true, AccentColor: '#ff8800' });
    loadTheme(win);
    await show(view, win);

    presetSwatch(view, DEFAULT_ACCENT).click();
    await flush();
    assert.equal(glowStyleText(win), '.glow-violet{}');
    view.querySelector('#ambientDarkConfigForm').dispatchEvent(new win.Event('submit'));
    await flush();

    const accent = view.querySelector('#ambientDarkAccent');
    accent.value = '#3366ff';
    accent.dispatchEvent(new win.Event('input'));
    await flush();
    assert.equal(glowStyleText(win), '.glow-blue{}');
    leave(view, win);
    await flush();
    assert.equal(glowStyleText(win), '.glow-violet{}', 'the saved colour, not the one loaded with the page');
    assert.equal(win.document.querySelectorAll('#ambientDarkGlowPreview').length, 1);
});

test('leaving with nothing changed asks the server for nothing', async () => {
    const { win, view } = setUp({}, { EnableAmbientGlow: true, AccentColor: '#ff8800' });
    loadTheme(win);
    await show(view, win);
    const callsBefore = fetchCalls.length;

    leave(view, win);
    await flush();

    assert.equal(fetchCalls.length, callsBefore);
    assert.equal(glowStyleText(win), undefined);
});

test('without the theme on the page, the glow switch changes nothing behind it', async () => {
    const { win, view } = setUp({}, { EnableAmbientGlow: false });
    await show(view, win);
    const callsBefore = fetchCalls.length;

    glowSwitch(view).click();
    await flush();

    assert.equal(fetchCalls.length, callsBefore);
    assert.equal(glowStyleText(win), undefined);
});

test('a glow the server cannot build is reported to the admin', async () => {
    const { win, view } = setUp({ [glowPreview('#ff8800')]: 500 }, { EnableAmbientGlow: false, AccentColor: '#ff8800' });
    loadTheme(win);
    await show(view, win);

    glowSwitch(view).click();
    await flush();

    assert.deepEqual(alerts, ['Ambient Dark: error 500']);
    assert.equal(glowStyleText(win), undefined);
});

test('the page without the glow takes away what the glow section paints', () => {
    const selector = NO_GLOW_CSS.match(/^html (\S+)/)[1];
    assert.ok(glowCssFile.includes(`${selector} {`), 'the glow section paints the same element');
    assert.match(NO_GLOW_CSS, /background-image: none !important/);
});

test('the preview frame takes the height of its page, also when its width changes', () => {
    const resizeCallbacks = [];
    globalThis.ResizeObserver = class FakeResizeObserver {
        constructor(callback) {
            resizeCallbacks.push(callback);
        }

        observe() {}
    };
    try {
        const { win, view } = setUp({});
        const frame = view.querySelector('#ambientDarkTilePreview');
        let height = 0;
        frame.contentDocument.body.getBoundingClientRect = () => ({ height });

        frame.dispatchEvent(new win.Event('load'));
        assert.equal(frame.style.height, '', 'an empty page keeps the default height');

        height = 287.2;
        frame.dispatchEvent(new win.Event('load'));
        assert.equal(frame.style.height, '288px');

        height = 150;
        resizeCallbacks[0]();
        assert.equal(frame.style.height, '150px');
    } finally {
        delete globalThis.ResizeObserver;
    }
});

// Every setting is a row with its name and hint; a row with a switch is the switch's label, so a click anywhere on
// it toggles the setting.
test('every setting is a row with a name and a hint, and a switch row toggles on a click anywhere', async () => {
    const { win, view } = setUp({});
    await show(view, win);
    const rows = [...view.querySelectorAll('.ambientdark-row')];

    assert.ok(rows.length >= 17, `${rows.length} rows`);
    for (const row of rows) {
        assert.ok(row.querySelector('.ambientdark-row-name').textContent.trim() !== '', row.innerHTML);
        assert.ok(row.querySelector('.ambientdark-row-hint').textContent.trim() !== '', row.querySelector('.ambientdark-row-name').textContent);
    }
    const settings = [...view.querySelectorAll('input[data-config]')].filter((input) => input.type === 'checkbox');
    assert.ok(settings.every((input) => input.classList.contains('ambientdark-switch')));
    const glow = view.querySelector('[data-config="EnableAmbientGlow"]');
    const before = glow.checked;
    glow.closest('.ambientdark-row').querySelector('.ambientdark-row-hint').click();
    assert.equal(glow.checked, !before);
});

const TEXT_ATTRIBUTES = ['data-ambientdark-text', 'data-ambientdark-html', 'data-ambientdark-title'];

/** Every element of the page that names a text, with the attribute that names it and the key. */
function namedTexts(view) {
    return TEXT_ATTRIBUTES.flatMap((attribute) => [...view.querySelectorAll(`[${attribute}]`)]
        .map((element) => ({ element, attribute, key: element.getAttribute(attribute) })));
}

/** What the page shows of a named text: the element's title or its text. */
function shownText({ element, attribute }) {
    return attribute === 'data-ambientdark-title' ? element.title : element.textContent;
}

const withoutMarkup = (text) => text.replace(/<\/?code>/g, '');

test('viewshow writes every text the page names, in English for a page Jellyfin shows in English', async () => {
    const { win, view } = setUp({});
    win.document.documentElement.lang = 'en-us';
    await show(view, win);

    const texts = namedTexts(view);
    assert.ok(texts.length > 40, `${texts.length} texts`);
    for (const named of texts) {
        assert.equal(shownText(named), withoutMarkup(STRINGS.en[named.key]), named.key);
    }
});

/** Texts with a small German table, so these tests don't depend on the wording of de.json. */
const WITH_GERMAN = {
    ...STRINGS,
    de: {
        'settings.save': 'Speichern',
        'settings.tileDesign': 'Kacheldesign',
        'settings.mode.serveTime': 'Aktiv.',
        'settings.avatars.delete': 'Löschen',
        'settings.avatars.confirmDelete': '„{0}“ löschen?',
        'avatar.otherGroup': 'Andere',
        'settings.tileDesign.movies': 'Filme',
    },
};
const MIXED_GALLERY = {
    'GET AmbientDark/avatars': [{ id: 'a1', label: 'basic-One', group: 'Basic', caption: 'One', url: 'AmbientDark/avatars/a1' },
        { id: 'a2', label: 'Two', group: null, caption: 'Two', url: 'AmbientDark/avatars/a2' }],
};

test('the page speaks the language Jellyfin shows it in, English where that lacks a text', async () => {
    const { win, view } = setUp({ 'GET AmbientDark/strings': WITH_GERMAN, ...MIXED_GALLERY });
    win.document.documentElement.lang = 'de';
    await show(view, win);

    assert.equal(view.querySelector('[data-ambientdark-text="settings.save"]').textContent, 'Speichern');
    assert.equal(view.querySelector('#ambientDarkTileDesignLabel').textContent, 'Kacheldesign');
    assert.equal(view.querySelector('#ambientDarkStatusFlashFix').textContent, 'Aktiv.');
    assert.equal(view.querySelector('[data-ambientdark-text="settings.status"]').textContent, STRINGS.en['settings.status']);
    assert.deepEqual([...view.querySelectorAll('.ambientdark-admin-avatar-group-title')].map((title) => title.textContent), ['Basic', 'Andere']);
    assert.equal(view.querySelector('.ambientdark-admin-avatar-delete').textContent, 'Löschen');
    const preview = view.querySelector('#ambientDarkTilePreview').srcdoc;
    assert.ok(preview.includes('<html lang="de">'));
    assert.ok(preview.includes('aria-label="Filme"'));

    let asked = '';
    win.confirm = (question) => {
        asked = question;
        return false;
    };
    view.querySelector('.ambientdark-admin-avatar-delete').click();
    assert.equal(asked, '„basic-One“ löschen?');
});

test('the texts load once per page and are written on every visit, in the language of that visit', async () => {
    const { win, view } = setUp({ 'GET AmbientDark/strings': WITH_GERMAN });
    await show(view, win);
    const save = view.querySelector('[data-ambientdark-text="settings.save"]');
    assert.equal(save.textContent, STRINGS.en['settings.save']);

    win.document.documentElement.lang = 'de';
    await show(view, win);

    assert.equal(save.textContent, 'Speichern');
    assert.equal(fetchCalls.filter((call) => call.key === 'GET AmbientDark/strings').length, 1);
});

test('texts the server cannot send are reported to the admin', async () => {
    const { win, view } = setUp({ 'GET AmbientDark/strings': 500 });
    await show(view, win);

    assert.match(alerts[0], /^Ambient Dark: error 500/);
});
