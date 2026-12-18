import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    startFeatures, displayDuration, episodeCode, playerInfo, controlsLayout, sliderPercent, OSD_GROUPS,
    OSD_COMPACT_CLASS, OSD_STACKED_CLASS, OSD_LABEL_CLASS, OSD_HEIGHT_PROPERTY, PLAYER_PAUSED_ATTRIBUTE,
    PLAYER_PAUSED_INFO_ATTRIBUTE,
} from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';
import { createWindow, createApiClient, createFetch, flush } from './helpers.mjs';

const TICKS_PER_MINUTE = 600000000;
const EPISODE = {
    Id: 'e1', Type: 'Episode', Name: 'Low Tide', SeriesName: 'The Long Quiet', ParentIndexNumber: 1, IndexNumber: 3,
    ProductionYear: 2026, RunTimeTicks: 44 * TICKS_PER_MINUTE, OfficialRating: 'TV-14',
    Overview: 'A storm cuts the island off from the mainland.',
};
const MOVIE = { Id: 'm1', Type: 'Movie', Name: 'Lanterns over Varrow', ProductionYear: 2026, RunTimeTicks: 126 * TICKS_PER_MINUTE };
const ITEM_ROUTE = (id) => `GET Items/${id}?userId=u1`;

/**
 * Jellyfin 12.1's player page (apps/legacy/controllers/playback/video/index.html) as the player script fills it:
 * the favourite button carries the playing item's id, the play/pause icon tells whether the video is paused.
 */
function playerPage({ itemId = 'e1', paused = true, endsAt = '&nbsp;&nbsp;&nbsp;&nbsp;Ends at 9:52 PM', extraButton = '' } = {}) {
    const ratingId = itemId ? ` data-id="${itemId}"` : '';
    return `<div id="videoOsdPage" class="page libraryPage">
  <div class="upNextContainer hide"></div>
  <div class="videoOsdBottom videoOsdBottom-maincontrols">
    <div class="osdControls">
      <div class="osdTextContainer osdMainTextContainer"><h3 class="osdTitle"></h3></div>
      <div class="flex flex-direction-row align-items-center" dir="ltr">
        <div class="osdTextContainer startTimeText osdPositionText">0:29</div>
        <div class="sliderContainer flex-grow"><input type="range" class="osdPositionSlider">
          <div class="mdl-slider-background-flex-container"><div class="mdl-slider-background-flex"><div class="mdl-slider-background-flex-inner">
            <div class="mdl-slider-background-upper"></div><div class="mdl-slider-background-lower" style="width: 1.1%;"></div>
          </div></div></div>
        </div>
        <div class="osdTextContainer endTimeText osdDurationText">-43:24</div>
      </div>
      <div class="buttons focuscontainer-x">
        <div dir="ltr">
          <button class="btnRecord autoSize hide"><span class="material-icons fiber_manual_record"></span></button>
          <button class="btnPreviousTrack autoSize hide"><span class="material-icons skip_previous"></span></button>
          <button class="btnPreviousChapter autoSize hide"><span class="material-icons undo"></span></button>
          <button class="btnRewind"><span class="material-icons fast_rewind"></span></button>
          <button class="btnPause autoSize"><span class="material-icons ${paused ? 'play_arrow' : 'pause'}"></span></button>
          <button class="btnFastForward"><span class="material-icons fast_forward"></span></button>
          <button class="btnNextChapter autoSize hide"><span class="material-icons redo"></span></button>
          <button class="btnNextTrack autoSize" aria-label="Next track"><span class="material-icons skip_next"></span></button>
          ${extraButton}
        </div>
        <div class="osdTimeText"><span class="endsAtText">${endsAt}</span></div>
        <button type="button" class="btnUserRating autoSize paper-icon-button-light"${ratingId}><span class="material-icons favorite"></span></button>
        <button class="btnSubtitles autoSize"><span class="material-icons closed_caption"></span></button>
        <button class="btnAudio autoSize"><span class="material-icons audiotrack"></span></button>
        <div class="volumeButtons hide-mouse-idle-tv">
          <button class="buttonMute autoSize"><span class="material-icons volume_up"></span></button>
          <div class="sliderContainer osdVolumeSliderContainer"><input type="range" class="osdVolumeSlider"></div>
        </div>
        <button class="btnVideoOsdSettings autoSize"><span class="material-icons settings"></span></button>
        <button class="btnAirPlay hide autoSize"><span class="material-icons airplay"></span></button>
        <button class="btnPip hide autoSize"><span class="material-icons picture_in_picture_alt"></span></button>
        <button class="btnFullscreen autoSize"><span class="material-icons fullscreen"></span></button>
      </div>
    </div>
  </div>
</div>`;
}

