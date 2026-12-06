import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    compareVersions,
    readChangelogSection,
    sourceUrlFor,
    updateManifest,
    parseArguments,
    run,
} from '../../tools/update-manifest.mjs';

const INFO = {
    guid: '565ef841-7f04-45ca-959b-3e0efd29738d',
    name: 'Ambient Dark',
    description: 'Long text',
    overview: 'Short text',
    owner: 'Jan Albrecht',
    category: 'General',
    imagePath: 'ambient-dark-plugin-image.svg',
    imageUrl: 'https://raw.githubusercontent.com/owner/jellyfin-plugin-ambient-dark/main/assets/ambient-dark-plugin-image.svg',
    sourceUrl: 'https://github.com/owner/jellyfin-plugin-ambient-dark/releases/download/v{version}/ambient-dark_{version}.zip',
};
const CHANGELOG = '# Changelog\n\nIntro.\n\n## 1.2.0.0\n\n- New thing.\n- Fix.\n\n## 1.1.0.0\n\nFirst release.\n\n## 1.0.0.0\n\nInitial version.\n';
const entry = (version) => ({ version, changelog: 'x', targetAbi: '12.1.0.0', sourceUrl: 'u', checksum: 'c', timestamp: 't' });

// Scratch folder inside the project (tests/js/.tmp-*), removed after each test.
const HERE = fileURLToPath(new URL('.', import.meta.url));
let root;

beforeEach(() => {
    root = mkdtempSync(join(HERE, '.tmp-'));
});

afterEach(() => {
    rmSync(root, { recursive: true, force: true });
});

test('compareVersions compares each part as a number', () => {
    assert.ok(compareVersions('1.10.0.0', '1.9.0.0') > 0);
    assert.ok(compareVersions('1.1.0.0', '1.1.0.1') < 0);
    assert.equal(compareVersions('1.1.0.0', '1.1.0.0'), 0);
});

test('readChangelogSection returns the text up to the next section', () => {
    assert.equal(readChangelogSection(CHANGELOG, '1.2.0.0'), '- New thing.\n- Fix.');
    assert.equal(readChangelogSection(CHANGELOG, '1.1.0.0'), 'First release.');
    assert.equal(readChangelogSection('## 2.0.0.0\r\nLast section\r\n', '2.0.0.0'), 'Last section');
});

test('readChangelogSection refuses a missing or empty section', () => {
    assert.throws(() => readChangelogSection(CHANGELOG, '9.9.9.9'), /no "## 9\.9\.9\.9" section/);
    assert.throws(() => readChangelogSection('## 1.0.0.0\n\n## 0.9.0.0\nx', '1.0.0.0'), /is empty/);
    assert.throws(() => readChangelogSection('## 1.1.0.0.1\nx', '1.1.0.0'), /no "## 1\.1\.0\.0" section/);
});

test('sourceUrlFor fills in every version placeholder', () => {
    assert.equal(
        sourceUrlFor(INFO, '1.1.0.0'),
        'https://github.com/owner/jellyfin-plugin-ambient-dark/releases/download/v1.1.0.0/ambient-dark_1.1.0.0.zip');
});

test('updateManifest adds the version newest first and takes the details from plugin-info', () => {
    const old = [{ guid: INFO.guid, name: 'Old', owner: 'Old owner', versions: [entry('1.1.0.0'), entry('1.0.9.0')] }];

    const [pkg] = updateManifest(old, INFO, entry('1.10.0.0'));

    assert.deepEqual(pkg.versions.map((version) => version.version), ['1.10.0.0', '1.1.0.0', '1.0.9.0']);
    assert.equal(pkg.owner, 'Jan Albrecht');
    assert.equal(pkg.imageUrl, INFO.imageUrl);
    assert.equal(pkg.imagePath, undefined);
    assert.equal(pkg.sourceUrl, undefined);
    assert.equal(old[0].versions.length, 2);
});

test('updateManifest replaces an entry for the same version and keeps other packages', () => {
    const other = { guid: 'other', versions: [] };
    const manifest = [other, { guid: INFO.guid, versions: [{ ...entry('1.1.0.0'), checksum: 'old' }] }];

    const updated = updateManifest(manifest, INFO, entry('1.1.0.0'));

    assert.equal(updated[0], other);
    assert.deepEqual(updated[1].versions.map((version) => version.checksum), ['c']);
});

test('updateManifest starts a package in an empty manifest', () => {
    const updated = updateManifest([], INFO, entry('1.1.0.0'));

    assert.equal(updated.length, 1);
    assert.equal(updated[0].guid, INFO.guid);
});

test('parseArguments reads pairs and names what is missing', () => {
    assert.deepEqual(parseArguments(['--version', '1.1.0.0', '--zip', 'a.zip'], ['version']), { version: '1.1.0.0', zip: 'a.zip' });
    assert.throws(() => parseArguments(['--version', '1.1.0.0'], ['version', 'zip', 'target-abi']), /Missing: --zip, --target-abi/);
});

function writeProject(manifest) {
    writeFileSync(join(root, 'plugin-info.json'), JSON.stringify(INFO));
    writeFileSync(join(root, 'CHANGELOG.md'), CHANGELOG);
    writeFileSync(join(root, 'ambient-dark_1.2.0.0.zip'), 'abc');
    if (manifest) {
        writeFileSync(join(root, 'manifest.json'), JSON.stringify(manifest));
    }
}

test('run writes the version with MD5, changelog, address and timestamp into manifest.json', () => {
    writeProject([{ guid: INFO.guid, versions: [entry('1.1.0.0')] }]);
    const args = ['--version', '1.2.0.0', '--zip', 'ambient-dark_1.2.0.0.zip', '--target-abi', '12.1.0.0'];

    const added = run(args, root, new Date('2026-12-06T10:20:30.456Z'));

    const written = readFileSync(join(root, 'manifest.json'), 'utf8');
    assert.ok(written.endsWith('}\n]\n'));
    const [pkg] = JSON.parse(written);
    assert.deepEqual(pkg.versions[0], added);
    assert.deepEqual(added, {
        version: '1.2.0.0',
        changelog: '- New thing.\n- Fix.',
        targetAbi: '12.1.0.0',
        sourceUrl: 'https://github.com/owner/jellyfin-plugin-ambient-dark/releases/download/v1.2.0.0/ambient-dark_1.2.0.0.zip',
        checksum: '900150983cd24fb0d6963f7d28e17f72',
        timestamp: '2026-12-06T10:20:30Z',
    });
    assert.equal(pkg.versions[1].version, '1.1.0.0');
});

test('run creates manifest.json when there is none', () => {
    writeProject(null);

    run(['--version', '1.2.0.0', '--zip', 'ambient-dark_1.2.0.0.zip', '--target-abi', '12.1.0.0'], root);

    assert.equal(JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'))[0].versions.length, 1);
});

test('run refuses a version that is not four numbers', () => {
    writeProject(null);

    assert.throws(() => run(['--version', 'v1.2', '--zip', 'ambient-dark_1.2.0.0.zip', '--target-abi', '12.1.0.0'], root), /four-part/);
});
