import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    describeMode,
    describeRepository,
    describeError,
    readInputValue,
    writeInputValue,
    moveItem,
    groupAvatars,
    isSameGroup,
    tilePreviewUrl,
    tilePreviewDocument,
    translate,
    applyTexts,
} from '../../src/Jellyfin.Plugin.AmbientDark/Configuration/configPage.js';
import { JSDOM } from 'jsdom';
import { STRINGS } from './helpers.mjs';

const THEME_FOLDER = 'https://jellyfin.example/AmbientDark/';
const parse = (html) => new JSDOM(html).window.document;
/** The page's texts in English, as the page gets them from /AmbientDark/strings. */
const english = (key, args) => translate(STRINGS, 'en', key, args);

test('tilePreviewUrl asks for the design and the accent, # encoded', () => {
    assert.equal(tilePreviewUrl('Cinema', '#8080ff'), 'AmbientDark/tile-preview.css?design=Cinema&accent=%238080ff');
});

test('tilePreviewDocument lays out a movie and a show library as big tiles and as small buttons', () => {
    const page = parse(tilePreviewDocument('.cardScalable { color: red; }', THEME_FOLDER, english, 'en'));

    assert.equal(page.querySelector('base').getAttribute('href'), THEME_FOLDER);
    assert.equal(page.querySelector('style').textContent, '.cardScalable { color: red; }');
    const cards = [...page.querySelectorAll('.card[data-type="CollectionFolder"]')];
    assert.deepEqual(cards.map((card) => card.dataset.collectiontype), ['movies', 'tvshows']);
    assert.deepEqual(cards.map((card) => card.querySelector('.cardImageContainer').getAttribute('aria-label')), ['Movies', 'Shows']);
    assert.ok(cards.every((card) => card.querySelector('.cardScalable > .cardPadder')), 'cards get Jellyfin\'s 16:9 shape');
    const buttons = [...page.querySelectorAll('.homeLibraryButtonContainer .homeLibraryButton')];
    assert.deepEqual(buttons.map((button) => button.querySelector('.homeLibraryText').textContent), ['Movies', 'Shows']);
    assert.ok(buttons.every((button) => button.querySelector('.homeLibraryIcon svg path').getAttribute('d')));
});

test('tilePreviewDocument keeps the styles and the base address from ending their elements', () => {
    const folder = 'https://x.example/"><b>&/';
    const page = parse(tilePreviewDocument('a::after { content: "</style><script>"; }', folder, english, 'en'));

    assert.equal(page.querySelector('base').getAttribute('href'), folder);
    // "\/" is "/" to CSS, so the rule means the same.
    assert.equal(page.querySelector('style').textContent, 'a::after { content: "<\\/style><script>"; }');
    assert.equal(page.querySelector('script, b'), null);
});

test('writeInputValue selects the first option for a value the list does not offer', () => {
    const select = {
        type: 'select-one',
        options: ['Glow', 'Cinema'],
        selectedIndex: 0,
        get value() {
            return this.options[this.selectedIndex] ?? '';
        },
        set value(value) {
            this.selectedIndex = this.options.indexOf(value);
        },
    };

    writeInputValue(select, 'Cinema');
    assert.equal(select.value, 'Cinema');
    writeInputValue(select, 'Neon');
    assert.equal(select.value, 'Glow');
    writeInputValue(select, undefined);
    assert.equal(select.value, 'Glow');
});

test('groupAvatars titles the groups and puts ungrouped images under the title for the others', () => {
    const avatars = [{ id: '1', group: 'Basic' }, { id: '2', group: 'Cars' }, { id: '3', group: 'Cars' }, { id: '4' }];

    const groups = groupAvatars(avatars, 'Other').map((group) => [group.title, group.avatars.map((avatar) => avatar.id)]);

    assert.deepEqual(groups, [['Basic', ['1']], ['Cars', ['2', '3']], ['Other', ['4']]]);
    assert.deepEqual(groupAvatars([{ id: '1' }], 'Other'), [{ title: null, avatars: [{ id: '1' }] }]);
    assert.deepEqual(groupAvatars([], 'Other'), []);
});

test('isSameGroup compares groups and treats a missing group like null', () => {
    assert.equal(isSameGroup({ group: 'Cars' }, { group: 'Cars' }), true);
    assert.equal(isSameGroup({ group: 'Cars' }, { group: 'Basic' }), false);
    assert.equal(isSameGroup({}, { group: null }), true);
    assert.equal(isSameGroup({ group: 'Cars' }, {}), false);
    assert.equal(isSameGroup(undefined, { group: 'Cars' }), false);
});

