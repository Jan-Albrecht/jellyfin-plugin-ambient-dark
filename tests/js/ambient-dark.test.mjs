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
} from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';

test('groupAvatars splits the sorted list into titled groups, ungrouped under "Other"', () => {
    const avatars = [{ id: '1', group: 'Basic' }, { id: '2', group: 'Basic' }, { id: '3', group: 'Cars' }, { id: '4', group: null }];

    const groups = groupAvatars(avatars).map((group) => [group.title, group.avatars.map((avatar) => avatar.id)]);

    assert.deepEqual(groups, [['Basic', ['1', '2']], ['Cars', ['3']], ['Other', ['4']]]);
});

test('groupAvatars gives one untitled run without groups and nothing for an empty gallery', () => {
    const avatars = [{ id: '1' }, { id: '2', group: null }];

    assert.deepEqual(groupAvatars(avatars), [{ title: null, avatars }]);
    assert.deepEqual(groupAvatars([]), []);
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
