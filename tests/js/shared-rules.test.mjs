import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    groupAvatars as groupInWebClient, TILE_NAME_FITS, MOVIE_PAGE_MARKS, PANEL_LAYOUTS, PANEL_TABS, PANEL_PARTS, PANEL_LABEL_ATTRIBUTE,
} from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';
import { groupAvatars as groupOnAdminPage } from '../../src/Jellyfin.Plugin.AmbientDark/Configuration/configPage.js';

const source = (path) => readFileSync(new URL(`../../src/Jellyfin.Plugin.AmbientDark/${path}`, import.meta.url), 'utf8');

/** The cover section of each design whose names the client script fits. */
const COVER_SECTIONS = { Cinema: 'Resources/css/08-library-tiles-cinema.css', LightStreak: 'Resources/css/08-library-tiles-streak.css' };

/** The rounding margin a fitting's lineEm keeps below the room the CSS gives a line. */
const MAX_LINE_MARGIN = 0.03;

/** The rule that sets the name on the cover, as text. */
function coverNameRule(css) {
    const start = css.indexOf('.cardImageContainer::after {');
    return css.slice(start, css.indexOf('\n}', start));
}

/** The designs C# lists in LibraryTileDesigns under `property`, by their stored values. */
function serverDesigns(property) {
    const code = source('Configuration/LibraryTileDesigns.cs');
    const values = Object.fromEntries([...code.matchAll(/public const string (\w+) = "(\w+)";/g)].map((m) => [m[1], m[2]]));
    const list = new RegExp(`${property} \\{ get; \\} = \\[([^\\]]*)\\]`).exec(code)[1];
    return list.split(',').map((name) => values[name.trim()]);
}

// The server tells the script to fit the names for these designs; the script must know how to.
test('the web client can fit the names of exactly the designs the server asks it to', () => {
    assert.deepEqual([...TILE_NAME_FITS.keys()], serverDesigns('WithFittedNames'));
});

// The client script shrinks a tile name when it needs more room than the CSS gives it; both must agree on how much
// room that is (the cover's width less its side padding, in em of the name's font size) and on the font they measure.
for (const [design, fit] of TILE_NAME_FITS) {
    test(`the name fitting in the web client measures the ${design} names as the CSS sets them`, () => {
        const css = source(COVER_SECTIONS[design]);
        const rule = coverNameRule(css);
        const fontSize = Number(/font-size: calc\(([\d.]+)cqw \* var\(--ambientdark-name-scale, 1\)\)/.exec(rule)[1]);
        const sidePadding = Number(/padding: (?:[\d.]+(?:cqw)? )?([\d.]+)cqw !important;/.exec(css)[1]);
        const room = (100 - 2 * sidePadding) / fontSize;

        assert.ok(fit.lineEm <= room, `lineEm ${fit.lineEm} is more than the ${room.toFixed(3)} em the CSS gives`);
        assert.ok(fit.lineEm >= room * (1 - MAX_LINE_MARGIN), `lineEm ${fit.lineEm} wastes room (${room.toFixed(3)} em)`);
        const [, weight, family] = /^(\d+) \d+px '([^']+)'$/.exec(fit.font);
        assert.match(rule, new RegExp(`font-family: '${family}'`));
        assert.match(rule, new RegExp(`font-weight: ${weight};`));
        assert.match(rule, new RegExp(`text-transform: ${fit.capitals ? 'uppercase' : 'none'};`));
        assert.equal(Number(/letter-spacing: (-?[\d.]+)em;/.exec(rule)[1]), fit.letterSpacingEm);
    });
}

test('the settings page offers every tile design the server knows, in its order', () => {
    const options = [...source('Configuration/configPage.html').matchAll(/<option value="(\w+)">/g)].map((m) => m[1]);

    assert.deepEqual(options, serverDesigns('All'));
});

// The client script builds the panel on movie detail pages; 12-movie-details.css lays it out. Both must agree on which
// pages are movie pages, on the tabs and on the parts each tab shows.
const MOVIE_DETAILS = 'Resources/css/12-movie-details.css';

test('the movie detail CSS tells a movie page, in the same layouts, the way the client script does', () => {
    const css = source(MOVIE_DETAILS);
    const layouts = `:is(${PANEL_LAYOUTS.map((layout) => `.${layout}`).join(', ')})`;
    const moviePage = `${layouts} .itemDetailPage:has(${MOVIE_PAGE_MARKS.shows}):not(:has(${MOVIE_PAGE_MARKS.lacks}))`;
    const pageRules = css.split('.itemDetailPage:has(').length - 1;

    assert.ok(pageRules > 0);
    assert.equal(css.split(moviePage).length - 1, pageRules);
});

test('the movie detail CSS knows every tab and part of the panel the client script builds', () => {
    const css = source(MOVIE_DETAILS);
    const start = css.indexOf('.ambientdark-detail-panel[data-tab=');
    const tabRule = css.slice(start, css.indexOf('{', start));

    for (const tab of PANEL_TABS) {
        assert.ok(tabRule.includes(`.ambientdark-detail-panel[data-tab="${tab.id}"]`), tab.id);
    }
    for (const part of PANEL_PARTS) {
        assert.ok(tabRule.includes(part), part);
    }
    assert.ok(css.includes(`attr(${PANEL_LABEL_ATTRIBUTE})`));
});

// Jellyfin loads the web client script and the admin page script from different places, so neither can import
// the other and each keeps its own copy of groupAvatars. These tests keep the two copies the same.

const GALLERIES = [
    [],
    [{ id: '1' }, { id: '2', group: null }],
    [{ id: '1', group: 'Basic' }, { id: '2', group: 'Basic' }, { id: '3', group: 'Cars' }, { id: '4', group: null }, { id: '5' }],
    [{ id: '1', group: '' }, { id: '2', group: 'Cars' }],
];

test('groupAvatars groups every gallery the same way in the web client and on the admin page', () => {
    for (const gallery of GALLERIES) {
        assert.deepEqual(groupInWebClient(gallery), groupOnAdminPage(gallery));
    }
});

test('groupAvatars has the same code in the web client and on the admin page', () => {
    assert.equal(groupInWebClient.toString(), groupOnAdminPage.toString());
});
