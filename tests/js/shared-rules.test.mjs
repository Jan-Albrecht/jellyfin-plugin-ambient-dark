import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    groupAvatars as groupInWebClient, TILE_NAME_FITS, PANEL_TABS, PANEL_PARTS, PANEL_LABEL_ATTRIBUTE, PANEL_LAYOUTS,
    OSD_GROUPS, OSD_COMPACT_CLASS, OSD_STACKED_CLASS, OSD_LABEL_CLASS, OSD_HEIGHT_PROPERTY, PLAYER_PAUSED_ATTRIBUTE,
    PLAYER_PAUSED_INFO_ATTRIBUTE, PLAYER_CONTROLS_ATTRIBUTE, PLAYER_UP_NEXT_ATTRIBUTE, UP_NEXT_HEIGHT_PROPERTY,
    UP_NEXT_PICTURE_CLASS, LAST_ITEM_CLASS, NOW_PLAYING_ARRANGED_CLASS, NOW_PLAYING_SEEK_CLASS, NOW_PLAYING_TIME_CLASS,
    NOW_PLAYING_VOLUME_CLASS, pickLanguage as pickInWebClient, translate as translateInWebClient,
} from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';
import {
    groupAvatars as groupOnAdminPage, pickLanguage as pickOnAdminPage, translate as translateOnAdminPage, ERROR_KEYS,
    PROBLEM_KEYS,
} from '../../src/Jellyfin.Plugin.AmbientDark/Configuration/configPage.js';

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
    const options = [...source('Configuration/configPage.html').matchAll(/<option value="(\w+)"/g)].map((m) => m[1]);

    assert.deepEqual(options, serverDesigns('All'));
});

// The client script builds the panel on movie, series and season pages; 12-detail-layout.css lays it out. Both must
// agree on the tabs and on the parts each tab shows. (They agree on the pages by construction: tools/detail-pages
// builds the CSS page selectors from the script's DETAIL_PAGE_KINDS; see detail-pages.test.mjs.)
const DETAIL_LAYOUT = 'Resources/css/12-detail-layout.css';

