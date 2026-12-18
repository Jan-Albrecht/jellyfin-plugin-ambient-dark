import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSections, dataUri, iconFile, run, CSS_FOLDER, SECTIONS } from '../../tools/light-streak/build-css.mjs';

// Scratch folder inside the project (tests/js/.tmp-*), removed after each test.
const HERE = fileURLToPath(new URL('.', import.meta.url));
let folder;

beforeEach(() => {
    folder = mkdtempSync(join(HERE, '.tmp-'));
});

afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
});

test('the theme\'s Light Streak sections are what tools/light-streak builds from its templates and SVGs', () => {
    for (const [name, css] of buildSections()) {
        assert.equal(
            readFileSync(resolve(CSS_FOLDER, name), 'utf8'),
            css,
            `${name} was changed by hand: change tools/light-streak/templates/ or svg/, then run node tools/light-streak/build-css.mjs`);
    }
});

test('every placeholder of the templates and the SVGs is filled', () => {
    for (const css of buildSections().values()) {
        assert.doesNotMatch(css, /\b(STREAK_CARD|STREAK_BUTTON|ICON_[A-Z0-9_]+|OPACITY)\b/);
    }
});

test('an icon placeholder names its SVG: ICON_ and the Material name, in capitals with underscores', () => {
    assert.equal(iconFile('ICON_MOVIE'), 'material-movie.svg');
    assert.equal(iconFile('ICON_MUSIC_NOTE_2'), 'material-music-note-2.svg');
    assert.equal(iconFile('ICON_LIVE_TV'), 'material-live-tv.svg');
});

test('an SVG becomes a one-line data URI with # < > encoded and its opacity filled in', () => {
    const svg = "<svg xmlns='http://www.w3.org/2000/svg'>\r\n  <g opacity='OPACITY' fill='#FFFFFF'/>\n</svg>\n";

    assert.equal(
        dataUri(svg, '.5'),
        `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3Cg opacity='.5' fill='%23FFFFFF'/%3E%3C/svg%3E")`);
    assert.equal(dataUri('<svg/>'), 'url("data:image/svg+xml,%3Csvg/%3E")');
});

test('run writes both sections into the given folder and reports their sizes', () => {
    const built = buildSections();

    const sizes = run(folder);

    assert.deepEqual([...sizes.keys()], SECTIONS);
    for (const name of SECTIONS) {
        assert.equal(readFileSync(join(folder, name), 'utf8'), built.get(name));
        assert.equal(sizes.get(name), built.get(name).length);
    }
});
