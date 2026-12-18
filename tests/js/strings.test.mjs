import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS } from './helpers.mjs';

/** The language every other one is checked against; the pages fall back to it for a missing text. */
const FALLBACK_LANGUAGE = 'en';
const SCRIPTS = ['Resources/js/ambient-dark.js', 'Configuration/configPage.js'];
const PAGE = 'Configuration/configPage.html';
/** A key as the scripts name it: quoted, in one of the groups the strings files use. */
const KEY_IN_SCRIPT = /'((?:panel|avatar|settings|repository|errors)\.[\w.]+)'/g;
/** A key as the settings page names it, in the attribute that says where its text goes. */
const KEY_IN_PAGE = /data-ambientdark-(?:text|html|title|select-label)="([\w.]+)"/g;
/** A key whose text the settings page writes as markup. */
const MARKUP_KEY_IN_PAGE = /data-ambientdark-html="([\w.]+)"/g;
/** The only markup a text may hold, and only one the page writes as markup. */
const ALLOWED_MARKUP = /<\/?code>/g;
const PLACEHOLDER = /\{(\d+)\}/g;

const source = (path) => readFileSync(new URL(`../../src/Jellyfin.Plugin.AmbientDark/${path}`, import.meta.url), 'utf8');
const captures = (text, pattern) => [...text.matchAll(pattern)].map((match) => match[1]);
const placeholdersOf = (text) => captures(text, PLACEHOLDER).sort();
const otherLanguages = () => Object.keys(STRINGS).filter((language) => language !== FALLBACK_LANGUAGE);

test('there are strings files for English and German', () => {
    assert.ok(Object.hasOwn(STRINGS, FALLBACK_LANGUAGE));
    assert.ok(Object.hasOwn(STRINGS, 'de'));
});

test('every language has exactly the texts of English, each with the same placeholders', () => {
    const english = STRINGS[FALLBACK_LANGUAGE];
    for (const language of otherLanguages()) {
        const texts = STRINGS[language];
        assert.deepEqual(Object.keys(texts).sort(), Object.keys(english).sort(), language);
        for (const [key, text] of Object.entries(texts)) {
            assert.deepEqual(placeholdersOf(text), placeholdersOf(english[key]), `${language} ${key}`);
            assert.notEqual(text.trim(), '', `${language} ${key}`);
        }
    }
});

test('every text the scripts and the settings page name is in English, and every English text is named', () => {
    const named = new Set([...SCRIPTS.flatMap((path) => captures(source(path), KEY_IN_SCRIPT)), ...captures(source(PAGE), KEY_IN_PAGE)]);

    assert.deepEqual([...named].sort(), Object.keys(STRINGS[FALLBACK_LANGUAGE]).sort());
});

test('only a text the settings page writes as markup holds markup, and only <code>', () => {
    const markupKeys = new Set(captures(source(PAGE), MARKUP_KEY_IN_PAGE));
    assert.ok(markupKeys.size > 0, 'the page writes some text as markup');
    for (const [language, texts] of Object.entries(STRINGS)) {
        for (const [key, text] of Object.entries(texts)) {
            const rest = markupKeys.has(key) ? text.replace(ALLOWED_MARKUP, '') : text;
            assert.doesNotMatch(rest, markupKeys.has(key) ? /[<&]/ : /</, `${language} ${key}`);
        }
    }
});

test('the help on groups names the group images without one show under, in every language', () => {
    for (const [language, texts] of Object.entries(STRINGS)) {
        assert.ok(texts['settings.avatars.groups'].includes(texts['avatar.otherGroup']), language);
    }
});
