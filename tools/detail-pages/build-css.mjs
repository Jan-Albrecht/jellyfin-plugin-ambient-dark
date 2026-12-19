/*
 * Builds the theme's detail page section, Resources/css/12-detail-layout.css, from templates/12-detail-layout.css.
 * Each placeholder in the template becomes the selector of a kind of detail page: the kind the client script writes
 * into PAGE_KIND_ATTRIBUTE (one of DETAIL_PAGE_KINDS), in its PANEL_LAYOUTS, so the CSS lays out exactly the pages the
 * script builds its panel on:
 *   DETAIL_PAGE  movie, series, season, episode, album, playlist and artist pages
 *   POSTER_PAGE  the pages with a poster or cover: all but the episode's, which shows a 16:9 still
 *   TRACK_PAGE   the pages whose items are a track table: album and playlist pages
 *   MOVIE_PAGE, SERIES_PAGE, SEASON_PAGE, EPISODE_PAGE, ALBUM_PAGE, PLAYLIST_PAGE, ARTIST_PAGE  one kind each
 * Every page selector is equally specific, so between two rules for the same element the later one wins.
 * Change the template, never the generated section, then run:
 *   node tools/detail-pages/build-css.mjs
 * tests/js/detail-pages.test.mjs fails while the section differs from what this script builds.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DETAIL_PAGE_KINDS, PAGE_KIND_ATTRIBUTE, PANEL_LAYOUTS } from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';

const HERE = dirname(fileURLToPath(import.meta.url));
export const CSS_FOLDER = resolve(HERE, '../../src/Jellyfin.Plugin.AmbientDark/Resources/css');
export const SECTION = '12-detail-layout.css';

/** The kind of page whose picture is a 16:9 still, not a portrait poster. */
const STILL_KIND = 'episode';
/** The kinds of page whose items Jellyfin lists as tracks, which the section lays out as a table. */
export const TRACK_KINDS = ['album', 'playlist'];

/** Each placeholder and the kinds of page it stands for. */
export const PLACEHOLDERS = new Map([
    ['DETAIL_PAGE', Object.keys(DETAIL_PAGE_KINDS)],
    ['POSTER_PAGE', Object.keys(DETAIL_PAGE_KINDS).filter((kind) => kind !== STILL_KIND)],
    ['TRACK_PAGE', TRACK_KINDS],
    ...Object.keys(DETAIL_PAGE_KINDS).map((kind) => [`${kind.toUpperCase()}_PAGE`, [kind]]),
]);
const PLACEHOLDER = new RegExp(`\\b(${[...PLACEHOLDERS.keys()].join('|')})\\b`, 'g');

/** A page the client script has marked as `kind`, as a selector to put after `.itemDetailPage`. */
export function kindSelector(kind) {
    return `[${PAGE_KIND_ATTRIBUTE}="${kind}"]`;
}

/** The detail pages of the given kinds, in the layouts that get the panel. */
export function pageSelector(kinds) {
    const layouts = `:is(${PANEL_LAYOUTS.map((layout) => `.${layout}`).join(', ')})`;
    const marks = kinds.map(kindSelector);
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
