import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    startFeatures, isMoviePage, tabsWithContent, chooseTab, tagsLabel, PANEL_LABEL_ATTRIBUTE,
} from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';
import { createWindow, createApiClient, flush } from './helpers.mjs';

/** Jellyfin renders one block per kind into .itemDetailsGroup: authors, creators, directors, writers, studios, genres. */
function detailsGroup({ director, genres }) {
    const group = (label, name) => `<div class="detailsGroupItem"><p class="label">${label}</p><div><a href="#">${name}</a></div></div>`;
    const blocks = ['', '', director ? group('Director', 'Yuen Woo-ping') : '', '', '', genres ? group('Genres', 'Action') : ''];
    return blocks.map((block) => `<div>${block}</div>`).join('');
}

/** The parts of Jellyfin 12.1's detail page the panel uses (src/apps/legacy/controllers/itemDetails/index.html). */
function detailPage(options = {}) {
    const { movie = true, episode = false, tracks = true, director = true, genres = true, tags = true, links = true } = options;
    const hidden = (shown) => (shown ? '' : ' hide');
    return `<div class="page itemDetailPage">
        <div class="detailPageWrapperContainer"><div class="detailPagePrimaryContainer">
            <div class="detailImageContainer hide-mobile"></div>
            <div class="detailRibbon"><div class="infoWrapper">
                <div class="nameContainer">${episode ? '<h1 class="parentName">The Show</h1>' : ''}<h1 class="itemName">Blades</h1></div>
                <div class="itemMiscInfo itemMiscInfo-primary"><div class="mediaInfoItem">2026</div>${movie ? '<div class="endsAt mediaInfoItem">Ends at 9:59 PM</div>' : ''}</div>
            </div><div class="mainDetailButtons"></div></div>
            <div class="detailPagePrimaryContent"><div class="detailSection">
                <form class="trackSelections${hidden(tracks)}"><div class="selectContainer"><select class="selectAudio"></select></div></form>
                <div class="detailSectionContent">
                    <p class="overview">An empire is coming apart.</p>
                    <div class="itemTags${hidden(tags)}">${tags ? 'Tags: <a href="#">wuxia</a>, <a href="#">epic</a>' : ''}</div>
                    <div class="itemExternalLinks${hidden(links)}">${links ? '<a href="#">IMDb</a>, <a href="#">TMDB</a>' : ''}</div>
                </div>
                <div class="itemDetailsGroup">${detailsGroup({ director, genres })}</div>
            </div></div>
        </div></div>
    </div>`;
}

function pageElement(html) {
    return createWindow(html).document.querySelector('.itemDetailPage');
}

/** The web client in the desktop layout showing `html`, with the client script's features started after `prepare`. */
function startDetailPage(html, layout = 'layout-desktop', prepare = () => {}) {
    const win = createWindow(html);
    win.document.documentElement.classList.add(layout);
    win.ApiClient = createApiClient();
    prepare(win);
    startFeatures(win, win.ApiClient, {});
    return win;
}

const panelOf = (win) => win.document.querySelector('.ambientdark-detail-panel');
const panelBody = (win) => win.document.querySelector('.ambientdark-detail-body');

/**
 * jsdom lays nothing out: the panel body reports `heights[tab]` for the tab the panel shows. Returns the flex-shrink
 * values the body had while it was measured.
 */
function stubTabHeights(win, heights) {
    const panel = panelOf(win);
    const shrinkWhileMeasured = [];
    panelBody(win).getBoundingClientRect = () => {
        shrinkWhileMeasured.push(panelBody(win).style.flexShrink);
        return { height: heights[panel.dataset.tab] };
    };
    return shrinkWhileMeasured;
}
const tabButton = (win, id) => win.document.querySelector(`.ambientdark-detail-tab[data-tab="${id}"]`);
const visibleTabs = (win) => Array.from(win.document.querySelectorAll('.ambientdark-detail-tab')).filter((tab) => !tab.hidden).map((tab) => tab.dataset.tab);

/* ---------- pure helpers ---------- */

test('isMoviePage: a detail page with an end time and no series name above the title', () => {
    assert.equal(isMoviePage(pageElement(detailPage())), true);
    assert.equal(isMoviePage(pageElement(detailPage({ episode: true }))), false);
    assert.equal(isMoviePage(pageElement(detailPage({ movie: false }))), false);
});

