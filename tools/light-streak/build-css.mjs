/*
 * Builds the two Light Streak sections of the theme, Resources/css/08-library-tiles-streak.css and
 * 09-small-tiles-streak.css, from the templates in templates/ and the SVGs in svg/: each placeholder in a
 * template becomes an SVG as a CSS data URI, so the band of light and the icons need no files of their own. An icon
 * placeholder names its file: ICON_MUSIC_NOTE_2 is svg/material-music-note-2.svg.
 * Change the templates or the SVGs, never the generated sections, then run:
 *   node tools/light-streak/build-css.mjs
 * tests/js/light-streak.test.mjs fails while the sections differ from what this script builds.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const CSS_FOLDER = resolve(HERE, '../../src/Jellyfin.Plugin.AmbientDark/Resources/css');
export const SECTIONS = ['08-library-tiles-streak.css', '09-small-tiles-streak.css'];

// The light is a little fainter on the slim buttons than on the big tiles, as in the design.
const CARD_OPACITY = '.9';
const BUTTON_OPACITY = '.75';
const ICON_PREFIX = 'ICON_';
const PLACEHOLDER = /\b(STREAK_CARD|STREAK_BUTTON|ICON_[A-Z0-9_]+)\b/g;

/** An SVG as a CSS data URI: on one line, with # < > encoded and its OPACITY token filled in. */
export function dataUri(svg, opacity = '') {
    const oneLine = svg.trim().replace(/\r?\n\s*/g, '').replace('OPACITY', opacity);
    const encoded = oneLine.replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E');
    return `url("data:image/svg+xml,${encoded}")`;
}

const readSvg = (name) => readFileSync(resolve(HERE, 'svg', name), 'utf8');

/** The SVG an icon placeholder stands for: ICON_MUSIC_NOTE_2 is material-music-note-2.svg. */
export function iconFile(placeholder) {
    return `material-${placeholder.slice(ICON_PREFIX.length).toLowerCase().replaceAll('_', '-')}.svg`;
}

/** The generated sections, by file name. A placeholder without its SVG stops the build. */
export function buildSections() {
    const values = new Map([
        ['STREAK_CARD', dataUri(readSvg('streak.svg'), CARD_OPACITY)],
        ['STREAK_BUTTON', dataUri(readSvg('streak.svg'), BUTTON_OPACITY)],
    ]);
    const fill = (key) => {
        if (!values.has(key)) {
            values.set(key, dataUri(readSvg(iconFile(key))));
        }
        return values.get(key);
    };
    return new Map(SECTIONS.map((name) => {
        const template = readFileSync(resolve(HERE, 'templates', name), 'utf8');
        return [name, template.replace(PLACEHOLDER, fill)];
    }));
}

/** Writes the sections into `folder` and returns their sizes in characters, by file name. */
export function run(folder = CSS_FOLDER) {
    const sizes = new Map();
    for (const [name, css] of buildSections()) {
        writeFileSync(resolve(folder, name), css);
        sizes.set(name, css.length);
    }
    return sizes;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    for (const [name, size] of run()) {
        console.log(`${name}: ${size} characters`);
    }
}