const DEFAULT_ROUTES = { [ITEM_ROUTE('e1')]: EPISODE };

/** The web client showing the player in `layout`, with Jellyfin's event helper and the client script's features started. */
function startPlayer(html = playerPage(), { routes = DEFAULT_ROUTES, layout = 'layout-desktop', events = fakeJellyfinEvents() } = {}) {
    const win = createWindow(html);
    win.document.documentElement.classList.add(layout);
    if (events) {
        win.Events = events;
    }
    const { fetch, calls } = createFetch(routes);
    win.fetch = fetch;
    startFeatures(win, createApiClient(), {});
    return { win, calls };
}

const info = (win) => win.document.querySelector('.ambientdark-player-info');

/** The marks on <html> that 12-player.css reads: paused, and paused with the item's info shown. */
const pausedMarks = (win) => ({
    paused: win.document.documentElement.hasAttribute(PLAYER_PAUSED_ATTRIBUTE),
    info: win.document.documentElement.hasAttribute(PLAYER_PAUSED_INFO_ATTRIBUTE),
});
const NOT_PAUSED = { paused: false, info: false };

/** Jellyfin swaps the play/pause icon's class as the video plays and pauses. */
function showPaused(win, paused) {
    const icon = win.document.querySelector('.btnPause .material-icons');
    icon.classList.toggle('play_arrow', paused);
    icon.classList.toggle('pause', !paused);
}
const textOf = (win, selector) => win.document.querySelector(selector)?.textContent;
const chipTexts = (win) => Array.from(win.document.querySelectorAll('.ambientdark-player-chip:not([hidden])')).map((chip) => chip.textContent);
const groupClasses = (win, id) => Array.from(win.document.querySelector(`.ambientdark-osd-group-${id}`).children).map((child) => child.classList[0]);
const ratingButton = (win) => win.document.querySelector('.btnUserRating');
const layoutOf = (win) => {
    const classes = win.document.querySelector('.ambientdark-osd-buttons').classList;
    return { compact: classes.contains(OSD_COMPACT_CLASS), stacked: classes.contains(OSD_STACKED_CLASS) };
};
const osdHeight = (win) => info(win).style.getPropertyValue(OSD_HEIGHT_PROPERTY);

/*
 * Sizes as a browser would lay the fixture's shown controls out (jsdom lays nothing out). The start group is the
 * volume and the empty end time: 166px; the center group rewind, play and fast forward: 184px; the end group the next
 * track button and five circles: 348px, or 438px with the label, which on its own is 100px wide.
 */
const GAP = 12;
const BUTTON = 48;
const PLAY_BUTTON = 64;
const VOLUME = 154;
const LABEL = 100;
const LABEL_IN_BUTTON = 90;

/** Gives the controls those sizes and returns a function that resizes the bar to `row` px and runs an update. */
function sizeControls(win) {
    const doc = win.document;
    const style = doc.createElement('style');
    style.textContent = `.hide { display: none; } .ambientdark-osd-buttons, .ambientdark-osd-group { column-gap: ${GAP}px; }`;
    doc.head.append(style);
    const buttons = doc.querySelector('.ambientdark-osd-buttons');
    const size = (selector, width, height = BUTTON) => {
        for (const element of doc.querySelectorAll(selector)) {
            Object.defineProperty(element, 'offsetWidth', { get: typeof width === 'function' ? width : () => width, configurable: true });
            Object.defineProperty(element, 'offsetHeight', { value: height, configurable: true });
        }
    };
    size('.ambientdark-osd-group > button', BUTTON);
    size('.btnPause', PLAY_BUTTON, PLAY_BUTTON);
    size('.volumeButtons', VOLUME);
    const next = doc.querySelector('.btnNextTrack');
    const compact = () => buttons.classList.contains(OSD_COMPACT_CLASS);
    size('.btnNextTrack', () => {
        if (next.classList.contains('hide')) {
            return 0;
        }
        return compact() ? BUTTON : BUTTON + LABEL_IN_BUTTON;
    });
    size(`.${OSD_LABEL_CLASS}`, LABEL);
    return (row) => {
        Object.defineProperty(buttons, 'clientWidth', { value: row, configurable: true });
        win.dispatchEvent(new win.Event('resize'));
    };
}

