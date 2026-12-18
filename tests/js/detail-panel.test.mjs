import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    startFeatures, detailPageKind, tabsWithContent, chooseTab, isCutOff, tagsLabel, PANEL_LABEL_ATTRIBUTE, PAGE_KIND_ATTRIBUTE,
} from '../../src/Jellyfin.Plugin.AmbientDark/Resources/js/ambient-dark.js';
import { createWindow, createApiClient, flush, STRINGS } from './helpers.mjs';
import { detailPage, detailsGroup } from './detail-page-fixtures.mjs';

function pageElement(html) {
    return createWindow(html).document.querySelector('.itemDetailPage');
}

/**
 * The web client in the desktop layout showing `html`, with the client script's features started after `prepare`,
 * with the texts in `strings`.
 */
function startDetailPage(html, layout = 'layout-desktop', prepare = () => {}, strings = STRINGS) {
    const win = createWindow(html);
    win.document.documentElement.classList.add(layout);
    win.ApiClient = createApiClient();
    prepare(win);
    startFeatures(win, win.ApiClient, {}, strings);
    return win;
}

const panelOf = (win) => win.document.querySelector('.ambientdark-detail-panel');
const pageKindOf = (win) => win.document.querySelector('.itemDetailPage').getAttribute(PAGE_KIND_ATTRIBUTE);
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
/** jsdom lays nothing out: the overview reports these heights, its full one and the one its clamp shows. */
function stubOverviewHeights(win, full, shown) {
    const overview = win.document.querySelector('.overview');
    Object.defineProperty(overview, 'scrollHeight', { configurable: true, value: full });
    Object.defineProperty(overview, 'offsetHeight', { configurable: true, value: shown });
}
/** jsdom lays nothing out: the overview reports the heights of a text that fits and counts how often it is measured. */
function countOverviewMeasures(win) {
    const overview = win.document.querySelector('.overview');
    const count = { value: 0 };
    const fullHeight = () => {
        count.value += 1;
        return 180;
    };
    Object.defineProperty(overview, 'scrollHeight', { configurable: true, get: fullHeight });
    Object.defineProperty(overview, 'offsetHeight', { configurable: true, value: 180 });
    return count;
}
/** A change somewhere else in the web client, outside every page. */
const changeElsewhere = (win) => win.document.body.insertAdjacentHTML('beforeend', '<div class="toast">Saved</div>');
const expandLinkHidden = (win) => win.document.querySelector('.overview-expand').classList.contains('hide');
const tabBar = (win) => win.document.querySelector('.ambientdark-detail-tabs');
const tabButton = (win, id) => win.document.querySelector(`.ambientdark-detail-tab[data-tab="${id}"]`);
const visibleTabs = (win) => Array.from(win.document.querySelectorAll('.ambientdark-detail-tab')).filter((tab) => !tab.hidden).map((tab) => tab.dataset.tab);

/* ---------- pure helpers ---------- */

test('detailPageKind tells a movie, a series, a season and an episode page by what Jellyfin shows on them', () => {
    assert.equal(detailPageKind(pageElement(detailPage())), 'movie');
    assert.equal(detailPageKind(pageElement(detailPage({ kind: 'series' }))), 'series');
    assert.equal(detailPageKind(pageElement(detailPage({ kind: 'season' }))), 'season');
    assert.equal(detailPageKind(pageElement(detailPage({ kind: 'episode' }))), 'episode');
    assert.equal(detailPageKind(pageElement(detailPage({ kind: 'episode', endsAt: false }))), 'episode');
});

test('detailPageKind: no kind for a page Jellyfin has not filled in yet', () => {
    assert.equal(detailPageKind(pageElement(detailPage({ endsAt: false }))), null);
});

test('detailPageKind: an episode without a season link above its name keeps Jellyfin\'s page', () => {
    const page = pageElement(detailPage({ kind: 'episode' }));
    page.querySelector('.subtitle bdi').innerHTML = 'Pilot';

    assert.equal(detailPageKind(page), null);
});

test('detailPageKind: a season page needs both its padded episode list and the series link', () => {
    const page = pageElement(detailPage({ kind: 'season' }));
    page.querySelector('.parentName').innerHTML = 'The Show';

    assert.equal(detailPageKind(page), null);
});

