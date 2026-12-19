import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    buildSection, kindSelector, pageSelector, run, CSS_FOLDER, SECTION, PLACEHOLDERS,
} from '../../tools/detail-pages/build-css.mjs';
import {
    detailPageKind, startFeatures, DETAIL_PAGE_KINDS, PANEL_LAYOUTS,
} from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';
import { createWindow, createApiClient, flush } from './helpers.mjs';
import { detailPage, PAGE_KINDS } from './detail-page-fixtures.mjs';

// Scratch folder inside the project (tests/js/.tmp-*), removed after each test.
const HERE = fileURLToPath(new URL('.', import.meta.url));
const TEMPLATE = resolve(HERE, '../../tools/detail-pages/templates', SECTION);
let folder;

beforeEach(() => {
    folder = mkdtempSync(join(HERE, '.tmp-'));
});

afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
});

/** A page of `kind` in the given layout of the web client, once the client script has seen it. */
async function pageIn(kind, layout) {
    const win = createWindow(detailPage({ kind }));
    win.document.documentElement.classList.add(layout);
    win.ApiClient = createApiClient();
    startFeatures(win, win.ApiClient, {});
    await flush();
    return win.document.querySelector('.itemDetailPage');
}

const countHas = (css) => (css.match(/:has\(/g) ?? []).length;

test('the theme\'s detail page section is what tools/detail-pages builds from its template', () => {
    assert.equal(
        readFileSync(resolve(CSS_FOLDER, SECTION), 'utf8'),
        buildSection(),
        `${SECTION} was changed by hand: change tools/detail-pages/templates/${SECTION}, then run node tools/detail-pages/build-css.mjs`);
});

test('every placeholder of the template is filled', () => {
    assert.doesNotMatch(buildSection(), new RegExp(`\\b(${[...PLACEHOLDERS.keys()].join('|')})\\b`));
});

test('the template takes every page selector from a placeholder, never writes one of its own', () => {
    const template = readFileSync(TEMPLATE, 'utf8');

    assert.doesNotMatch(template, /\.itemDetailPage:/);
    assert.ok(buildSection().includes(pageSelector(['season'])));
});

test('there is a placeholder for all detail pages, one for those with a poster, one for track lists and one for each kind', () => {
    const kinds = Object.keys(DETAIL_PAGE_KINDS);

    assert.deepEqual(PLACEHOLDERS.get('DETAIL_PAGE'), kinds);
    assert.deepEqual(PLACEHOLDERS.get('POSTER_PAGE'), ['movie', 'series', 'season', 'album', 'playlist', 'artist']);
    assert.deepEqual(PLACEHOLDERS.get('TRACK_PAGE'), ['album', 'playlist']);
    for (const kind of kinds) {
        assert.deepEqual(PLACEHOLDERS.get(`${kind.toUpperCase()}_PAGE`), [kind]);
    }
});

test('kindSelector reads the kind the client script writes on the page', () => {
    assert.equal(kindSelector('movie'), '[data-ambientdark-kind="movie"]');
});

test('pageSelector: one kind of page as the client script marks it, in the layouts with the panel', () => {
    assert.equal(pageSelector(['movie']), ':is(.layout-desktop, .layout-mobile) .itemDetailPage[data-ambientdark-kind="movie"]');
});

test('pageSelector: several kinds of page in one :is()', () => {
    assert.equal(
        pageSelector(['movie', 'series']),
        ':is(.layout-desktop, .layout-mobile) .itemDetailPage:is([data-ambientdark-kind="movie"], [data-ambientdark-kind="series"])');
});

test('the page selectors need no :has(): the section keeps only the template\'s own', () => {
    for (const kinds of PLACEHOLDERS.values()) {
        assert.equal(countHas(pageSelector(kinds)), 0);
    }
    assert.equal(countHas(buildSection()), countHas(readFileSync(TEMPLATE, 'utf8')));
});

// The CSS lays out exactly the pages the client script builds its panel on: each kind's selector matches the pages
// detailPageKind gives that kind, in every layout with the panel, and no page in the TV layout.
for (const kind of Object.keys(DETAIL_PAGE_KINDS)) {
    test(`the ${kind} page selector matches exactly the pages the client script takes for a ${kind}`, async () => {
        for (const pageKind of PAGE_KINDS) {
            for (const layout of PANEL_LAYOUTS) {
                const page = await pageIn(pageKind, layout);
                assert.equal(page.matches(pageSelector([kind])), detailPageKind(page) === kind, `${pageKind} page, ${layout}`);
            }
            const tvPage = await pageIn(pageKind, 'layout-tv');
            assert.equal(tvPage.matches(pageSelector([kind])), false, `${pageKind} page, layout-tv`);
        }
    });
}

test('the selector of all detail pages matches every kind, not a song, a person or a music genre; the poster pages\' all but the episode; the track pages\' album and playlist', async () => {
    const pages = await Promise.all(PAGE_KINDS.map((kind) => pageIn(kind, 'layout-desktop')));
    const matching = (placeholder) => {
        const selector = pageSelector(PLACEHOLDERS.get(placeholder));
        return PAGE_KINDS.filter((kind, index) => pages[index].matches(selector));
    };

    assert.deepEqual(matching('DETAIL_PAGE'), ['movie', 'episode', 'series', 'season', 'album', 'playlist', 'video-playlist', 'artist']);
    assert.deepEqual(matching('POSTER_PAGE'), ['movie', 'series', 'season', 'album', 'playlist', 'video-playlist', 'artist']);
    assert.deepEqual(matching('TRACK_PAGE'), ['album', 'playlist', 'video-playlist']);
});

test('run writes the section into the given folder and reports its size', () => {
    const built = buildSection();

    const size = run(folder);

    assert.equal(readFileSync(join(folder, SECTION), 'utf8'), built);
    assert.equal(size, built.length);
});