test('describeMode explains every injection mode', () => {
    assert.match(describeMode('ServeTime', english), /^Active/);
    assert.match(describeMode('IndexFile', english), /^Active/);
    assert.match(describeMode('Branding', english), /^Not active/);
    assert.match(describeMode('None', english), /restart/);
    assert.equal(describeMode('Unexpected', english), describeMode('None', english));
    assert.equal(describeMode('constructor', english), describeMode('None', english), 'no property of Object');
});

test('describeRepository explains each state of the own repository', () => {
    const url = 'http://localhost:8096/AmbientDark/repository/manifest.json';
    const browserUrl = 'http://192.0.2.10:8096/AmbientDark/repository/manifest.json';
    const describe = (repository) => describeRepository({ manifestUrl: url, ...repository }, browserUrl, english);

    assert.match(describe({ listed: true }), /^Listed .* can load it/);
    assert.doesNotMatch(describe({ listed: true }), /localhost/);

    assert.match(describe({ listed: false }), /^Not listed\. .*add http:\/\/localhost:8096\//);

    const unreachable = describe({ listed: true, manifestError: 'Connection refused' });
    assert.match(unreachable, /^Listed, but Jellyfin can't load http:\/\/localhost:8096\/.*: Connection refused\./);
    assert.ok(unreachable.includes(`Add ${browserUrl}`));

    const notWritable = describe({ listed: false, metaJsonError: 'Access denied', pluginFolder: '/config/plugins/AmbientDark_1.0.0.0' });
    assert.match(notWritable, /^Not listed: .*meta\.json in the plugin folder \/config\/plugins\/AmbientDark_1\.0\.0\.0 \(Access denied\)/);
    assert.match(notWritable, /write access to the folder/);
    assert.doesNotMatch(notWritable, /chown|TrueNAS/);
});

test('describeRepository describes the public repository instead of the own entry', () => {
    const publicUrl = 'https://raw.githubusercontent.com/someone/jellyfin-plugin-ambient-dark/main/manifest.json';
    const describe = (repository) => describeRepository(
        { listed: false, manifestUrl: 'http://localhost:8096/AmbientDark/repository/manifest.json', publicRepositoryUrl: publicUrl, ...repository },
        'http://192.0.2.10:8096/AmbientDark/repository/manifest.json', english);

    const working = describe({ listed: true });
    assert.equal(working.startsWith(`Listed by ${publicUrl} and Jellyfin can use it`), true);
    assert.doesNotMatch(working, /localhost|192\.168/);

    const broken = describe({ manifestError: 'the manifest lists Ambient Dark without a version' });
    assert.match(broken, /^Listed by .*, but Jellyfin can't use it for Ambient Dark: the manifest lists Ambient Dark without a version\./);
    assert.ok(broken.includes(`remove ${publicUrl} under`));

    const notWritable = describe({ metaJsonError: 'Access denied', pluginFolder: '/plugins/AmbientDark' });
    assert.match(notWritable, /^Listed by .*, but Jellyfin can't write meta\.json .*\/plugins\/AmbientDark \(Access denied\).*so its plugin catalogue fails\./);
});

test('applyTexts writes each element\'s text, markup, title or select label from its key', () => {
    const page = parse('<div id="view"><p data-ambientdark-text="a"></p><div data-ambientdark-html="b"></div>'
        + '<iframe data-ambientdark-title="c"></iframe><div><label class="selectLabel" for="list"></label>'
        + '<select id="list" data-ambientdark-select-label="d"></select></div><p>untouched</p></div>');
    const texts = { a: 'Plain <b>', b: 'With <code>code</code>', c: 'Title', d: 'Label' };

    applyTexts(page.querySelector('#view'), (key) => texts[key]);

    assert.equal(page.querySelector('p').textContent, 'Plain <b>');
    assert.equal(page.querySelector('p b'), null, 'a text is no markup');
    assert.equal(page.querySelector('div code').textContent, 'code');
    assert.equal(page.querySelector('iframe').title, 'Title');
    assert.equal(page.querySelector('select').getAttribute('label'), 'Label', 'for an emby-select not upgraded yet');
    assert.equal(page.querySelector('label.selectLabel').textContent, 'Label', 'for one emby-select upgraded already');
    assert.equal(page.querySelectorAll('p')[1].textContent, 'untouched');
});

test('tilePreviewDocument names the libraries in the page\'s language, escaped', () => {
    const names = { 'settings.tileDesign.movies': 'Filme & "Kino"', 'settings.tileDesign.shows': 'Serien' };
    const page = parse(tilePreviewDocument('', THEME_FOLDER, (key) => names[key], 'de'));

    assert.equal(page.documentElement.lang, 'de');
    const labels = [...page.querySelectorAll('.cardImageContainer')].map((tile) => tile.getAttribute('aria-label'));
    assert.deepEqual(labels, ['Filme & "Kino"', 'Serien']);
    assert.equal(page.querySelector('.homeLibraryText').textContent, 'Filme & "Kino"');
});

test('describeRepository words each state with the page\'s texts and fills in the addresses', () => {
    const german = (key, args) => translate({ ...STRINGS, de: { 'repository.notListed': 'Nicht eingetragen: {0} unter {1}.', 'repository.page': 'Repositorien' } }, 'de', key, args);

    const text = describeRepository({ listed: false, manifestUrl: 'http://x/manifest.json' }, 'http://y/manifest.json', german);

    assert.equal(text, 'Nicht eingetragen: http://x/manifest.json unter Repositorien.');
});

test('describeError words a reason the server names with a code in the page\'s language', () => {
    const german = (key) => ({ 'errors.tooLarge': 'Zu groß.', 'settings.requestFailed': 'Anfrage fehlgeschlagen.' })[key];

    assert.equal(describeError({ code: 'tooLarge', message: 'The image is larger than 2 MB.' }, german), 'Zu groß.');
    assert.equal(describeError({ code: 'somethingNew', message: 'Said by the server.' }, german), 'Said by the server.', 'an unknown code');
    assert.equal(describeError({ code: 'constructor', message: 'Said by the server.' }, german), 'Said by the server.', 'no property of Object');
    assert.equal(describeError(new Error('error 500'), german), 'error 500');
    assert.equal(describeError(undefined, german), 'Anfrage fehlgeschlagen.');
});

test('describeRepository words a manifest problem the server names with a code, with its details', () => {
    const describe = (repository) => describeRepository(
        { listed: true, manifestUrl: 'http://localhost:8096/AmbientDark/repository/manifest.json', ...repository },
        'http://192.0.2.10:8096/AmbientDark/repository/manifest.json', english);

    const slow = describe({ manifestError: 'said in English by the server', manifestErrorCode: 'noAnswer', manifestErrorArgs: ['7.5'] });
    assert.match(slow, /: no answer within 7\.5 seconds\./);
    assert.doesNotMatch(slow, /said in English/);

    const withoutArgs = describe({ manifestError: 'x', manifestErrorCode: 'notInManifest' });
    assert.ok(withoutArgs.includes(STRINGS.en['repository.problem.notInManifest']));

    const unknown = describe({ manifestError: 'Connection refused', manifestErrorCode: 'somethingNew' });
    assert.match(unknown, /: Connection refused\./, 'an unknown code keeps the server\'s words');

    const publicBroken = describe({ listed: false, publicRepositoryUrl: 'https://example.org/manifest.json', manifestError: 'x', manifestErrorCode: 'noVersion' });
    assert.ok(publicBroken.includes(STRINGS.en['repository.problem.noVersion']));
});

test('readInputValue converts by input type', () => {
    assert.equal(readInputValue({ type: 'checkbox', checked: true }), true);
    assert.equal(readInputValue({ type: 'text', value: 'Ambient' }), 'Ambient');
    assert.equal(readInputValue({ type: 'color', value: '#a56aff' }), '#a56aff');
});

test('writeInputValue fills checkboxes and text fields', () => {
    const checkbox = { type: 'checkbox', checked: false };
    const text = { type: 'text', value: 'x' };
    writeInputValue(checkbox, 1);
    writeInputValue(text, null);
    assert.equal(checkbox.checked, true);
    assert.equal(text.value, '');
    writeInputValue(text, 'Dark');
    assert.equal(text.value, 'Dark');
});

test('moveItem moves without changing the original', () => {
    const items = ['a', 'b', 'c', 'd'];
    assert.deepEqual(moveItem(items, 0, 2), ['b', 'c', 'a', 'd']);
    assert.deepEqual(moveItem(items, 3, 0), ['d', 'a', 'b', 'c']);
    assert.deepEqual(moveItem(items, -1, 2), items);
    assert.deepEqual(moveItem(items, 1, 9), items);
    assert.deepEqual(items, ['a', 'b', 'c', 'd']);
});