/** Places the controls `height` px above the bottom edge (getBoundingClientRect), as Jellyfin's fixed bar has them. */
function placeControls(win, height, { shown = true } = {}) {
    const windowHeight = 900;
    const rect = (top, bottom) => ({ top, bottom, height: bottom - top });
    const none = rect(0, 0);
    win.document.querySelector('.videoOsdBottom').getBoundingClientRect = () => (shown ? rect(windowHeight - height - 112, windowHeight) : none);
    win.document.querySelector('.osdControls').getBoundingClientRect = () => (shown ? rect(windowHeight - height, windowHeight - 28) : none);
    win.dispatchEvent(new win.Event('resize'));
}

/* ---------- pure helpers ---------- */

test('displayDuration writes a runtime as Jellyfin does on its pages', () => {
    assert.equal(displayDuration(44 * TICKS_PER_MINUTE), '44m');
    assert.equal(displayDuration(126 * TICKS_PER_MINUTE), '2h 6m');
    assert.equal(displayDuration(120 * TICKS_PER_MINUTE), '2h 0m');
    assert.equal(displayDuration(TICKS_PER_MINUTE / 4), '1m', 'Jellyfin never writes 0m');
});

test('episodeCode writes Jellyfin\'s S1:E3, a double episode\'s range, and a special\'s season name', () => {
    assert.equal(episodeCode({ ParentIndexNumber: 1, IndexNumber: 3 }), 'S1:E3');
    assert.equal(episodeCode({ ParentIndexNumber: 2, IndexNumber: 3, IndexNumberEnd: 4 }), 'S2:E3-4');
    assert.equal(episodeCode({ ParentIndexNumber: 0, IndexNumber: 1, SeasonName: 'Specials' }), 'Specials');
    assert.equal(episodeCode({ SeasonName: 'Season 1' }), 'Season 1');
    assert.equal(episodeCode({}), '');
});

test('playerInfo: an episode gets its show as the title, its number and name under it, then year, runtime and rating', () => {
    assert.deepEqual(playerInfo(EPISODE), {
        title: 'The Long Quiet',
        episode: 'S1:E3 · Low Tide',
        chips: ['2026', '44m', 'TV-14'],
        overview: 'A storm cuts the island off from the mainland.',
    });
});

test('playerInfo: a movie has no line under its title, and missing parts are left out', () => {
    assert.deepEqual(playerInfo(MOVIE), { title: 'Lanterns over Varrow', episode: '', chips: ['2026', '2h 6m'], overview: '' });
    assert.deepEqual(playerInfo({ Type: 'Episode', SeriesName: 'The Long Quiet' }), {
        title: 'The Long Quiet', episode: '', chips: [], overview: '',
    });
    assert.deepEqual(playerInfo({ Type: 'Episode', SeriesName: 'The Long Quiet', ParentIndexNumber: 1, IndexNumber: 3 }).episode, 'S1:E3');
});

test('playerInfo: an episode without its show\'s name keeps its own name as the title, its number under it', () => {
    assert.deepEqual(playerInfo({ Type: 'Episode', Name: 'Low Tide', ParentIndexNumber: 1, IndexNumber: 3 }), {
        title: 'Low Tide', episode: 'S1:E3', chips: [], overview: '',
    });
});

test('playerInfo takes the year from the premiere date when there is no production year', () => {
    assert.deepEqual(playerInfo({ Type: 'Episode', Name: 'Pilot', PremiereDate: '1989-09-14T00:00:00.0000000Z' }).chips, ['1989']);
    assert.deepEqual(playerInfo({ Type: 'Movie', Name: 'Undated', PremiereDate: 'unknown' }).chips, []);
});

test('sliderPercent places a value between an input\'s min and max, an empty min and max being 0 and 100', () => {
    assert.equal(sliderPercent('37.5', '', ''), 37.5);
    assert.equal(sliderPercent('30', '20', '60'), 25);
    assert.equal(sliderPercent('80', '0', '50'), 100, 'never past the end');
    assert.equal(sliderPercent('-5', '0', '100'), 0);
    assert.equal(sliderPercent('5', '10', '10'), 0, 'no range');
});

test('controlsLayout keeps the design\'s row while it fits, then drops the label, then puts the transport above the rest', () => {
    const widths = { start: 166, center: 184, end: 348, label: 90 };
    assert.deepEqual(controlsLayout(widths, GAP, 1084), { compact: false, stacked: false });
    assert.deepEqual(controlsLayout(widths, GAP, 1083), { compact: true, stacked: false });
    assert.deepEqual(controlsLayout(widths, GAP, 904), { compact: true, stacked: false });
    assert.deepEqual(controlsLayout(widths, GAP, 903), { compact: false, stacked: true }, 'the label fits beside the volume');
    assert.deepEqual(controlsLayout(widths, GAP, 615), { compact: true, stacked: true });
});