test('tabsWithContent: every tab while Jellyfin fills all parts', () => {
    assert.deepEqual(tabsWithContent(pageElement(detailPage())), ['playback', 'credits', 'info']);
});

test('tabsWithContent: Playback needs the track pickers, Credits a name before the genres', () => {
    assert.deepEqual(tabsWithContent(pageElement(detailPage({ tracks: false }))), ['credits', 'info']);
    assert.deepEqual(tabsWithContent(pageElement(detailPage({ director: false }))), ['playback', 'info']);
});

test('tabsWithContent: Info shows the genres, the tags or the links, whichever there is', () => {
    const only = (part) => detailPage({ genres: part === 'genres', tags: part === 'tags', links: part === 'links' });

    for (const part of ['genres', 'tags', 'links']) {
        assert.deepEqual(tabsWithContent(pageElement(only(part))), ['playback', 'credits', 'info'], part);
    }
    assert.deepEqual(tabsWithContent(pageElement(only('none'))), ['playback', 'credits']);
});

test('tabsWithContent: no credits or info before Jellyfin has rendered the details group', () => {
    const page = pageElement(detailPage({ tags: false, links: false }));
    page.querySelector('.itemDetailsGroup').innerHTML = '';

    assert.deepEqual(tabsWithContent(page), ['playback']);
});

test('chooseTab keeps the chosen tab while it has content, else takes the first that has', () => {
    assert.equal(chooseTab('info', ['playback', 'info']), 'info');
    assert.equal(chooseTab('credits', ['playback', 'info']), 'playback');
    assert.equal(chooseTab(undefined, ['credits']), 'credits');
    assert.equal(chooseTab('info', []), null);
});

test('tagsLabel takes Jellyfin\'s translated label without the colon', () => {
    assert.equal(tagsLabel('Tags: '), 'Tags');
    assert.equal(tagsLabel(' Schlagwörter:'), 'Schlagwörter');
    assert.equal(tagsLabel('标签：'), '标签');
    assert.equal(tagsLabel(''), 'Tags');
    assert.equal(tagsLabel(undefined), 'Tags');
});

/* ---------- the panel on the page ---------- */

test('a movie page gets one panel with the three tabs and Jellyfin\'s parts in order', async () => {
    const win = startDetailPage(detailPage());
    await flush();

    const panel = panelOf(win);
    assert.equal(win.document.querySelectorAll('.ambientdark-detail-panel').length, 1);
    assert.equal(panel.parentElement.className, 'detailPagePrimaryContainer');
    assert.deepEqual(Array.from(panel.querySelectorAll('[role="tab"]'), (tab) => tab.textContent), ['Playback', 'Credits', 'Info']);
    const parts = Array.from(panel.querySelector('.ambientdark-detail-body').children, (part) => part.classList[0]);
    assert.deepEqual(parts, ['trackSelections', 'itemDetailsGroup', 'itemTags', 'itemExternalLinks']);
});

test('the first tab with content is chosen and wired to the panel body', async () => {
    const win = startDetailPage(detailPage({ tracks: false }));
    await flush();

    const panel = panelOf(win);
    const body = panel.querySelector('[role="tabpanel"]');
    assert.equal(panel.dataset.tab, 'credits');
    assert.equal(tabButton(win, 'credits').getAttribute('aria-selected'), 'true');
    assert.equal(tabButton(win, 'info').getAttribute('aria-selected'), 'false');
    assert.equal(body.getAttribute('aria-labelledby'), tabButton(win, 'credits').id);
    assert.equal(tabButton(win, 'credits').getAttribute('aria-controls'), body.id);
    assert.deepEqual(visibleTabs(win), ['credits', 'info']);
});

test('clicking a tab shows it', async () => {
    const win = startDetailPage(detailPage());
    await flush();

    tabButton(win, 'info').click();

    assert.equal(panelOf(win).dataset.tab, 'info');
    assert.equal(tabButton(win, 'info').getAttribute('aria-selected'), 'true');
    assert.equal(tabButton(win, 'playback').getAttribute('aria-selected'), 'false');
});

