import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    startFeatures, detailPageKind, artistIdFromHref, ARTIST_PICTURE_CLASS, PLAYING_TRACK_CLASS, PAUSED_TRACK_CLASS, PAGE_KIND_ATTRIBUTE,
} from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';
import { createWindow, createApiClient, createFetch, flush, SERVER } from './helpers.mjs';
import { detailPage, ARTIST_LINK } from './detail-page-fixtures.mjs';

const ARTIST_PICTURE_URL = `${SERVER}Items/ar1/Images/Primary?fillWidth=56&fillHeight=56&quality=90`;

/**
 * Jellyfin 12.4's now-playing bar, reduced to what tells the playing item: the favourite button Jellyfin writes with the
 * item's id, and the play/pause button's icon ("pause" while playing).
 */
function nowPlayingBar({ itemId = 't2', paused = false, hidden = false } = {}) {
    return `<div class="appfooter"><div class="nowPlayingBar${hidden ? ' hide nowPlayingBar-hidden' : ''}"><div class="nowPlayingBarTop">
        <div class="nowPlayingBarRight">
            <div class="nowPlayingBarUserDataButtons"><button is="emby-ratingbutton" type="button" class="mediaButton paper-icon-button-light" data-id="${itemId}" data-isfavorite="false"><span class="material-icons favorite"></span></button></div>
            <button class="playPauseButton mediaButton"><span class="material-icons ${paused ? 'play_arrow' : 'pause'}"></span></button>
        </div></div></div></div>`;
}

/** The web client in `layout` showing `html`, with the client script's features started. */
function startMusic(html, layout = 'layout-desktop') {
    const win = createWindow(html);
    win.document.documentElement.classList.add(layout);
    win.fetch = createFetch({}).fetch;
    startFeatures(win, createApiClient(), {});
    return win;
}

const pageOf = (win) => win.document.querySelector('.itemDetailPage');
const artistPicture = (win) => win.document.querySelector(`.${ARTIST_PICTURE_CLASS}`);
const nameLine = (win) => win.document.querySelector('.musicParentName');
const row = (win, id) => win.document.querySelector(`.listItem[data-id="${id}"]`);
const playingRows = (win) => [...win.document.querySelectorAll(`.${PLAYING_TRACK_CLASS}`)].map((element) => element.dataset.id);
const pausedRows = (win) => [...win.document.querySelectorAll(`.${PAUSED_TRACK_CLASS}`)].map((element) => element.dataset.id);
const barOf = (win) => win.document.querySelector('.nowPlayingBar');
const setPlayingItem = (win, id) => {
    win.document.querySelector('.nowPlayingBarUserDataButtons').innerHTML = `<button is="emby-ratingbutton" class="mediaButton" data-id="${id}"></button>`;
};
const setPaused = (win, paused) => {
    const icon = win.document.querySelector('.playPauseButton .material-icons');
    icon.classList.toggle('play_arrow', paused);
    icon.classList.toggle('pause', !paused);
};

/* ---------- album page kind ---------- */

test('detailPageKind tells an album page by its padded track list and its artists above the title', () => {
    const page = createWindow(detailPage({ kind: 'album' })).document.querySelector('.itemDetailPage');

    assert.equal(detailPageKind(page), 'album');
});

test('detailPageKind: a song\'s page, with artists but no track list, keeps Jellyfin\'s page', () => {
    const page = createWindow(detailPage({ kind: 'song' })).document.querySelector('.itemDetailPage');

    assert.equal(detailPageKind(page), null);
});

test('detailPageKind: an album without album artists keeps Jellyfin\'s page', () => {
    const page = createWindow(detailPage({ kind: 'album' })).document.querySelector('.itemDetailPage');
    page.querySelector('.musicParentName').remove();

    assert.equal(detailPageKind(page), null);
});

test('detailPageKind tells a playlist page by the items Jellyfin\'s playlist viewer pads below', () => {
    const page = createWindow(detailPage({ kind: 'playlist' })).document.querySelector('.itemDetailPage');

    assert.equal(detailPageKind(page), 'playlist');
});

test('detailPageKind: a playlist of videos, with an end time, is a playlist and not a movie', () => {
    const page = createWindow(detailPage({ kind: 'video-playlist' })).document.querySelector('.itemDetailPage');

    assert.equal(detailPageKind(page), 'playlist');
});

test('detailPageKind: a playlist page before the playlist viewer has filled it gets no kind', () => {
    const page = createWindow(detailPage({ kind: 'playlist' })).document.querySelector('.itemDetailPage');
    page.querySelector('#childrenContent').classList.remove('verticalSection-extrabottompadding');

    assert.equal(detailPageKind(page), null);
});

/* ---------- artist page kind ---------- */

