import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    letterForPrefix,
    findFirstBelow,
    findJumpIndex,
    profileUserId,
    isOwnProfile,
    applyNoPagination,
    authHeaders,
    isSameFile,
    groupAvatars,
    pickLanguage,
    translate,
    countLines,
    tileNameScale,
    tileNameFit,
    TILE_NAME_FITS,
} from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';

/** Every capital half an em wide, a space a quarter: easy sums for the name fitting. */
const CAPITAL_EM = 0.5;
const SPACE_EM = 0.25;
const measureCapitals = (text) => (text === ' ' ? SPACE_EM : text.length * CAPITAL_EM);
const wordWidths = (name) => name.toUpperCase().split(' ').map(measureCapitals);
/** A design in capitals with 3.5em of room per line. */
const CAPITALS = { capitals: true, lineEm: 3.5 };

test('countLines wraps words greedily and gives a too long word a line of its own', () => {
    assert.equal(countLines([], SPACE_EM, 3), 0);
    assert.equal(countLines([1, 1], SPACE_EM, 3), 1);
    assert.equal(countLines([1, 2], SPACE_EM, 3), 2);
    assert.equal(countLines([5], SPACE_EM, 3), 1);
    assert.equal(countLines([1, 5, 1], SPACE_EM, 3), 3);
});

test('tileNameScale keeps names that fit and shrinks a word too long for a line', () => {
    assert.equal(tileNameScale('Movies', measureCapitals, CAPITALS), 1);
    assert.equal(tileNameScale('Kids Movies', measureCapitals, CAPITALS), 1, 'two words on two lines still fit');
    // COLLECTIONS: 11 × .5em = 5.5em on a 3.5em line
    assert.equal(tileNameScale('Collections', measureCapitals, CAPITALS), 0.636);
});

test('tileNameScale shrinks a name until it takes two lines, but not below the floor', () => {
    const name = 'The Big Movie Collection';
    const scale = tileNameScale(name, measureCapitals, CAPITALS);

    assert.ok(scale < CAPITALS.lineEm / (10 * CAPITAL_EM), 'smaller than the longest word alone needs');
    assert.ok(countLines(wordWidths(name), SPACE_EM, CAPITALS.lineEm / scale) <= 2);
    assert.equal(tileNameScale('Supercalifragilisticexpialidocious Supercalifragilisticexpialidocious', measureCapitals, CAPITALS), 0.4);
});

test('tileNameScale measures capitals and treats empty names as fitting', () => {
    const measured = [];
    tileNameScale('Straße  aus', (text) => {
        measured.push(text);
        return measureCapitals(text);
    }, CAPITALS);

    assert.deepEqual(measured, ['STRASSE', 'AUS', ' ']);
    assert.equal(tileNameScale('', measureCapitals, CAPITALS), 1);
    assert.equal(tileNameScale('   ', measureCapitals, CAPITALS), 1);
    assert.equal(tileNameScale(null, measureCapitals, CAPITALS), 1);
});

test('tileNameScale measures names as written for a design without capitals', () => {
    const measured = [];
    const scale = tileNameScale('Straße aus', (text) => {
        measured.push(text);
        return measureCapitals(text);
    }, { capitals: false, lineEm: 2 });

    assert.deepEqual(measured, ['Straße', 'aus', ' ']);
    // Straße: 6 × .5em = 3em on a 2em line
    assert.equal(scale, 0.667);
});

test('tileNameFit gives the design\'s fitting only when the server asks for one', () => {
    assert.equal(tileNameFit({ fitTileNames: true, tileDesign: 'Cinema' }), TILE_NAME_FITS.get('Cinema'));
    assert.equal(tileNameFit({ fitTileNames: true, tileDesign: 'LightStreak' }), TILE_NAME_FITS.get('LightStreak'));
    assert.equal(tileNameFit({ fitTileNames: false, tileDesign: 'Cinema' }), null);
    assert.equal(tileNameFit({ fitTileNames: true, tileDesign: 'Glow' }), null, 'Glow names need no fitting');
    assert.equal(tileNameFit({ fitTileNames: true, tileDesign: 'constructor' }), null, 'no lookup up the prototype');
    assert.equal(tileNameFit({ fitTileNames: true }), null, 'without a design there is no font to measure');
});