test('a chosen tab comes back after Jellyfin re-renders its content', async () => {
    const win = startDetailPage(detailPage({ tags: false, links: false }));
    await flush();
    tabButton(win, 'info').click();
    const group = win.document.querySelector('.itemDetailsGroup');

    group.innerHTML = '';
    await flush();
    assert.equal(panelOf(win).dataset.tab, 'playback');
    assert.deepEqual(visibleTabs(win), ['playback']);

    group.innerHTML = detailsGroup({ director: true, genres: true });
    await flush();
    assert.equal(panelOf(win).dataset.tab, 'info');
    assert.equal(win.document.querySelectorAll('.ambientdark-detail-panel').length, 1);
});

test('the panel hides while none of its parts has content', async () => {
    const win = startDetailPage(detailPage({ tracks: false, director: false, genres: false, tags: false, links: false }));
    await flush();

    assert.equal(panelOf(win).hidden, true);
});

test('the panel body takes the height of its tallest tab, measured unshrunk, and still shows the chosen tab', async () => {
    const win = startDetailPage(detailPage());
    await flush();
    const shrinkWhileMeasured = stubTabHeights(win, { playback: 180, credits: 96, info: 240.2 });

    win.dispatchEvent(new win.Event('resize'));

    assert.equal(panelBody(win).style.height, '241px');
    assert.deepEqual(shrinkWhileMeasured, ['0', '0', '0']);
    assert.equal(panelBody(win).style.flexShrink, '');
    assert.equal(panelOf(win).dataset.tab, 'playback');
    assert.equal(tabButton(win, 'playback').getAttribute('aria-selected'), 'true');
});

test('only tabs with content count, and the height goes when the panel hides', async () => {
    const win = startDetailPage(detailPage({ director: false, genres: false, tags: false, links: false }));
    await flush();
    stubTabHeights(win, { playback: 150, credits: 500, info: 500 });

    win.dispatchEvent(new win.Event('resize'));
    assert.equal(panelBody(win).style.height, '150px');

    win.document.querySelector('.trackSelections').classList.add('hide');
    await flush();
    assert.equal(panelOf(win).hidden, true);
    assert.equal(panelBody(win).style.height, '');
});

test('the panel is measured again once the fonts have loaded', async () => {
    const fonts = { listeners: [], addEventListener(type, listener) { this.listeners.push({ type, listener }); } };
    const win = startDetailPage(detailPage(), 'layout-desktop', (w) => Object.defineProperty(w.document, 'fonts', { value: fonts }));
    await flush();
    stubTabHeights(win, { playback: 210, credits: 120, info: 90 });

    fonts.listeners.filter(({ type }) => type === 'loadingdone').forEach(({ listener }) => listener());

    assert.equal(panelBody(win).style.height, '210px');
});

test('the tags carry Jellyfin\'s label for the CSS', async () => {
    const win = startDetailPage(detailPage());
    await flush();

    assert.equal(win.document.querySelector('.itemTags').getAttribute(PANEL_LABEL_ATTRIBUTE), 'Tags');
});

test('the panel waits until the page shows it is a movie', async () => {
    const win = startDetailPage(detailPage({ movie: false }));
    await flush();
    assert.equal(panelOf(win), null);

    win.document.querySelector('.itemMiscInfo-primary').insertAdjacentHTML('beforeend', '<div class="endsAt mediaInfoItem">Ends at 9:59 PM</div>');
    await flush();

    assert.notEqual(panelOf(win), null);
});

test('a movie page in the mobile layout gets the panel too', async () => {
    const win = startDetailPage(detailPage(), 'layout-mobile');
    await flush();

    assert.notEqual(panelOf(win), null);
    assert.deepEqual(visibleTabs(win), ['playback', 'credits', 'info']);
});

test('no panel on an episode page, in the TV layout, or without the page\'s container', async () => {
    const pages = [
        startDetailPage(detailPage({ episode: true })),
        startDetailPage(detailPage(), 'layout-tv'),
        startDetailPage(detailPage().replace('detailPagePrimaryContainer', 'somethingElse')),
    ];
    await flush();

    for (const win of pages) {
        assert.equal(panelOf(win), null);
        assert.notEqual(win.document.querySelector('.detailSection > .trackSelections'), null);
    }
});