test('controlsLayout gives both sides the wider one\'s width, so the transport stays in the middle', () => {
    const wideStart = { start: 400, center: 184, end: 100, label: 50 };
    assert.deepEqual(controlsLayout(wideStart, GAP, 1008), { compact: false, stacked: false });
    assert.deepEqual(controlsLayout(wideStart, GAP, 1007), { compact: false, stacked: true }, 'dropping the label would not help');
});

/* ---------- the player page ---------- */

test('the controls go into the design\'s three groups, each in its order, Jellyfin\'s hidden ones included', async () => {
    const { win } = startPlayer();
    await flush();

    assert.deepEqual(groupClasses(win, 'start'), ['osdTimeText']);
    assert.deepEqual(groupClasses(win, 'center'), ['btnPreviousChapter', 'btnRewind', 'btnPause', 'btnFastForward', 'btnNextChapter'], 'pairs around play');
    assert.deepEqual(groupClasses(win, 'end'), ['btnPreviousTrack', 'btnNextTrack', 'btnRecord', 'btnUserRating', 'btnSubtitles', 'btnAudio', 'btnVideoOsdSettings', 'btnAirPlay', 'btnPip', 'btnFullscreen']);
    assert.equal(win.document.querySelector('.btnPip').classList.contains('hide'), true, 'Jellyfin still decides what shows');
    assert.equal(win.document.querySelectorAll('.ambientdark-osd-group').length, OSD_GROUPS.length);
});

test('the volume and its mute button stay where Jellyfin put them: moved, emby-slider stops drawing the fill', async () => {
    const win = createWindow(playerPage());
    win.document.documentElement.classList.add('layout-desktop');
    win.fetch = createFetch(DEFAULT_ROUTES).fetch;
    const volume = win.document.querySelector('.volumeButtons');
    const observer = new win.MutationObserver(() => {});
    observer.observe(win.document.body, { childList: true, subtree: true });
    startFeatures(win, createApiClient(), {});
    await flush();

    const moved = observer.takeRecords().flatMap((record) => [...record.removedNodes]);
    assert.equal(moved.some((node) => node === volume || node.contains?.(volume)), false);
    assert.equal(volume.parentElement, win.document.querySelector('.ambientdark-osd-buttons'));
    assert.equal(win.document.querySelector('.buttonMute').parentElement, volume);
});

test('a button the groups don\'t know goes to the end, and the groups are built only once', async () => {
    const { win } = startPlayer(playerPage({ extraButton: '<button class="btnNewThing"><span class="material-icons star"></span></button>' }));
    await flush();
    win.document.querySelector('.osdTitle').textContent = 'changed';
    await flush();

    assert.equal(groupClasses(win, 'end').at(-1), 'btnNewThing');
    assert.equal(win.document.querySelectorAll('.ambientdark-osd-group').length, OSD_GROUPS.length);
});

test('the next track button shows Jellyfin\'s name for it as a label that screen readers skip', async () => {
    const { win } = startPlayer();
    await flush();
    const label = win.document.querySelector(`.btnNextTrack > .${OSD_LABEL_CLASS}`);

    assert.equal(label.textContent, 'Next track');
    assert.equal(label.getAttribute('aria-hidden'), 'true');
    assert.equal(label.nextElementSibling.classList.contains('skip_next'), true, 'the label goes before the icon');

    const unnamed = startPlayer(playerPage().replace(' aria-label="Next track"', ''));
    await flush();
    assert.equal(unnamed.win.document.querySelector(`.${OSD_LABEL_CLASS}`), null);
});

test('the bar keeps the design\'s row where it fits, drops the label where only that fits, else takes two rows', async () => {
    const { win } = startPlayer();
    await flush();
    const resize = sizeControls(win);

    resize(1200);
    assert.deepEqual(layoutOf(win), { compact: false, stacked: false });
    resize(1000);
    assert.deepEqual(layoutOf(win), { compact: true, stacked: false });
    resize(700);
    assert.deepEqual(layoutOf(win), { compact: false, stacked: true }, 'two rows: the label fits beside the volume');
    resize(600);
    assert.deepEqual(layoutOf(win), { compact: true, stacked: true });
});

test('the label comes back only where its own width fits, so the bar never flips back and forth', async () => {
    const { win } = startPlayer();
    await flush();
    const resize = sizeControls(win);

    resize(1090);
    assert.deepEqual(layoutOf(win), { compact: false, stacked: false }, 'shown, it needs 1084px');
    resize(1000);
    resize(1090);
    assert.deepEqual(layoutOf(win), { compact: true, stacked: false }, 'hidden, its own width needs 1104px');
    resize(1104);
    assert.deepEqual(layoutOf(win), { compact: false, stacked: false });
});

