/*
 * Adds a released version to manifest.json, the plugin repository Jellyfin reads (see README).
 * Called by build.ps1 -Release:
 *   node tools/update-manifest.mjs --version 1.0.0.0 --zip artifacts/ambient-dark_1.0.0.0.zip --target-abi 12.1.0.0
 * The package details come from plugin-info.json, the version's changelog from CHANGELOG.md.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE_FIELDS = ['guid', 'name', 'description', 'overview', 'owner', 'category', 'imageUrl'];
const VERSION_PATTERN = /^\d+\.\d+\.\d+\.\d+$/;
const VERSION_PLACEHOLDER = /\{version\}/g;
const JSON_INDENT = 2;

/** Compares two four-part versions numerically: negative if a is older than b. */
export function compareVersions(a, b) {
    const left = a.split('.').map(Number);
    const right = b.split('.').map(Number);
    const differing = left.findIndex((part, index) => part !== right[index]);
    return differing === -1 ? 0 : left[differing] - right[differing];
}

/** The text of the `## <version>` section of CHANGELOG.md, without its heading. */
export function readChangelogSection(markdown, version) {
    const lines = markdown.split(/\r?\n/);
    const start = lines.findIndex((line) => line.trim() === `## ${version}`);
    if (start === -1) {
        throw new Error(`CHANGELOG.md has no "## ${version}" section.`);
    }
    const length = lines.slice(start + 1).findIndex((line) => line.startsWith('## '));
    const body = lines.slice(start + 1, length === -1 ? undefined : start + 1 + length).join('\n').trim();
    if (!body) {
        throw new Error(`The "## ${version}" section of CHANGELOG.md is empty.`);
    }
    return body;
}

/** The release zip's download address: plugin-info.json's sourceUrl with the version filled in. */
export function sourceUrlFor(info, version) {
    return info.sourceUrl.replace(VERSION_PLACEHOLDER, version);
}

/**
 * The manifest with the package details from plugin-info.json and `entry` added; an entry for the same
 * version is replaced, so a release can be built again. Versions are listed newest first.
 */
export function updateManifest(manifest, info, entry) {
    const existing = manifest.find((pkg) => pkg.guid === info.guid);
    const others = manifest.filter((pkg) => pkg !== existing);
    const versions = (existing?.versions ?? [])
        .filter((version) => version.version !== entry.version)
        .concat(entry)
        .sort((a, b) => compareVersions(b.version, a.version));
    const details = Object.fromEntries(PACKAGE_FIELDS.map((field) => [field, info[field]]));
    return [...others, { ...details, versions }];
}

/** Reads `--name value` pairs; every name in `required` must be there. */
export function parseArguments(argv, required) {
    const values = {};
    for (let index = 0; index < argv.length; index += 2) {
        values[argv[index].replace(/^--/, '')] = argv[index + 1];
    }
    const missing = required.filter((name) => !values[name]);
    if (missing.length > 0) {
        throw new Error(`Missing: ${missing.map((name) => `--${name}`).join(', ')}`);
    }
    return values;
}

function readJson(path) {
    return JSON.parse(readFileSync(path, 'utf8'));
}

/** Adds the version to manifest.json and returns the new entry. `now` is injectable for tests. */
export function run(argv, root = ROOT, now = new Date()) {
    const args = parseArguments(argv, ['version', 'zip', 'target-abi']);
    if (!VERSION_PATTERN.test(args.version)) {
        throw new Error(`Not a four-part version: ${args.version}`);
    }
    const info = readJson(resolve(root, 'plugin-info.json'));
    const manifestPath = resolve(root, 'manifest.json');
    const entry = {
        version: args.version,
        changelog: readChangelogSection(readFileSync(resolve(root, 'CHANGELOG.md'), 'utf8'), args.version),
        targetAbi: args['target-abi'],
        sourceUrl: sourceUrlFor(info, args.version),
        checksum: createHash('md5').update(readFileSync(resolve(root, args.zip))).digest('hex'),
        timestamp: now.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    };
    const manifest = existsSync(manifestPath) ? readJson(manifestPath) : [];
    const updated = updateManifest(manifest, info, entry);
    writeFileSync(manifestPath, JSON.stringify(updated, null, JSON_INDENT) + '\n');
    return entry;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const entry = run(process.argv.slice(2));
    console.log(`manifest.json: ${entry.version} (MD5 ${entry.checksum}) → ${entry.sourceUrl}`);
}