test('every name fitting measures its own font in capitals or as written', () => {
    const cinema = TILE_NAME_FITS.get('Cinema');
    const streak = TILE_NAME_FITS.get('LightStreak');

    assert.equal(cinema.font, "700 100px 'Outfit'");
    assert.equal(cinema.capitals, true);
    assert.equal(streak.font, "700 100px 'Outfit'");
    assert.equal(streak.capitals, false);
});

test('groupAvatars splits the sorted list into titled groups, ungrouped under the title for the others', () => {
    const avatars = [{ id: '1', group: 'Basic' }, { id: '2', group: 'Basic' }, { id: '3', group: 'Cars' }, { id: '4', group: null }];

    const groups = groupAvatars(avatars, 'Andere').map((group) => [group.title, group.avatars.map((avatar) => avatar.id)]);

    assert.deepEqual(groups, [['Basic', ['1', '2']], ['Cars', ['3']], ['Andere', ['4']]]);
});

test('groupAvatars gives one untitled run without groups and nothing for an empty gallery', () => {
    const avatars = [{ id: '1' }, { id: '2', group: null }];

    assert.deepEqual(groupAvatars(avatars, 'Other'), [{ title: null, avatars }]);
    assert.deepEqual(groupAvatars([], 'Other'), []);
});

test('pickLanguage takes the page\'s language, else its base language, else English', () => {
    const available = ['de', 'en', 'pt-br'];

    assert.equal(pickLanguage('de', available), 'de');
    assert.equal(pickLanguage('de-AT', available), 'de');
    assert.equal(pickLanguage('DE_ch', available), 'de');
    assert.equal(pickLanguage('pt-BR', available), 'pt-br');
    assert.equal(pickLanguage('pt', available), 'en', 'a base language the files lack');
    assert.equal(pickLanguage('fr', available), 'en');
    assert.equal(pickLanguage('', available), 'en');
    assert.equal(pickLanguage(undefined, available), 'en');
});

const TEXTS = {
    en: { greeting: 'Hello', onlyEnglish: 'Only English', named: '{0} has {1} pictures, {0}' },
    de: { greeting: 'Hallo', named: '{0} hat {1} Bilder' },
};

test('translate picks the text in the page\'s language and fills in the placeholders', () => {
    assert.equal(translate(TEXTS, 'de-DE', 'greeting'), 'Hallo');
    assert.equal(translate(TEXTS, 'en-us', 'greeting'), 'Hello');
    assert.equal(translate(TEXTS, 'de', 'named', ['Ana', 3]), 'Ana hat 3 Bilder');
    assert.equal(translate(TEXTS, 'en', 'named', ['Ana', 3]), 'Ana has 3 pictures, Ana', 'a placeholder used twice');
});

test('translate falls back to English, then to the key, and keeps placeholders without a value', () => {
    assert.equal(translate(TEXTS, 'de', 'onlyEnglish'), 'Only English');
    assert.equal(translate(TEXTS, 'fr', 'greeting'), 'Hello');
    assert.equal(translate(TEXTS, 'de', 'missing.key'), 'missing.key');
    assert.equal(translate({}, 'de', 'missing.key'), 'missing.key', 'no texts at all');
    assert.equal(translate(TEXTS, 'de', 'named', ['Ana']), 'Ana hat {1} Bilder');
});

class MemoryStorage {
    #items = new Map();
    getItem(key) {
        return this.#items.has(key) ? this.#items.get(key) : null;
    }
    setItem(key, value) {
        this.#items.set(key, String(value));
    }
}