test('detailPageKind tells an artist page by Jellyfin\'s rows of its items and Instant Mix', () => {
    const page = createWindow(detailPage({ kind: 'artist' })).document.querySelector('.itemDetailPage');

    assert.equal(detailPageKind(page), 'artist');
});

test('detailPageKind: a person\'s page, with the same rows but no Instant Mix, keeps Jellyfin\'s page', () => {
    const page = createWindow(detailPage({ kind: 'person' })).document.querySelector('.itemDetailPage');

    assert.equal(detailPageKind(page), null);
});

test('detailPageKind: a music genre\'s page, with Instant Mix and a row of artists, keeps Jellyfin\'s page', () => {
    const page = createWindow(detailPage({ kind: 'music-genre' })).document.querySelector('.itemDetailPage');

    assert.equal(detailPageKind(page), null);
});

test('detailPageKind: an artist page before Jellyfin has written its rows gets no kind', () => {
    const page = createWindow(detailPage({ kind: 'artist' })).document.querySelector('.itemDetailPage');
    page.querySelector('#childrenContent').innerHTML = '<div class="itemsContainer padded-right"></div>';

    assert.equal(detailPageKind(page), null);
});

test('detailPageKind: the books row hidden for having no books still tells an artist page', () => {
    const page = createWindow(detailPage({ kind: 'artist' })).document.querySelector('.itemDetailPage');

    assert.ok(page.querySelector('#childrenContent > [data-type="Book"]').classList.contains('hide'));
    assert.equal(detailPageKind(page), 'artist');
});

test('an artist page is marked as one and gets the panel, but no picture beside the name', async () => {
    const win = startMusic(detailPage({ kind: 'artist' }));
    await flush();

    assert.equal(pageOf(win).getAttribute(PAGE_KIND_ATTRIBUTE), 'artist');
    assert.ok(win.document.querySelector('.ambientdark-detail-panel'));
    assert.equal(artistPicture(win), null);
});

test('an album page is marked as one and gets the panel', async () => {
    const win = startMusic(detailPage({ kind: 'album' }));
    await flush();

    assert.equal(pageOf(win).getAttribute(PAGE_KIND_ATTRIBUTE), 'album');
    assert.ok(win.document.querySelector('.ambientdark-detail-panel'));
});

/* ---------- the artist's picture ---------- */

test('artistIdFromHref reads the id from Jellyfin\'s link to an artist\'s page', () => {
    assert.equal(artistIdFromHref('#/details?id=ar1&serverId=s1'), 'ar1');
    assert.equal(artistIdFromHref('#/details?serverId=s1&id=a%2Fb'), 'a/b');
    assert.equal(artistIdFromHref('#/details?serverId=s1'), null);
    assert.equal(artistIdFromHref(null), null);
});

test('the album artist\'s name gets the artist\'s picture in front, decorative and from the server', async () => {
    const win = startMusic(detailPage({ kind: 'album' }));
    await flush();

    const picture = artistPicture(win);
    assert.ok(picture);
    assert.equal(picture.getAttribute('src'), ARTIST_PICTURE_URL);
    assert.equal(picture.alt, '');
    assert.equal(nameLine(win).querySelector('a').firstElementChild, picture);
});

test('the artist\'s picture comes back when Jellyfin writes the name line anew, and is added once', async () => {
    const win = startMusic(detailPage({ kind: 'album' }));
    await flush();

    nameLine(win).innerHTML = ARTIST_LINK;
    await flush();
    pageOf(win).querySelector('.overview').textContent = 'Changed';
    await flush();

    assert.equal(win.document.querySelectorAll(`.${ARTIST_PICTURE_CLASS}`).length, 1);
});

test('an artist without a picture: the failed picture goes and is not asked for again', async () => {
    // An artist of its own: the script remembers missing pictures for as long as the page lives.
    const link = ARTIST_LINK.replace('id=ar1', 'id=ar-none');
    const win = startMusic(detailPage({ kind: 'album' }).replace(ARTIST_LINK, link));
    await flush();

    artistPicture(win).dispatchEvent(new win.Event('error'));
    nameLine(win).innerHTML = link;
    await flush();

    assert.equal(artistPicture(win), null);
});

test('no artist\'s picture for a link without an id, on a song\'s page or in the TV layout', async () => {
    const withoutId = startMusic(detailPage({ kind: 'album' }).replace('id=ar1&amp;', ''));
    const song = startMusic(detailPage({ kind: 'song' }));
    const tv = startMusic(detailPage({ kind: 'album' }), 'layout-tv');
    await flush();

    assert.equal(artistPicture(withoutId), null);
    assert.equal(artistPicture(song), null);
    assert.equal(artistPicture(tv), null);
});

/* ---------- track numbers ---------- */