test('without a next track (a single video) the bar keeps one row where the label would not have fitted', async () => {
    const { win } = startPlayer();
    await flush();
    win.document.querySelector('.btnNextTrack').classList.add('hide');
    const resize = sizeControls(win);

    resize(1000);
    assert.deepEqual(layoutOf(win), { compact: false, stacked: false });
});

test('the volume counts on the start side while it shows', async () => {
    const wideTime = 400;
    const { win } = startPlayer();
    await flush();
    const resize = sizeControls(win);
    Object.defineProperty(win.document.querySelector('.osdTimeText'), 'offsetWidth', { value: wideTime, configurable: true });

    resize(1200);
    assert.deepEqual(layoutOf(win), { compact: false, stacked: true }, 'the volume and the time need 1340px in one row');
    win.document.querySelector('.volumeButtons').classList.add('hide');
    resize(1200);
    assert.deepEqual(layoutOf(win), { compact: false, stacked: false }, 'the time alone fits beside the transport');
});

test('a bar that is not laid out (the player hidden) keeps its layout', async () => {
    const { win } = startPlayer();
    await flush();
    const resize = sizeControls(win);
    resize(600);

    resize(0);
    assert.deepEqual(layoutOf(win), { compact: true, stacked: true });
});

test('the seek bar\'s fill follows a drag, which Jellyfin draws only once the drag ends', async () => {
    const win = createWindow(playerPage());
    win.document.documentElement.classList.add('layout-desktop');
    win.fetch = createFetch(DEFAULT_ROUTES).fetch;
    const slider = win.document.querySelector('.osdPositionSlider');
    const listeners = { input: 0, pointerdown: 0 };
    const addEventListener = slider.addEventListener.bind(slider);
    slider.addEventListener = (type, ...rest) => {
        listeners[type] = (listeners[type] ?? 0) + 1;
        addEventListener(type, ...rest);
    };
    startFeatures(win, createApiClient(), {});
    await flush();
    win.document.querySelector('.osdTitle').textContent = 'changed';
    await flush();

    slider.value = '37.5';
    slider.dispatchEvent(new win.Event('input'));
    assert.equal(win.document.querySelector('.osdPositionSlider ~ * .mdl-slider-background-lower').style.width, '37.5%');
    assert.deepEqual(listeners, { input: 1, pointerdown: 1 }, 'one of each, however often the page updates');
});

/** Presses the pointer on `slider` and lets it go with `end` on the page's body, as a drag that ends off the slider. */
const press = (win, slider) => slider.dispatchEvent(new win.Event('pointerdown', { bubbles: true }));
const letGo = (win, end = 'pointerup') => win.document.body.dispatchEvent(new win.Event(end, { bubbles: true }));

for (const selector of ['.osdPositionSlider', '.osdVolumeSlider']) {
    test(`${selector} carries Jellyfin's focusable mark while pressed, so Jellyfin's focus code doesn't end the drag`, async () => {
        const { win } = startPlayer();
        await flush();
        const slider = win.document.querySelector(selector);
        assert.equal(slider.classList.contains('focusable'), false, 'not before a press');

        press(win, slider);
        assert.equal(slider.classList.contains('focusable'), true, 'pressed');
        letGo(win);
        assert.equal(slider.classList.contains('focusable'), false, 'let go off the slider');

        press(win, slider);
        letGo(win, 'pointercancel');
        assert.equal(slider.classList.contains('focusable'), false, 'a press the browser cancels ends too');
    });
}

test('a press only takes off the mark it put on: Jellyfin\'s own mark stays, and later presses elsewhere change nothing', async () => {
    const { win } = startPlayer();
    await flush();
    const seek = win.document.querySelector('.osdPositionSlider');
    const volume = win.document.querySelector('.osdVolumeSlider');
    seek.classList.add('focusable');

    press(win, seek);
    letGo(win);
    assert.equal(seek.classList.contains('focusable'), true, 'Jellyfin\'s mark');

    press(win, volume);
    press(win, volume);
    letGo(win);
    volume.classList.add('focusable');
    letGo(win);
    assert.equal(volume.classList.contains('focusable'), true, 'the press had ended, so its listeners were gone');
});

test('a seek bar without Jellyfin\'s fill is left alone', async () => {
    const { win } = startPlayer(playerPage().replace(/<div class="mdl-slider-background-flex-container">[\s\S]*?<\/div><\/div><\/div>/, ''));
    await flush();
    const slider = win.document.querySelector('.osdPositionSlider');

    slider.value = '60';
    assert.doesNotThrow(() => slider.dispatchEvent(new win.Event('input')));
});

