/*
 * Builds the theme's detail page section, Resources/css/12-detail-layout.css, from templates/12-detail-layout.css.
 * Each placeholder in the template becomes the selector of a kind of detail page, made from DETAIL_PAGE_KINDS and
 * PANEL_LAYOUTS in the client script, so the CSS lays out exactly the pages the script builds its panel on:
 *   DETAIL_PAGE  movie, series, season and episode pages
 *   POSTER_PAGE  the pages with a portrait poster: all but the episode's, which shows a 16:9 still
 *   MOVIE_PAGE, SERIES_PAGE, SEASON_PAGE, EPISODE_PAGE  one kind each
 * A selector of several kinds is as specific as the most specific of them, so a rule for one kind can lose to a
 * DETAIL_PAGE rule for the same property even when it comes later; split the DETAIL_PAGE rule instead.
 * Change the template, never the generated section, then run:
 *   node tools/detail-pages/build-css.mjs
 * tests/js/detail-pages.test.mjs fails while the section differs from what this script builds.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DETAIL_PAGE_KINDS, PANEL_LAYOUTS } from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';

const HERE = dirname(fileURLToPath(import.meta.url));
export const CSS_FOLDER = resolve(HERE, '../../src/Jellyfin.Plugin.AmbientDark/Resources/css');
export const SECTION = '12-detail-layout.css';

/** The kind of page whose picture is a 16:9 still, not a portrait poster. */
const STILL_KIND = 'episode';

/** Each placeholder and the kinds of page it stands for. */
export const PLACEHOLDERS = new Map([
    ['DETAIL_PAGE', Object.keys(DETAIL_PAGE_KINDS)],
    ['POSTER_PAGE', Object.keys(DETAIL_PAGE_KINDS).filter((kind) => kind !== STILL_KIND)],
    ...Object.keys(DETAIL_PAGE_KINDS).map((kind) => [`${kind.toUpperCase()}_PAGE`, [kind]]),
]);
const PLACEHOLDER = new RegExp(`\\b(${[...PLACEHOLDERS.keys()].join('|')})\\b`, 'g');

/** What a page of one kind has to show and must not show, as a selector to put after `.itemDetailPage`. */
export function marksSelector({ shows, lacks }) {
    return shows.map((mark) => `:has(${mark})`).join('') + lacks.map((mark) => `:not(:has(${mark}))`).join('');
}

/** The detail pages of the given kinds, in the layouts that get the panel. */
export function pageSelector(kinds) {
    const layouts = `:is(${PANEL_LAYOUTS.map((layout) => `.${layout}`).join(', ')})`;
    const marks = kinds.map((kind) => marksSelector(DETAIL_PAGE_KINDS[kind]));
    const page = marks.length === 1 ? marks[0] : `:is(${marks.join(', ')})`;
    return `${layouts} .itemDetailPage${page}`;
}

/** The generated section: the template with every placeholder filled. */
export function buildSection() {
    const template = readFileSync(resolve(HERE, 'templates', SECTION), 'utf8');
    return template.replace(PLACEHOLDER, (key) => pageSelector(PLACEHOLDERS.get(key)));
}

/** Writes the section into `folder` and returns its size in characters. */
export function run(folder = CSS_FOLDER) {
    const css = buildSection();
    writeFileSync(resolve(folder, SECTION), css);
    return css.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    console.log(`${SECTION}: ${run()} characters`);
}
