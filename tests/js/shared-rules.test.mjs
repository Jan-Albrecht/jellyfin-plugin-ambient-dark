import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupAvatars as groupInWebClient } from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';
import { groupAvatars as groupOnAdminPage } from '../../src/Jellyfin.Plugin.AmbientDark/Configuration/configPage.js';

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
