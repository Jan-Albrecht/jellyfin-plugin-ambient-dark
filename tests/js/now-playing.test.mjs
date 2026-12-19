import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    startFeatures, NOW_PLAYING_ARRANGED_CLASS, NOW_PLAYING_SEEK_CLASS, NOW_PLAYING_TIME_CLASS, NOW_PLAYING_VOLUME_CLASS,
} from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';
import { createWindow, createApiClient, createFetch, flush } from './helpers.mjs';

/** The parts emby-slider adds after its input: the track with the fill (the lower part), and the hover bubble. */
const SLIDER_PARTS = '<div class="mdl-slider-background-flex-container"><div class="mdl-slider-background-flex"><div class="mdl-slider-background-flex-inner">'
    + '<div class="mdl-slider-background-upper"></div><div class="mdl-slider-background-lower"></div></div></div></div>'
    + '<div class="sliderBubbleTrack"><div class="sliderBubble hide"></div></div>';

/**
 * Jellyfin 12.4's now-playing bar (components/nowPlayingBar/nowPlayingBar.js) in the page's footer, as the desktop
 * layout builds it while a track plays: its time written as "1:47 / 4:18" (41% played), the favourite button filled in,
 * the volume at 70%.
 */
function nowPlayingBar({ time = '1:47 / 4:18', volume = true } = {}) {
    const volumeParts = volume
        ? `<button is="paper-icon-button-light" class="muteButton mediaButton" title="Mute"><span class="material-icons volume_up"></span></button>
      <div class="sliderContainer nowPlayingBarVolumeSliderContainer" style="width:9em;vertical-align:middle;display:inline-flex;">
        <input type="range" class="slider-medium-thumb nowPlayingBarVolumeSlider" value="70">${SLIDER_PARTS}
      </div>`
        : '';
    return `<div class="appfooter">
  <div class="nowPlayingBar">
    <div class="nowPlayingBarTop">
      <div class="nowPlayingBarPositionContainer sliderContainer" dir="ltr">
        <input type="range" class="slider-medium-thumb nowPlayingBarPositionSlider" value="41">${SLIDER_PARTS}
      </div>
      <div class="nowPlayingBarInfoContainer">
        <div class="nowPlayingImage"></div>
        <div class="nowPlayingBarText"><div><a>Low Tide Static</a></div><div class="nowPlayingBarSecondaryText"><a>Marrow Coast</a></div></div>
      </div>
      <div class="nowPlayingBarCenter" dir="ltr">
        <button class="previousTrackButton mediaButton"><span class="material-icons skip_previous"></span></button>
        <button class="playPauseButton mediaButton"><span class="material-icons pause"></span></button>
        <button class="stopButton mediaButton"><span class="material-icons stop"></span></button>
        <button class="nextTrackButton mediaButton"><span class="material-icons skip_next"></span></button>
        <div class="nowPlayingBarCurrentTime">${time}</div>
      </div>
      <div class="nowPlayingBarRight">
        ${volumeParts}
        <button class="btnAirPlay mediaButton hide"><span class="material-icons airplay"></span></button>
        <button class="openLyricsButton mediaButton hide"><span class="material-icons lyrics"></span></button>
        <button class="toggleRepeatButton mediaButton"><span class="material-icons repeat"></span></button>
        <button class="btnShuffleQueue mediaButton"><span class="material-icons shuffle"></span></button>
        <div class="nowPlayingBarUserDataButtons">
          <button is="emby-ratingbutton" type="button" class="mediaButton paper-icon-button-light" data-id="a1" data-isfavorite="true"><span class="material-icons favorite"></span></button>
        </div>
        <button class="playPauseButton mediaButton"><span class="material-icons pause"></span></button>
        <button class="btnToggleContextMenu mediaButton"><span class="material-icons more_vert"></span></button>
      </div>
    </div>
  </div>
</div>`;
}

/** The web client in `layout` with the client script's features started on `html`. */
function startBar(html = nowPlayingBar(), layout = 'layout-desktop') {
    const win = createWindow(html);
    win.document.documentElement.classList.add(layout);
    win.fetch = createFetch({}).fetch;
    startFeatures(win, createApiClient(), {});
    return win;
}

const bar = (win) => win.document.querySelector('.nowPlayingBar');
/** The classes of the first class-carrying element of each of `element`'s children, for comparing their order. */
const classesOf = (element) => [...element.children].map((child) => child.classList[0]);
const times = (win) => [...win.document.querySelectorAll(`.${NOW_PLAYING_TIME_CLASS}`)].map((time) => time.textContent);

test('the now-playing bar gets shuffle and repeat around the transport and a seek row under it', async () => {
    const win = startBar();
    await flush();

    const center = win.document.querySelector('.nowPlayingBarCenter');
    assert.deepEqual(classesOf(center), [
        'btnShuffleQueue', 'previousTrackButton', 'playPauseButton', 'stopButton', 'nextTrackButton', 'toggleRepeatButton', 'nowPlayingBarCurrentTime',
    ]);
    const seek = center.nextElementSibling;
    assert.ok(seek.classList.contains(NOW_PLAYING_SEEK_CLASS));
    assert.deepEqual(classesOf(seek), [NOW_PLAYING_TIME_CLASS, 'nowPlayingBarPositionContainer', NOW_PLAYING_TIME_CLASS]);
    assert.ok(bar(win).classList.contains(NOW_PLAYING_ARRANGED_CLASS));
});