/** An album page whose tracks Jellyfin writes without numbers (a no-break space in the number column), as for tracks without one in their tags. */
const unnumbered = (html) => html.replace(/<div class="listItem-indexnumberleft">\d+<\/div>/g, '<div class="listItem-indexnumberleft">&nbsp;</div>');
const numbers = (win) => [...win.document.querySelectorAll('.listItem-indexnumberleft')].map((cell) => cell.textContent.trim());

test('an album\'s tracks without numbers get their place in the list', async () => {
    const win = startMusic(unnumbered(detailPage({ kind: 'album' })));
    await flush();

    assert.deepEqual(numbers(win), ['1', '2', '3']);
});

test('a number Jellyfin wrote stays; only the tracks without one are counted', async () => {
    const html = detailPage({ kind: 'album' }).replace('<div class="listItem-indexnumberleft">2</div>', '<div class="listItem-indexnumberleft">&nbsp;</div>')
        .replace('<div class="listItem-indexnumberleft">1</div>', '<div class="listItem-indexnumberleft">7</div>');
    const win = startMusic(html);
    await flush();

    assert.deepEqual(numbers(win), ['7', '2', '3']);
});

test('a track list Jellyfin writes anew is counted again', async () => {
    const win = startMusic(unnumbered(detailPage({ kind: 'album' })));
    await flush();
    const list = win.document.querySelector('#childrenContent .itemsContainer');
    list.innerHTML = unnumbered(list.innerHTML.replace(/<div class="listItem-indexnumberleft">\d+<\/div>/g, '<div class="listItem-indexnumberleft">0</div>'));
    await flush();

    assert.deepEqual(numbers(win), ['1', '2', '3']);
});

test('the TV layout keeps an album\'s empty number column', async () => {
    const win = startMusic(unnumbered(detailPage({ kind: 'album' })), 'layout-tv');
    await flush();

    assert.deepEqual(numbers(win), ['', '', '']);
});

/* ---------- the playing track ---------- */

test('the playing track\'s row is marked, the other rows are not', async () => {
    const win = startMusic(detailPage({ kind: 'album' }) + nowPlayingBar());
    await flush();

    assert.deepEqual(playingRows(win), ['t2']);
    assert.deepEqual(pausedRows(win), []);
});

test('the playing track is marked in a playlist too, and no artist\'s picture is added there', async () => {
    const win = startMusic(detailPage({ kind: 'playlist' }) + nowPlayingBar({ itemId: 't3' }));
    await flush();

    assert.equal(pageOf(win).getAttribute(PAGE_KIND_ATTRIBUTE), 'playlist');
    assert.deepEqual(playingRows(win), ['t3']);
    assert.equal(artistPicture(win), null);
});

test('the mark follows the next track', async () => {
    const win = startMusic(detailPage({ kind: 'album' }) + nowPlayingBar());
    await flush();

    setPlayingItem(win, 't3');
    await flush();

    assert.deepEqual(playingRows(win), ['t3']);
});

test('a paused track is marked as paused until it plays again', async () => {
    const win = startMusic(detailPage({ kind: 'album' }) + nowPlayingBar({ paused: true }));
    await flush();
    assert.deepEqual(pausedRows(win), ['t2']);

    setPaused(win, false);
    await flush();

    assert.deepEqual(playingRows(win), ['t2']);
    assert.deepEqual(pausedRows(win), []);
});

test('the mark goes when playback stops and the bar hides', async () => {
    const win = startMusic(detailPage({ kind: 'album' }) + nowPlayingBar({ paused: true }));
    await flush();

    barOf(win).classList.add('nowPlayingBar-hidden');
    await flush();

    assert.deepEqual(playingRows(win), []);
    assert.deepEqual(pausedRows(win), []);
});

test('nothing is marked while the bar is hidden or plays a track the page does not list', async () => {
    const hidden = startMusic(detailPage({ kind: 'album' }) + nowPlayingBar({ hidden: true }));
    const elsewhere = startMusic(detailPage({ kind: 'album' }) + nowPlayingBar({ itemId: 'x9' }));
    await flush();

    assert.deepEqual(playingRows(hidden), []);
    assert.deepEqual(playingRows(elsewhere), []);
});

test('a row whose state stays the same is not written again', async () => {
    const win = startMusic(detailPage({ kind: 'album' }) + nowPlayingBar());
    await flush();
    const writes = [];
    new win.MutationObserver((records) => writes.push(...records)).observe(row(win, 't2'), { attributes: true });

    win.document.body.insertAdjacentHTML('beforeend', '<div class="toast">Saved</div>');
    await flush();

    assert.deepEqual(writes, []);
});

test('the TV layout marks no track', async () => {
    const win = startMusic(detailPage({ kind: 'album' }) + nowPlayingBar(), 'layout-tv');
    await flush();

    assert.deepEqual(playingRows(win), []);
});
