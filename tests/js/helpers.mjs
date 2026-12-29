import { readdirSync, readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

export const SERVER = 'https://jellyfin.example/';

const STRINGS_FOLDER = new URL('../../src/Jellyfin.Plugin.AmbientDark/Resources/strings/', import.meta.url);
const JSON_EXTENSION = '.json';

/** The texts as /AmbientDark/strings sends them: each strings file under its language ({ en: { key: text }, de: … }). */
export const STRINGS = Object.fromEntries(readdirSync(STRINGS_FOLDER)
    .filter((file) => file.endsWith(JSON_EXTENSION))
    .map((file) => [file.slice(0, -JSON_EXTENSION.length), JSON.parse(readFileSync(new URL(file, STRINGS_FOLDER), 'utf8'))]));

/** jsdom has no layout: offsetParent and scrollIntoView are stubbed, timers run at once. */
export function createWindow(bodyHtml, url = `${SERVER}web/#/home`) {
    const { window: win } = new JSDOM(`<!DOCTYPE html><html><head></head><body>${bodyHtml}</body></html>`, { url });
    Object.defineProperty(win.HTMLElement.prototype, 'offsetParent', {
        get() {
            return this.hidden ? null : this.parentNode;
        },
    });
    win.HTMLElement.prototype.scrollIntoView = function scrollIntoView() {
        this.dataset.scrolled = 'true';
    };
    win.requestAnimationFrame = (callback) => callback();
    win.setTimeout = (callback) => callback();
    installFastInterval(win);
    win.clearTimeout = () => {};
    // jsdom has no DataTransfer constructor (used to hand a file to an <input type="file">).
    win.DataTransfer = class FakeDataTransfer {
        constructor() {
            const files = [];
            this.items = { add: (file) => files.push(file) };
            this.files = files;
        }
    };
    win.URL.createObjectURL = () => 'blob:avatar';
    win.URL.revokeObjectURL = () => {};
    win.console.debug = () => {};
    return win;
}

const MAX_INTERVAL_TICKS = 200;

/** setInterval that ticks on every event-loop turn (like a real timer, never synchronously). */
function installFastInterval(win) {
    const active = new Set();
    let nextId = 1;
    win.setInterval = (callback) => {
        const id = nextId++;
        let ticks = 0;
        const tick = () => {
            if (active.has(id) && ticks < MAX_INTERVAL_TICKS) {
                ticks += 1;
                callback();
                setImmediate(tick);
            }
        };
        active.add(id);
        setImmediate(tick);
        return id;
    };
    win.clearInterval = (id) => active.delete(id);
}

/** Fake ApiClient; `jellyfinCalls` records Jellyfin's own picture upload and delete requests. */
export function createApiClient(userId = 'u1') {
    const jellyfinCalls = [];
    return {
        jellyfinCalls,
        getUrl: (path) => SERVER + path,
        accessToken: () => 'tok',
        getCurrentUserId: () => userId,
        deviceId: () => 'd1',
        uploadUserImage: async (id) => {
            jellyfinCalls.push(`upload ${id}`);
        },
        deleteUserImage: async (id) => {
            jellyfinCalls.push(`delete ${id}`);
        },
    };
}

/**
 * Jellyfin 12.1's profile page (userprofile.tsx): a file put into #uploadImage goes to
 * window.ApiClient.uploadUserImage, the Delete button to deleteUserImage; afterwards the page
 * refreshes its cached user. jsdom's input.files has no setter, so it is made writable here.
 */
export function fakeJellyfinProfilePage(win, userId = 'u1') {
    const input = win.document.querySelector('#uploadImage');
    const page = { files: [], refreshed: 0, failed: 0 };
    const refresh = () => {
        page.refreshed += 1;
    };
    const fail = () => {
        page.failed += 1;
    };
    Object.defineProperty(input, 'files', { value: null, writable: true });
    input.addEventListener('change', () => {
        page.files.push(input.files[0]);
        win.ApiClient.uploadUserImage(userId, 'Primary', input.files[0]).then(refresh, fail);
    });
    win.document.querySelector('#btnDeleteImage').addEventListener('click', () => {
        win.ApiClient.deleteUserImage(userId, 'Primary').then(refresh, fail);
    });
    return page;
}

/** A route's answer with a status and a JSON body, such as the server's ErrorDto for a refused upload. */
export class JsonAnswer {
    constructor(status, body) {
        this.status = status;
        this.body = body;
    }
}

const JSON_CONTENT_TYPE = 'application/json; charset=utf-8';
const TEXT_CONTENT_TYPE = 'text/plain; charset=utf-8';

/** The answer to a request: a JsonAnswer as given, a number as that status, anything else as a 200 with it as body. */
function answerOf(route) {
    if (route instanceof JsonAnswer) {
        return { status: route.status, body: route.body, text: JSON.stringify(route.body), contentType: JSON_CONTENT_TYPE };
    }
    if (typeof route === 'number') {
        return { status: route, body: undefined, text: route >= 400 ? `error ${route}` : '', contentType: TEXT_CONTENT_TYPE };
    }
    const isText = typeof route === 'string';
    return { status: 200, body: route, text: isText ? route : '', contentType: isText ? TEXT_CONTENT_TYPE : JSON_CONTENT_TYPE };
}

/**
 * Fake fetch: `routes` maps "METHOD path" to a JSON body, a string (text body), an Error (network), a number
 * (HTTP status) or a JsonAnswer (status with a JSON body).
 */
export function createFetch(routes) {
    const calls = [];
    const fetch = async (url, init = {}) => {
        const method = init.method ?? 'GET';
        const key = `${method} ${String(url).replace(SERVER, '')}`;
        calls.push({ key, init });
        const route = routes[key];
        if (route instanceof Error) {
            throw route;
        }
        const answer = answerOf(route);
        return {
            ok: answer.status < 400,
            status: answer.status,
            headers: { get: (name) => (name.toLowerCase() === 'content-type' ? answer.contentType : null) },
            json: async () => answer.body,
            text: async () => answer.text,
            blob: async () => new Blob(['img'], { type: 'image/png' }),
        };
    };
    return { fetch, calls };
}

export const flush = () => new Promise((resolve) => setImmediate(resolve));