/**
 * Jellyfin's event helper as the web client puts it on window.Events (module 44797 of jellyfin-web 12.4): the listeners
 * live on the object itself, in `_callbacks` by event name.
 */
function fakeJellyfinEvents() {
    const listeners = (target, type) => {
        target._callbacks ??= {};
        target._callbacks[type] ??= [];
        return target._callbacks[type];
    };
    return {
        on: (target, type, listener) => {
            listeners(target, type).push(listener);
        },
        off: (target, type, listener) => {
            const list = listeners(target, type);
            list.splice(list.indexOf(listener), 1);
        },
        trigger: (target, type, args = []) => {
            listeners(target, type).slice().forEach((listener) => listener.apply(target, [{ type }, ...args]));
        },
    };
}

/**
 * Jellyfin's player and its Playback Info panel (playerstats.js): the panel is in the page's body, listens to the
 * player's time updates from the moment it opens and draws its rows on each one (`stats.renders`). There is no video
 * element, as in Jellyfin Desktop, whose player draws the picture outside the page.
 */
function addPlaybackInfo(win) {
    const player = { name: 'Video player' };
    const stats = { renders: 0 };
    const panel = win.document.createElement('div');
    panel.className = 'playerStats hide';
    panel.innerHTML = '<div class="playerStats-content"><button class="playerStats-closeButton"></button><div class="playerStats-stats"></div></div>';
    win.document.body.append(panel);
    const render = () => {
        stats.renders += 1;
    };
    return {
        player,
        panel,
        stats,
        open: () => {
            panel.classList.remove('hide');
            win.Events.on(player, 'timeupdate', render);
        },
        close: () => {
            panel.classList.add('hide');
            win.Events.off(player, 'timeupdate', render);
        },
    };
}

test('Playback Info gets one time update on the player it listens to as it opens, so Jellyfin fills it, and again each time it opens', async () => {
    const { win } = startPlayer();
    await flush();
    const info = addPlaybackInfo(win);
    const osd = { updates: 0 };
    win.Events.on(info.player, 'timeupdate', () => {
        osd.updates += 1;
    });
    win.Events.on({ name: 'something else' }, 'pause', () => {});
    await flush();
    assert.equal(osd.updates, 0, 'nothing while no panel is open');

    info.open();
    await flush();
    assert.equal(info.stats.renders, 1);
    win.document.querySelector('.osdTitle').textContent = 'changed';
    await flush();
    assert.equal(info.stats.renders, 1, 'once per opening, however often the page changes');

    info.close();
    await flush();
    info.open();
    await flush();
    assert.equal(info.stats.renders, 2, 'opened again');
});

test('Playback Info is filled while the video plays too, in every layout and without a video element in the page', async () => {
    const { win } = startPlayer(playerPage({ paused: false }), { layout: 'layout-tv' });
    await flush();
    const info = addPlaybackInfo(win);

    info.open();
    await flush();

    assert.equal(info.stats.renders, 1);
    assert.equal(win.document.querySelector('video'), null);
});

test('Playback Info is left alone without Jellyfin\'s event helper', async () => {
    const { win } = startPlayer(playerPage(), { events: null });
    await flush();
    const panel = win.document.createElement('div');
    panel.className = 'playerStats';
    win.document.body.append(panel);

    await assert.doesNotReject(flush());
    assert.equal(win.Events, undefined);
});

test('the wrapped on leaves the listening to Jellyfin: the same arguments, this and result', async () => {
    const calls = [];
    const events = {
        on(...args) {
            calls.push({ self: this, args });
            return 'listening';
        },
        trigger: () => {},
    };
    const { win } = startPlayer(playerPage(), { events });
    const player = {};
    const listener = () => {};

    const result = win.Events.on(player, 'timeupdate', listener, 'more');

    assert.equal(result, 'listening');
    assert.deepEqual(calls[0].args, [player, 'timeupdate', listener, 'more']);
    assert.equal(calls[0].self, events);
});

test('a time update listener that fails while the panel fills is logged and stops nothing', async () => {
    const { win } = startPlayer();
    await flush();
    const logged = [];
    win.console.debug = (...args) => logged.push(args);
    const info = addPlaybackInfo(win);
    win.Events.on(info.player, 'timeupdate', () => {
        throw new Error('listener failed');
    });

    assert.doesNotThrow(() => info.open());
    await flush();

    assert.equal(logged.length, 1);
    assert.match(String(logged[0][0]), /Playback Info not filled/);
});