test('the now-playing bar\'s favourite button goes next to the track\'s name, mute and volume into one pill', async () => {
    const win = startBar();
    await flush();

    assert.deepEqual(classesOf(win.document.querySelector('.nowPlayingBarInfoContainer')), [
        'nowPlayingImage', 'nowPlayingBarText', 'nowPlayingBarUserDataButtons',
    ]);
    const right = win.document.querySelector('.nowPlayingBarRight');
    assert.equal(right.firstElementChild.className, NOW_PLAYING_VOLUME_CLASS, 'where the mute button was');
    assert.deepEqual(classesOf(right.firstElementChild), ['muteButton', 'sliderContainer']);
    assert.deepEqual(classesOf(right).slice(1), ['btnAirPlay', 'openLyricsButton', 'playPauseButton', 'btnToggleContextMenu']);
});

test('the now-playing bar shows Jellyfin\'s time split into the time played and the length, and follows it', async () => {
    const win = startBar();
    await flush();
    assert.deepEqual(times(win), ['1:47', '4:18']);

    win.document.querySelector('.nowPlayingBarCurrentTime').innerHTML = '1:48 / 4:18';
    await flush();
    assert.deepEqual(times(win), ['1:48', '4:18']);

    win.document.querySelector('.nowPlayingBarCurrentTime').innerHTML = '--:--';
    await flush();
    assert.deepEqual(times(win), ['--:--', ''], 'no position yet: no length either');
});

test('an unchanged time is not written again', async () => {
    const win = startBar();
    await flush();
    const [played] = win.document.querySelectorAll(`.${NOW_PLAYING_TIME_CLASS}`);
    const text = played.firstChild;

    win.document.querySelector('.nowPlayingBarCurrentTime').innerHTML = '1:47 / 4:18';
    await flush();

    assert.equal(played.firstChild, text);
});

/* ---------- the sliders' fill ---------- */

const fillOf = (win, slider) => win.document.querySelector(`${slider}`).parentElement.querySelector('.mdl-slider-background-lower').style.width;
/** Jellyfin's update of the bar while a track plays: the seek slider's value, then the time written anew. */
const play = (win, percent, time) => {
    win.document.querySelector('.nowPlayingBarPositionSlider').value = String(percent);
    win.document.querySelector('.nowPlayingBarCurrentTime').innerHTML = time;
};

test('the moved seek and volume sliders show their fill, which emby-slider stops drawing once moved', async () => {
    const win = startBar();
    await flush();

    assert.equal(fillOf(win, '.nowPlayingBarPositionSlider'), '41%');
    assert.equal(fillOf(win, '.nowPlayingBarVolumeSlider'), '70%');
});

test('the seek slider\'s fill follows the track as Jellyfin writes the time', async () => {
    const win = startBar();
    await flush();

    play(win, 60, '2:35 / 4:18');
    await flush();

    assert.equal(fillOf(win, '.nowPlayingBarPositionSlider'), '60%');
});

test('a drag on the bar\'s sliders moves their fill with it', async () => {
    const win = startBar();
    await flush();
    for (const [selector, value] of [['.nowPlayingBarPositionSlider', '15'], ['.nowPlayingBarVolumeSlider', '25']]) {
        const slider = win.document.querySelector(selector);
        slider.value = value;
        slider.dispatchEvent(new win.Event('input'));

        assert.equal(fillOf(win, selector), `${value}%`);
    }
});

test('the now-playing bar is arranged once, however often it changes', async () => {
    const win = startBar();
    await flush();

    bar(win).classList.add('nowPlayingBar-hidden');
    win.document.querySelector('.nowPlayingBarCurrentTime').innerHTML = '2:00 / 4:18';
    await flush();

    assert.equal(win.document.querySelectorAll(`.${NOW_PLAYING_SEEK_CLASS}`).length, 1);
    assert.equal(win.document.querySelectorAll(`.${NOW_PLAYING_VOLUME_CLASS}`).length, 1);
    assert.equal(win.document.querySelector('.nowPlayingBarCenter').firstElementChild.classList[0], 'btnShuffleQueue');
});

test('a now-playing bar Jellyfin adds later, at the first track played, is arranged too', async () => {
    const win = startBar('<div class="appfooter"></div>');
    await flush();

    win.document.querySelector('.appfooter').outerHTML = nowPlayingBar({ time: '0:05 / 3:31' });
    await flush();

    assert.ok(bar(win).classList.contains(NOW_PLAYING_ARRANGED_CLASS));
    assert.deepEqual(times(win), ['0:05', '3:31']);
});

test('a now-playing bar without a volume (a remote player) gets no pill, the rest is arranged', async () => {
    const win = startBar(nowPlayingBar({ volume: false }));
    await flush();

    assert.equal(win.document.querySelector(`.${NOW_PLAYING_VOLUME_CLASS}`), null);
    assert.ok(bar(win).classList.contains(NOW_PLAYING_ARRANGED_CLASS));
});

test('a now-playing bar without its seek slider is left in Jellyfin\'s order', async () => {
    const win = startBar(nowPlayingBar().replace(/<div class="nowPlayingBarPositionContainer[\s\S]*?<\/div>/, ''));
    await flush();

    assert.equal(bar(win).classList.contains(NOW_PLAYING_ARRANGED_CLASS), false);
    assert.equal(win.document.querySelector(`.${NOW_PLAYING_SEEK_CLASS}`), null);
    assert.equal(win.document.querySelector('.nowPlayingBarRight .btnShuffleQueue') !== null, true);
});

test('the TV layout keeps Jellyfin\'s now-playing bar', async () => {
    const win = startBar(nowPlayingBar(), 'layout-tv');
    await flush();

    assert.equal(bar(win).classList.contains(NOW_PLAYING_ARRANGED_CLASS), false);
    assert.equal(win.document.querySelector(`.${NOW_PLAYING_SEEK_CLASS}`), null);
});