test('letterForPrefix maps letters, accents and symbols', () => {
    assert.equal(letterForPrefix('ABC'), 'A');
    assert.equal(letterForPrefix('äpf'), 'A');
    assert.equal(letterForPrefix('Éco'), 'E');
    assert.equal(letterForPrefix('ßig'), 'S');
    assert.equal(letterForPrefix('1ST'), '#');
    assert.equal(letterForPrefix('!'), '#');
    assert.equal(letterForPrefix(''), '#');
    assert.equal(letterForPrefix(undefined), '#');
});

test('findFirstBelow finds the first card reaching below the header', () => {
    const bottoms = [100, 100, 200, 300];
    const bottomAt = (index) => bottoms[index];
    assert.equal(findFirstBelow(bottoms.length, bottomAt, 0), 0);
    assert.equal(findFirstBelow(bottoms.length, bottomAt, 100), 2);
    assert.equal(findFirstBelow(bottoms.length, bottomAt, 150), 2);
    assert.equal(findFirstBelow(bottoms.length, bottomAt, 300), -1);
    assert.equal(findFirstBelow(0, bottomAt, 0), -1);
});

test('findJumpIndex prefers the exact letter, then the next one', () => {
    const letters = ['#', 'A', 'A', 'C', 'F'];
    assert.equal(findJumpIndex(letters, '#'), 0);
    assert.equal(findJumpIndex(letters, 'A'), 1);
    assert.equal(findJumpIndex(letters, 'B'), 3);
    assert.equal(findJumpIndex(letters, 'D'), 4);
    assert.equal(findJumpIndex(letters, 'Z'), -1);
    assert.equal(findJumpIndex(letters, '?'), -1);
    assert.equal(findJumpIndex([], 'A'), -1);
});

test('profileUserId reads the userId parameter from hash or query', () => {
    assert.equal(profileUserId('https://jellyfin.example/web/#/userprofile?userId=abc-1'), 'abc-1');
    assert.equal(profileUserId('https://jellyfin.example/web/index.html?userId=x%20y#/userprofile'), 'x y');
    assert.equal(profileUserId('https://jellyfin.example/web/#/userprofile'), null);
    assert.equal(profileUserId(undefined), null);
});

test('isOwnProfile compares ids without dashes and case', () => {
    const own = 'ABCDEF12-3456-7890-ABCD-EF1234567890';
    assert.equal(isOwnProfile('#/userprofile?userId=abcdef1234567890abcdef1234567890', own), true);
    assert.equal(isOwnProfile('#/userprofile?userId=ffffffff', own), false);
    assert.equal(isOwnProfile('#/userprofile', own), true);
});

test('applyNoPagination sets the page size once per user', () => {
    const storage = new MemoryStorage();
    assert.equal(applyNoPagination(storage, 'u1'), true);
    assert.equal(storage.getItem('u1-libraryPageSize'), '0');
    assert.equal(applyNoPagination(storage, 'u1'), false);
    assert.equal(applyNoPagination(storage, ''), false);
    assert.equal(applyNoPagination(storage, null), false);
});

test('isSameFile matches the picked file or an identical copy only', () => {
    const picked = { name: 'Robot', size: 3, type: 'image/png', lastModified: 1 };

    assert.equal(isSameFile(picked, picked), true);
    assert.equal(isSameFile(picked, { ...picked }), true, 'a copy made by the browser');
    assert.equal(isSameFile(picked, { ...picked, lastModified: 2 }), false, 'the same image chosen from disk');
    assert.equal(isSameFile(picked, { ...picked, size: 4 }), false);
    assert.equal(isSameFile(null, picked), false);
    assert.equal(isSameFile(picked, undefined), false);
});

test('authHeaders builds the MediaBrowser token header', () => {
    assert.deepEqual(authHeaders('t0k'), { Authorization: 'MediaBrowser Token="t0k"' });
});
