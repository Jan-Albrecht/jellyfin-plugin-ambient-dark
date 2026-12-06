import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    describeMode,
    describeRepository,
    readInputValue,
    writeInputValue,
    moveItem,
    groupAvatars,
    isSameGroup,
} from '../../src/Jellyfin.Plugin.AmbientDark/Configuration/configPage.js';

test('groupAvatars titles the groups and puts ungrouped images under "Other"', () => {
    const avatars = [{ id: '1', group: 'Basic' }, { id: '2', group: 'Cars' }, { id: '3', group: 'Cars' }, { id: '4' }];

    const groups = groupAvatars(avatars).map((group) => [group.title, group.avatars.map((avatar) => avatar.id)]);

    assert.deepEqual(groups, [['Basic', ['1']], ['Cars', ['2', '3']], ['Other', ['4']]]);
    assert.deepEqual(groupAvatars([{ id: '1' }]), [{ title: null, avatars: [{ id: '1' }] }]);
    assert.deepEqual(groupAvatars([]), []);
});

test('isSameGroup compares groups and treats a missing group like null', () => {
    assert.equal(isSameGroup({ group: 'Cars' }, { group: 'Cars' }), true);
    assert.equal(isSameGroup({ group: 'Cars' }, { group: 'Basic' }), false);
    assert.equal(isSameGroup({}, { group: null }), true);
    assert.equal(isSameGroup({ group: 'Cars' }, {}), false);
    assert.equal(isSameGroup(undefined, { group: 'Cars' }), false);
});

test('describeMode explains every injection mode', () => {
    assert.match(describeMode('ServeTime'), /^Active/);
    assert.match(describeMode('IndexFile'), /^Active/);
    assert.match(describeMode('Branding'), /^Not active/);
    assert.match(describeMode('None'), /restart/);
    assert.equal(describeMode('Unexpected'), describeMode('None'));
});

test('describeRepository explains each state of the own repository', () => {
    const url = 'http://localhost:8096/AmbientDark/repository/manifest.json';
    const browserUrl = 'http://192.0.2.10:30013/AmbientDark/repository/manifest.json';
    const describe = (repository) => describeRepository({ manifestUrl: url, ...repository }, browserUrl);

    assert.match(describe({ listed: true }), /^Listed .* can load it/);
    assert.doesNotMatch(describe({ listed: true }), /localhost/);

    assert.match(describe({ listed: false }), /^Not listed\. .*add http:\/\/localhost:8096\//);

    const unreachable = describe({ listed: true, manifestError: 'Connection refused' });
    assert.match(unreachable, /^Listed, but Jellyfin can't load http:\/\/localhost:8096\/.*: Connection refused\./);
    assert.ok(unreachable.includes(`Add ${browserUrl}`));

    const notWritable = describe({ listed: false, metaJsonError: 'Access denied', pluginFolder: '/config/plugins/AmbientDark_1.0.0.0' });
    assert.match(notWritable, /^Not listed: .*meta\.json in the plugin folder \/config\/plugins\/AmbientDark_1\.0\.0\.0 \(Access denied\)/);
    assert.match(notWritable, /write access to the folder/);
    assert.doesNotMatch(notWritable, /chown|TrueNAS/);
});

test('describeRepository describes the public repository instead of the own entry', () => {
    const publicUrl = 'https://raw.githubusercontent.com/someone/jellyfin-plugin-ambient-dark/main/manifest.json';
    const describe = (repository) => describeRepository(
        { listed: false, manifestUrl: 'http://localhost:8096/AmbientDark/repository/manifest.json', publicRepositoryUrl: publicUrl, ...repository },
        'http://192.0.2.10:8096/AmbientDark/repository/manifest.json');

    const working = describe({ listed: true });
    assert.equal(working.startsWith(`Listed by ${publicUrl} and Jellyfin can use it`), true);
    assert.doesNotMatch(working, /localhost|192\.168/);

    const broken = describe({ manifestError: 'the manifest lists Ambient Dark without a version' });
    assert.match(broken, /^Listed by .*, but Jellyfin can't use it for Ambient Dark: the manifest lists Ambient Dark without a version\./);
    assert.ok(broken.includes(`remove ${publicUrl} under`));

    const notWritable = describe({ metaJsonError: 'Access denied', pluginFolder: '/plugins/AmbientDark' });
    assert.match(notWritable, /^Listed by .*, but Jellyfin can't write meta\.json .*\/plugins\/AmbientDark \(Access denied\).*so its plugin catalogue fails\./);
});

test('readInputValue converts by input type', () => {
    assert.equal(readInputValue({ type: 'checkbox', checked: true }), true);
    assert.equal(readInputValue({ type: 'text', value: 'Ambient' }), 'Ambient');
    assert.equal(readInputValue({ type: 'color', value: '#a56aff' }), '#a56aff');
});

test('writeInputValue fills checkboxes and text fields', () => {
    const checkbox = { type: 'checkbox', checked: false };
    const text = { type: 'text', value: 'x' };
    writeInputValue(checkbox, 1);
    writeInputValue(text, null);
    assert.equal(checkbox.checked, true);
    assert.equal(text.value, '');
    writeInputValue(text, 'Dark');
    assert.equal(text.value, 'Dark');
});

test('moveItem moves without changing the original', () => {
    const items = ['a', 'b', 'c', 'd'];
    assert.deepEqual(moveItem(items, 0, 2), ['b', 'c', 'a', 'd']);
    assert.deepEqual(moveItem(items, 3, 0), ['d', 'a', 'b', 'c']);
    assert.deepEqual(moveItem(items, -1, 2), items);
    assert.deepEqual(moveItem(items, 1, 9), items);
    assert.deepEqual(items, ['a', 'b', 'c', 'd']);
});