test('tabsWithContent: every tab a movie has while Jellyfin fills all parts', () => {
    assert.deepEqual(tabsWithContent(pageElement(detailPage())), ['playback', 'credits', 'info']);
});

test('tabsWithContent: Next up once Jellyfin shows a series\' next episode, before the others', () => {
    assert.deepEqual(tabsWithContent(pageElement(detailPage({ kind: 'series', nextUp: true }))), ['next-up', 'credits', 'info']);
    assert.deepEqual(tabsWithContent(pageElement(detailPage({ kind: 'series' }))), ['credits', 'info']);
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

test('isCutOff: a clamped text is cut off when its full height exceeds the shown one by more than rounding', () => {
    assert.equal(isCutOff(140, 120), true);
    assert.equal(isCutOff(122.5, 120), true);
    assert.equal(isCutOff(122, 120), false);
    assert.equal(isCutOff(120, 120), false);
    assert.equal(isCutOff(0, 0), false);
});

test('chooseTab keeps the chosen tab while it has content, else takes the first that has', () => {
    assert.equal(chooseTab('info', ['playback', 'info']), 'info');
    assert.equal(chooseTab('credits', ['playback', 'info']), 'playback');
    assert.equal(chooseTab(undefined, ['credits']), 'credits');
    assert.equal(chooseTab('info', []), null);
});

test('tagsLabel takes Jellyfin\'s translated label without the colon, else the fallback', () => {
    assert.equal(tagsLabel('Tags: ', 'Markierungen'), 'Tags');
    assert.equal(tagsLabel(' Schlagwörter:', 'Tags'), 'Schlagwörter');
    assert.equal(tagsLabel('标签：', 'Tags'), '标签');
    assert.equal(tagsLabel('', 'Markierungen'), 'Markierungen');
    assert.equal(tagsLabel(undefined, 'Tags'), 'Tags');
});

/* ---------- the panel on the page ---------- */

test('a movie page gets one panel with its three tabs and Jellyfin\'s parts in order', async () => {
    const win = startDetailPage(detailPage());
    await flush();

    const panel = panelOf(win);
    assert.equal(win.document.querySelectorAll('.ambientdark-detail-panel').length, 1);
    assert.equal(panel.parentElement.className, 'detailPagePrimaryContainer');
    assert.deepEqual(Array.from(panel.querySelectorAll('[role="tab"]'), (tab) => tab.textContent), ['Next up', 'Playback', 'Credits', 'Info']);
    assert.deepEqual(visibleTabs(win), ['playback', 'credits', 'info']);
    const parts = Array.from(panel.querySelector('.ambientdark-detail-body').children, (part) => part.classList[0]);
    assert.deepEqual(parts, ['nextUpSection', 'trackSelections', 'itemDetailsGroup', 'itemTags', 'itemExternalLinks']);
});

test('a series page gets the panel with Next up first, and its seasons stay out of it', async () => {
    const win = startDetailPage(detailPage({ kind: 'series', nextUp: true }));
    await flush();

    const panel = panelOf(win);
    assert.deepEqual(visibleTabs(win), ['next-up', 'credits', 'info']);
    assert.equal(panel.dataset.tab, 'next-up');
    assert.equal(panel.querySelector('.nextUpSection .card[data-type="Episode"]') !== null, true);
    assert.equal(win.document.querySelector('#listChildrenCollapsible').closest('.ambientdark-detail-panel'), null);
});

test('a series\' next episode, found after the page is shown, becomes the tab shown unless one was chosen', async () => {
    const pages = [startDetailPage(detailPage({ kind: 'series' })), startDetailPage(detailPage({ kind: 'series' }))];
    await flush();
    tabButton(pages[1], 'info').click();

    for (const win of pages) {
        assert.deepEqual(visibleTabs(win), ['credits', 'info']);
        win.document.querySelector('.nextUpSection').classList.remove('hide');
    }
    await flush();

    assert.equal(panelOf(pages[0]).dataset.tab, 'next-up');
    assert.equal(panelOf(pages[1]).dataset.tab, 'info');
    assert.deepEqual(visibleTabs(pages[1]), ['next-up', 'credits', 'info']);
});

test('a season page gets the panel with Credits and Info, and its episodes stay out of it', async () => {
    const win = startDetailPage(detailPage({ kind: 'season' }));
    await flush();

    assert.deepEqual(visibleTabs(win), ['credits', 'info']);
    assert.equal(panelOf(win).dataset.tab, 'credits');
    assert.equal(win.document.querySelector('#listChildrenCollapsible').closest('.ambientdark-detail-panel'), null);
});

test('an episode page gets the panel with Playback, Credits and Info', async () => {
    const win = startDetailPage(detailPage({ kind: 'episode' }));
    await flush();

    assert.deepEqual(visibleTabs(win), ['playback', 'credits', 'info']);
    assert.equal(panelOf(win).dataset.tab, 'playback');
    assert.notEqual(panelOf(win).querySelector('.trackSelections'), null);
});

test('the tab bar shows while two or more tabs have content, and hides with a single one', async () => {
    const win = startDetailPage(detailPage({ kind: 'season', director: false, genres: false, tags: false }));
    await flush();
    assert.deepEqual(visibleTabs(win), ['info']);
    assert.equal(tabBar(win).hidden, true);
    assert.equal(panelOf(win).dataset.tab, 'info');

    win.document.querySelector('.itemDetailsGroup').innerHTML = detailsGroup({ director: true, genres: false });
    await flush();

    assert.deepEqual(visibleTabs(win), ['credits', 'info']);
    assert.equal(tabBar(win).hidden, false);
});

test('"Show more" appears when the panel leaves the overview cut off, and goes when it fits again', async () => {
    const win = createWindow(detailPage());
    win.document.documentElement.classList.add('layout-desktop');
    stubOverviewHeights(win, 220, 180);
    startFeatures(win, createApiClient(), {});
    await flush();
    assert.equal(expandLinkHidden(win), false);

    stubOverviewHeights(win, 180, 180);
    win.dispatchEvent(new win.Event('resize'));

    assert.equal(expandLinkHidden(win), true);
});

test('an overview the user has opened keeps its "Show less" link', async () => {
    const win = startDetailPage(detailPage());
    await flush();
    const overview = win.document.querySelector('.overview');
    win.document.querySelector('.overview-expand').classList.remove('hide');

    overview.classList.remove('detail-clamp-text');
    stubOverviewHeights(win, 180, 180);
    await flush();

    assert.equal(expandLinkHidden(win), false);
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

test('a track picker with focus keeps its tab shown, so its dropdown stays open, and is measured once it lets go', async () => {
    const win = startDetailPage(detailPage());
    await flush();
    const measured = stubTabHeights(win, { playback: 180, credits: 96, info: 240 });
    win.dispatchEvent(new win.Event('resize'));
    measured.length = 0;
    const picker = win.document.querySelector('.selectAudio');
    const shownTabs = [];
    new win.MutationObserver(() => shownTabs.push(panelOf(win).dataset.tab)).observe(panelOf(win), { attributeFilter: ['data-tab'] });

    // Jellyfin's emby-select marks the picker's label on focus and unmarks it on blur.
    picker.focus();
    picker.parentElement.classList.add('selectLabelFocused');
    await flush();
    assert.deepEqual(measured, []);
    assert.ok(shownTabs.every((tab) => tab === 'playback'));
    assert.equal(panelBody(win).style.height, '240px');

    picker.blur();
    picker.parentElement.classList.remove('selectLabelFocused');
    await flush();
    assert.equal(measured.length, 3);
    assert.equal(panelOf(win).dataset.tab, 'playback');
});

test('the panel is measured again once the fonts have loaded', async () => {
    const fonts = { listeners: [], addEventListener(type, listener) { this.listeners.push({ type, listener }); } };
    const win = startDetailPage(detailPage(), 'layout-desktop', (w) => Object.defineProperty(w.document, 'fonts', { value: fonts }));
    await flush();
    stubTabHeights(win, { playback: 210, credits: 120, info: 90 });

    fonts.listeners.filter(({ type }) => type === 'loadingdone').forEach(({ listener }) => listener());

    assert.equal(panelBody(win).style.height, '210px');
});

test('a change elsewhere on the page or in the web client leaves the panel unmeasured, a change in it measures it', async () => {
    const win = startDetailPage(detailPage());
    await flush();
    const measured = stubTabHeights(win, { playback: 180, credits: 96, info: 240 });

    win.document.querySelector('.endsAt').textContent = 'Ends at 10:00 PM';
    changeElsewhere(win);
    await flush();
    assert.deepEqual(measured, []);

    win.document.querySelector('.itemTags').classList.add('changed');
    await flush();
    assert.equal(measured.length, 3);
});

test('a panel left unmeasured while it had focus is measured at the next change anywhere', async () => {
    const win = startDetailPage(detailPage());
    await flush();
    const measured = stubTabHeights(win, { playback: 180, credits: 96, info: 240 });
    const picker = win.document.querySelector('.selectAudio');
    picker.focus();
    win.dispatchEvent(new win.Event('resize'));
    picker.blur();
    assert.deepEqual(measured, []);

    changeElsewhere(win);
    await flush();
    assert.equal(measured.length, 3);
});

test('the overview is measured again only when it or the panel changes', async () => {
    const win = startDetailPage(detailPage());
    await flush();
    const measures = countOverviewMeasures(win);

    win.document.querySelector('.endsAt').textContent = 'Ends at 10:00 PM';
    changeElsewhere(win);
    await flush();
    assert.equal(measures.value, 0);

    win.document.querySelector('.overview').classList.add('changed');
    await flush();
    assert.equal(measures.value, 1);

    win.document.querySelector('.itemTags').classList.add('changed');
    await flush();
    assert.equal(measures.value, 2);
});

test('a hidden page (Jellyfin keeps it for going back) is left alone and brought up to date when it shows again', async () => {
    const win = startDetailPage(detailPage());
    await flush();
    const measured = stubTabHeights(win, { playback: 180, credits: 96, info: 240 });
    const page = win.document.querySelector('.itemDetailPage');

    page.classList.add('hide');
    await flush();
    win.document.querySelector('.trackSelections').classList.add('hide');
    win.dispatchEvent(new win.Event('resize'));
    await flush();
    assert.deepEqual(measured, []);
    assert.deepEqual(visibleTabs(win), ['playback', 'credits', 'info']);

    page.classList.remove('hide');
    await flush();
    assert.equal(measured.length, 2);
    assert.deepEqual(visibleTabs(win), ['credits', 'info']);
});

test('a detail page Jellyfin puts in later gets its panel and its kind', async () => {
    const win = startDetailPage('<div class="mainAnimatedPages"></div>');
    await flush();

    win.document.querySelector('.mainAnimatedPages').insertAdjacentHTML('beforeend', `<div class="view">${detailPage()}</div>`);
    await flush();

    assert.notEqual(panelOf(win), null);
    assert.equal(pageKindOf(win), 'movie');
});

test('the tags carry Jellyfin\'s label for the CSS', async () => {
    const win = startDetailPage(detailPage());
    await flush();

    assert.equal(win.document.querySelector('.itemTags').getAttribute(PANEL_LABEL_ATTRIBUTE), 'Tags');
});

/** Texts with a small German table, so these tests don't depend on the wording of de.json. */
const WITH_GERMAN = {
    ...STRINGS,
    de: { 'panel.label': 'Einzelheiten', 'panel.tab.nextUp': 'Als Nächstes', 'panel.tab.credits': 'Mitwirkende', 'panel.tags': 'Markierungen' },
};
const tabNames = (win) => Array.from(panelOf(win).querySelectorAll('[role="tab"]'), (tab) => tab.textContent);

test('the panel names its tabs in the language Jellyfin shows the page in, English where that lacks one', async () => {
    const win = startDetailPage(detailPage(), 'layout-desktop', (page) => {
        page.document.documentElement.lang = 'de';
    }, WITH_GERMAN);
    await flush();

    assert.deepEqual(tabNames(win), ['Als Nächstes', STRINGS.en['panel.tab.playback'], 'Mitwirkende', STRINGS.en['panel.tab.info']]);
    assert.equal(panelOf(win).getAttribute('aria-label'), 'Einzelheiten');
});

test('the panel renames its tabs when Jellyfin changes the page\'s language', async () => {
    const win = startDetailPage(detailPage(), 'layout-desktop', () => {}, WITH_GERMAN);
    await flush();
    assert.deepEqual(tabNames(win), ['panel.tab.nextUp', 'panel.tab.playback', 'panel.tab.credits', 'panel.tab.info'].map((key) => STRINGS.en[key]));

    win.document.documentElement.lang = 'de-CH';
    await flush();

    assert.equal(tabNames(win)[0], 'Als Nächstes');
    assert.equal(panelOf(win).getAttribute('aria-label'), 'Einzelheiten');
});

test('tags without Jellyfin\'s label get the fallback in the page\'s language', async () => {
    const win = startDetailPage(detailPage(), 'layout-desktop', (page) => {
        page.document.documentElement.lang = 'de';
        page.document.querySelector('.itemTags').firstChild.remove();
    }, WITH_GERMAN);
    await flush();

    assert.equal(win.document.querySelector('.itemTags').getAttribute(PANEL_LABEL_ATTRIBUTE), 'Markierungen');
});

test('the panel waits until the page shows it is a movie', async () => {
    const win = startDetailPage(detailPage({ endsAt: false }));
    await flush();
    assert.equal(panelOf(win), null);

    win.document.querySelector('.itemMiscInfo-primary').insertAdjacentHTML('beforeend', '<div class="endsAt mediaInfoItem">Ends at 9:59 PM</div>');
    await flush();

    assert.notEqual(panelOf(win), null);
});

test('each kind of detail page carries its kind for the CSS', async () => {
    const pages = ['movie', 'series', 'season', 'episode'].map((kind) => [kind, startDetailPage(detailPage({ kind }))]);
    await flush();

    for (const [kind, win] of pages) {
        assert.equal(pageKindOf(win), kind);
    }
});

test('the kind comes once Jellyfin shows what the page is, and goes when the page no longer shows it', async () => {
    const win = startDetailPage(detailPage({ endsAt: false }));
    await flush();
    assert.equal(pageKindOf(win), null);

    win.document.querySelector('.itemMiscInfo-primary').insertAdjacentHTML('beforeend', '<div class="endsAt mediaInfoItem">Ends at 9:59 PM</div>');
    await flush();
    assert.equal(pageKindOf(win), 'movie');

    win.document.querySelector('.endsAt').remove();
    await flush();
    assert.equal(pageKindOf(win), null);
});

test('an unchanged kind is not written again when the page changes', async () => {
    const win = startDetailPage(detailPage());
    await flush();
    const writes = [];
    new win.MutationObserver((records) => writes.push(...records))
        .observe(win.document.querySelector('.itemDetailPage'), { attributes: true, attributeFilter: [PAGE_KIND_ATTRIBUTE] });

    win.document.querySelector('.overview').classList.add('changed');
    await flush();

    assert.equal(pageKindOf(win), 'movie');
    assert.deepEqual(writes, []);
});

test('a movie page in the mobile layout gets the panel too', async () => {
    const win = startDetailPage(detailPage(), 'layout-mobile');
    await flush();

    assert.notEqual(panelOf(win), null);
    assert.deepEqual(visibleTabs(win), ['playback', 'credits', 'info']);
});

test('no panel in the TV layout or without the page\'s container, and Jellyfin\'s overview link is left alone', async () => {
    const pages = [
        startDetailPage(detailPage({ kind: 'episode' }), 'layout-tv'),
        startDetailPage(detailPage(), 'layout-tv'),
        startDetailPage(detailPage().replace('detailPagePrimaryContainer', 'somethingElse')),
    ];
    await flush();

    for (const win of pages) {
        assert.equal(panelOf(win), null);
        assert.notEqual(win.document.querySelector('.detailSection > .trackSelections'), null);
        assert.equal(pageKindOf(win), win.document.documentElement.classList.contains('layout-tv') ? null : 'movie');
        win.document.querySelector('.overview-expand').classList.remove('hide');
    }
    await flush();

    assert.equal(pages.some(expandLinkHidden), false);
});