test('the paused info sits above the controls, however tall they are, and stays while Jellyfin hides them', async () => {
    const { win } = startPlayer();
    await flush();
    assert.equal(osdHeight(win), '', 'jsdom lays nothing out: the CSS guess stands');

    placeControls(win, 128);
    assert.equal(osdHeight(win), '128px');
    placeControls(win, 188);
    assert.equal(osdHeight(win), '188px');

    win.document.querySelector('.videoOsdBottom').classList.add('hide');
    placeControls(win, 128);
    assert.equal(osdHeight(win), '188px', 'Jellyfin hid the controls');
    win.document.querySelector('.videoOsdBottom').classList.remove('hide');
    placeControls(win, 128, { shown: false });
    assert.equal(osdHeight(win), '188px', 'not laid out');
});

test('the paused info shows the playing item once it has loaded, in front of the controls', async () => {
    const { win, calls } = startPlayer();
    assert.equal(info(win).hidden, true, 'hidden while the item loads');
    await flush();

    assert.equal(info(win).hidden, false);
    assert.equal(info(win).nextElementSibling, win.document.querySelector('.videoOsdBottom'));
    assert.equal(textOf(win, '.ambientdark-player-title'), 'The Long Quiet');
    assert.equal(textOf(win, '.ambientdark-player-episode'), 'S1:E3 · Low Tide');
    assert.equal(info(win).firstElementChild.nextElementSibling, win.document.querySelector('.ambientdark-player-episode'), 'under the title');
    assert.deepEqual(chipTexts(win), ['2026', '44m', 'TV-14', 'Ends at 9:52 PM']);
    assert.equal(textOf(win, '.ambientdark-player-overview'), EPISODE.Overview);
    assert.equal(calls.filter(({ key }) => key === ITEM_ROUTE('e1')).length, 1);
    assert.equal(calls.find(({ key }) => key === ITEM_ROUTE('e1')).init.headers.Authorization, 'MediaBrowser Token="tok"');
});

test('a movie\'s info has no line under the title, and empty parts stay hidden', async () => {
    const { win } = startPlayer(playerPage({ itemId: 'm1' }), { routes: { [ITEM_ROUTE('m1')]: MOVIE } });
    await flush();

    assert.equal(win.document.querySelector('.ambientdark-player-episode').hidden, true);
    assert.equal(win.document.querySelector('.ambientdark-player-overview').hidden, true);
    assert.deepEqual(chipTexts(win), ['2026', '2h 6m', 'Ends at 9:52 PM']);
});

test('the end time chip follows Jellyfin\'s text and hides while Jellyfin shows none', async () => {
    const { win } = startPlayer();
    await flush();

    win.document.querySelector('.endsAtText').innerHTML = '&nbsp;&nbsp;&nbsp;&nbsp;Ends at 9:53 PM';
    await flush();
    assert.equal(chipTexts(win).at(-1), 'Ends at 9:53 PM');

    win.document.querySelector('.endsAtText').innerHTML = '';
    await flush();
    assert.deepEqual(chipTexts(win), ['2026', '44m', 'TV-14']);
});

test('a late answer for the previous item is dropped', async () => {
    const next = { ...EPISODE, Id: 'e2', Name: 'High Water' };
    let answerFirst;
    const { win } = startPlayer(playerPage(), { routes: { ...DEFAULT_ROUTES, [ITEM_ROUTE('e2')]: next } });
    const fetchRoute = win.fetch;
    win.fetch = (url, init) => (String(url).includes('Items/e1')
        ? new Promise((resolve) => { answerFirst = () => resolve(fetchRoute(url, init)); })
        : fetchRoute(url, init));
    win.document.body.innerHTML = playerPage();
    await flush();

    ratingButton(win).dataset.id = 'e2';
    ratingButton(win).classList.add('changed');
    await flush();
    answerFirst();
    await flush();

    assert.equal(textOf(win, '.ambientdark-player-episode'), 'S1:E3 · High Water');
});

test('the next item replaces the info and its chips', async () => {
    const next = { ...EPISODE, Id: 'e2', Name: 'High Water', IndexNumber: 4 };
    const { win } = startPlayer(playerPage(), { routes: { ...DEFAULT_ROUTES, [ITEM_ROUTE('e2')]: next } });
    ratingButton(win).dataset.id = 'e2';
    ratingButton(win).classList.add('changed');
    await flush();

    assert.equal(textOf(win, '.ambientdark-player-episode'), 'S1:E4 · High Water');
    assert.deepEqual(chipTexts(win), ['2026', '44m', 'TV-14', 'Ends at 9:52 PM'], 'the old chips are gone');
});

test('no info for an item without an id (live TV can\'t be rated) or when it fails to load', async () => {
    const { win, calls } = startPlayer(playerPage({ itemId: '' }));
    await flush();
    assert.equal(info(win).hidden, true);
    assert.equal(calls.length, 0);

    const failing = startPlayer(playerPage(), { routes: { [ITEM_ROUTE('e1')]: new Error('offline') } });
    await flush();
    assert.equal(info(failing.win).hidden, true);
});