test('the detail page CSS knows every tab and part of the panel the client script builds', () => {
    const css = source(DETAIL_LAYOUT);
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

// The client script sorts the player's controls into groups, picks their layout, labels the next track button and
// measures the controls; 12-player.css lays it all out.
const PLAYER = 'Resources/css/12-player.css';

test('the player CSS knows the groups, layouts, label and height of the client script', () => {
    const css = source(PLAYER);

    for (const { id } of OSD_GROUPS) {
        assert.ok(css.includes(`.ambientdark-osd-group-${id}`), id);
    }
    for (const className of [OSD_COMPACT_CLASS, OSD_STACKED_CLASS, OSD_LABEL_CLASS]) {
        assert.ok(css.includes(`.${className}`), className);
    }
    assert.ok(css.includes(`var(${OSD_HEIGHT_PROPERTY},`), OSD_HEIGHT_PROPERTY);
});

test('the player CSS reads the paused state from the marks the client script writes, not from Jellyfin\'s icon', () => {
    const css = source(PLAYER).replace(/\/\*[\s\S]*?\*\//g, '');

    for (const attribute of [PLAYER_PAUSED_ATTRIBUTE, PLAYER_PAUSED_INFO_ATTRIBUTE]) {
        assert.ok(css.includes(`[${attribute}]`), attribute);
    }
    assert.equal(css.includes('play_arrow'), false);
});

test('the player CSS places the skip button by the marks the client script writes, and knows the up next picture', () => {
    const css = source(PLAYER).replace(/\/\*[\s\S]*?\*\//g, '');

    for (const attribute of [PLAYER_CONTROLS_ATTRIBUTE, PLAYER_UP_NEXT_ATTRIBUTE]) {
        assert.ok(css.includes(`[${attribute}] .skip-button-container`), attribute);
    }
    assert.ok(css.includes(`[${PLAYER_CONTROLS_ATTRIBUTE}] #videoOsdPage .upNextContainer`), 'the up next card above the controls');
    assert.ok(css.includes(`var(${UP_NEXT_HEIGHT_PROPERTY},`), UP_NEXT_HEIGHT_PROPERTY);
    assert.ok(css.includes(`.${UP_NEXT_PICTURE_CLASS}`), UP_NEXT_PICTURE_CLASS);
});

test('the player CSS hides the next track button the client script marks as the queue\'s last item', () => {
    const css = source(PLAYER).replace(/\/\*[\s\S]*?\*\//g, '');
    const start = css.indexOf(`.btnNextTrack.${LAST_ITEM_CLASS} {`);

    assert.ok(start >= 0, LAST_ITEM_CLASS);
    assert.match(css.slice(start, css.indexOf('}', start)), /display: none !important;/);
});

/** The selectors of a selector list, split at the commas outside brackets. */
function splitSelectors(list) {
    const selectors = [];
    let depth = 0;
    let start = 0;
    [...list].forEach((char, index) => {
        depth += { '(': 1, ')': -1 }[char] ?? 0;
        if (char === ',' && depth === 0) {
            selectors.push(list.slice(start, index));
            start = index + 1;
        }
    });
    return [...selectors, list.slice(start)].map((selector) => selector.trim());
}

const NOW_PLAYING = 'Resources/css/12-now-playing.css';

test('the now-playing bar CSS knows the parts the client script arranges the bar into', () => {
    const css = source(NOW_PLAYING);
    for (const name of [NOW_PLAYING_ARRANGED_CLASS, NOW_PLAYING_SEEK_CLASS, NOW_PLAYING_TIME_CLASS, NOW_PLAYING_VOLUME_CLASS]) {
        assert.ok(css.includes(`.${name}`), name);
    }
    // Jellyfin's theme paints the footer that holds the bar; behind the floating bar it would show as a strip.
    assert.match(css, /\.appfooter \{\s*background: transparent !important;\s*pointer-events: none;/);
});

for (const [name, path] of [['player', PLAYER], ['now-playing bar', NOW_PLAYING]]) {
    test(`the ${name} CSS applies in exactly the layouts the client script arranges it in`, () => {
        assertOnlyInPanelLayouts(source(path));
    });
}

function assertOnlyInPanelLayouts(css) {
    const layouts = `:is(${PANEL_LAYOUTS.map((layout) => `.${layout}`).join(', ')})`;
    // At-rules (a media query's list, a container query) and keyframe steps are no selectors.
    const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').match(/[^{};]+(?=\{)/g)
        .map((prelude) => prelude.trim())
        .filter((prelude) => !/^(@|from$|to$)/.test(prelude))
        .flatMap(splitSelectors)
        .filter(Boolean);

    assert.ok(selectors.length > 0);
    for (const selector of selectors) {
        assert.ok(selector.includes(layouts), selector);
    }
}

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
        assert.deepEqual(groupInWebClient(gallery, 'Other'), groupOnAdminPage(gallery, 'Other'));
    }
});

test('groupAvatars has the same code in the web client and on the admin page', () => {
    assert.equal(groupInWebClient.toString(), groupOnAdminPage.toString());
});

// Each script also keeps its own copy of the helpers that pick the language and the text.

const LANGUAGES = ['de', 'de-AT', 'DE_ch', 'en-us', 'pt-BR', 'fr', '', undefined];
const TEXTS = { en: { a: 'A {0}', b: 'B' }, de: { a: 'Ä {0} {1}' }, 'pt-br': { b: 'Bê' } };

test('pickLanguage and translate pick the same texts in the web client and on the admin page', () => {
    for (const lang of LANGUAGES) {
        assert.equal(pickInWebClient(lang, Object.keys(TEXTS)), pickOnAdminPage(lang, Object.keys(TEXTS)), String(lang));
        for (const key of ['a', 'b', 'missing']) {
            assert.equal(translateInWebClient(TEXTS, lang, key, ['x']), translateOnAdminPage(TEXTS, lang, key, ['x']), `${lang} ${key}`);
        }
    }
});

test('pickLanguage and translate have the same code in the web client and on the admin page', () => {
    assert.equal(pickInWebClient.toString(), pickOnAdminPage.toString());
    assert.equal(translateInWebClient.toString(), translateOnAdminPage.toString());
});

/** The codes a C# file names in its `public const string X = "code";` lines. */
const serverCodes = (path) => [...source(path).matchAll(/public const string \w+ = "(\w+)";/g)].map((m) => m[1]);

// The server names a refused upload or an unusable manifest with a code; the settings page words each code.
test('the settings page has a text for every code the server names a refused upload or a manifest problem with', () => {
    assert.deepEqual(Object.keys(ERROR_KEYS).sort(), serverCodes('Avatars/AvatarEntry.cs').sort());
    assert.deepEqual(Object.keys(PROBLEM_KEYS).sort(), serverCodes('Repository/RepositoryProblem.cs').sort());
});