test('the info hides again when the item stops (Jellyfin clears the favourite button)', async () => {
    const { win } = startPlayer();
    await flush();

    ratingButton(win).removeAttribute('data-id');
    ratingButton(win).classList.add('changed');
    await flush();
    assert.equal(info(win).hidden, true);
});

test('an update that finds nothing new writes nothing, so it does not wake the page observer again', async () => {
    const { win } = startPlayer();
    await flush();
    const observer = new win.MutationObserver(() => {});
    observer.observe(win.document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });

    win.dispatchEvent(new win.Event('resize'));

    assert.deepEqual(observer.takeRecords(), []);
});

test('with the controls laid out and placed, an update that finds nothing new writes nothing either', async () => {
    const { win } = startPlayer();
    await flush();
    sizeControls(win)(700);
    placeControls(win, 188);
    const observer = new win.MutationObserver(() => {});
    observer.observe(win.document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });

    win.dispatchEvent(new win.Event('resize'));

    assert.deepEqual(observer.takeRecords(), []);
});

test('the TV layout keeps Jellyfin\'s player as it is', async () => {
    const { win, calls } = startPlayer(playerPage(), { layout: 'layout-tv' });
    await flush();

    assert.equal(win.document.querySelector('.ambientdark-osd-group'), null);
    assert.equal(info(win), null);
    assert.equal(calls.length, 0);
    assert.deepEqual(pausedMarks(win), NOT_PAUSED);
});

test('the player on screen gets the design while Jellyfin keeps an earlier, hidden player page in front of it', async () => {
    const earlier = playerPage().replace('class="page libraryPage"', 'class="page libraryPage hide"');
    const { win } = startPlayer(earlier + playerPage());
    await flush();
    const [hidden, shown] = win.document.querySelectorAll('#videoOsdPage');

    assert.equal(shown.querySelectorAll('.ambientdark-osd-group').length, OSD_GROUPS.length);
    assert.equal(shown.querySelector('.ambientdark-player-info').hidden, false);
    assert.equal(hidden.querySelector('.ambientdark-osd-group'), null, 'the hidden page is left alone');
    assert.deepEqual(pausedMarks(win), { paused: true, info: true });

    shown.classList.add('hide');
    hidden.classList.remove('hide');
    await flush();
    assert.equal(hidden.querySelectorAll('.ambientdark-osd-group').length, OSD_GROUPS.length, 'shown again, it gets the design too');
});

test('<html> carries whether the player shows paused, and whether the item\'s info shows then, for the CSS', async () => {
    const { win } = startPlayer();
    assert.deepEqual(pausedMarks(win), { paused: true, info: false }, 'no info while the item loads');
    await flush();
    assert.deepEqual(pausedMarks(win), { paused: true, info: true });

    showPaused(win, false);
    await flush();
    assert.deepEqual(pausedMarks(win), NOT_PAUSED);

    showPaused(win, true);
    await flush();
    assert.deepEqual(pausedMarks(win), { paused: true, info: true });
});

test('paused without the item\'s info (live TV) marks only the pause', async () => {
    const { win } = startPlayer(playerPage({ itemId: '' }));
    await flush();

    assert.deepEqual(pausedMarks(win), { paused: true, info: false });
});

test('the paused marks go while Jellyfin hides the player and once it takes the player away', async () => {
    const { win } = startPlayer();
    await flush();
    const page = win.document.querySelector('#videoOsdPage');

    page.classList.add('hide');
    await flush();
    assert.deepEqual(pausedMarks(win), NOT_PAUSED);

    page.classList.remove('hide');
    await flush();
    assert.deepEqual(pausedMarks(win), { paused: true, info: true });

    page.remove();
    await flush();
    assert.deepEqual(pausedMarks(win), NOT_PAUSED);
});

test('unchanged paused marks are not written again', async () => {
    const { win } = startPlayer();
    await flush();
    const observer = new win.MutationObserver(() => {});
    observer.observe(win.document.documentElement, { attributes: true });

    win.dispatchEvent(new win.Event('resize'));
    showPaused(win, true);
    await flush();

    assert.deepEqual(observer.takeRecords(), []);
});

test('the mobile layout gets the player design too', async () => {
    const { win } = startPlayer(playerPage(), { layout: 'layout-mobile' });
    await flush();

    assert.equal(win.document.querySelectorAll('.ambientdark-osd-group').length, OSD_GROUPS.length);
    assert.equal(info(win).hidden, false);
});
