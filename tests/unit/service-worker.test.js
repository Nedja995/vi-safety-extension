/**
 * @fileoverview Unit tests — service-worker.js message router (MV3, mocked chrome)
 * Run: npm test
 */

import { jest } from '@jest/globals';
import {
  MSG,
  STORAGE_KEYS,
  LOCAL_KEYS,
  RULE_SCOPE,
  STATIC_RULESET_IDS,
  STORAGE_READ_ERROR,
  REMOTE_LISTS_URL,
  REMOTE_LISTS_ALARM,
  REMOTE_LISTS_PERIOD_MINUTES,
} from '../../src/shared/constants.js';
import { USER_RULE_IDS } from '../../src/shared/dynamic-rules.js';

// service-worker.js registers its listeners and storage.js resolves the storage
// API at module evaluation — the mock must exist before the dynamic import below.
const mockStore = {};
const mockLocal = {};
let onMessage;
let onInstalled;
let onStartup;
let onAlarm;
let onErrorOccurred;
const onChangedListeners = [];
let dynamicRules = [];

globalThis.chrome = {
  runtime: {
    getURL: (path) => `chrome-extension://abc/${path}`,
    onInstalled: { addListener: jest.fn((listener) => (onInstalled = listener)) },
    onMessage: { addListener: jest.fn((listener) => (onMessage = listener)) },
    onStartup: { addListener: jest.fn((listener) => (onStartup = listener)) },
    sendMessage: jest.fn(async () => {}),
  },
  alarms: {
    create: jest.fn(async () => {}),
    onAlarm: { addListener: jest.fn((listener) => (onAlarm = listener)) },
  },
  declarativeNetRequest: {
    updateEnabledRulesets: jest.fn(async () => {}),
    setExtensionActionOptions: jest.fn(async () => {}),
    updateDynamicRules: jest.fn(async ({ removeRuleIds, addRules }) => {
      dynamicRules = [...dynamicRules.filter((r) => !removeRuleIds.includes(r.id)), ...addRules];
    }),
    getDynamicRules: jest.fn(async () => dynamicRules),
  },
  webRequest: {
    onErrorOccurred: { addListener: jest.fn((listener) => (onErrorOccurred = listener)) },
  },
  scripting: { insertCSS: jest.fn(async () => {}) },
  tabs: {
    query: jest.fn(async () => [{ url: 'https://active.example/' }]),
    remove: jest.fn(async () => {}),
  },
  storage: {
    onChanged: { addListener: jest.fn((listener) => onChangedListeners.push(listener)) },
    sync: {
      get: jest.fn(async (keys) => {
        const result = {};
        for (const k of keys) if (k in mockStore) result[k] = mockStore[k];
        return result;
      }),
      set: jest.fn(async (items) => {
        Object.assign(mockStore, items);
        // Like the browser: storage.onChanged arrives later, as a separate event.
        const changes = Object.fromEntries(Object.keys(items).map((k) => [k, {}]));
        setTimeout(() => onChangedListeners.forEach((listener) => listener(changes, 'sync')), 0);
      }),
    },
    local: {
      get: jest.fn(async (keys) => {
        const result = {};
        for (const k of [keys].flat()) if (k in mockLocal) result[k] = mockLocal[k];
        return result;
      }),
      set: jest.fn(async (items) => {
        Object.assign(mockLocal, items);
        const changes = Object.fromEntries(Object.keys(items).map((k) => [k, {}]));
        setTimeout(() => onChangedListeners.forEach((listener) => listener(changes, 'local')), 0);
      }),
    },
  },
};

// AD-14: signatures are verified for real in remote-lists.test.js; here every signature is valid.
Object.defineProperty(globalThis, 'crypto', {
  configurable: true,
  value: { subtle: { importKey: jest.fn(async () => ({})), verify: jest.fn(async () => true) } },
});

/** Signed-list envelope as `vi-safety-lists` publishes it. */
const envelope = (version, categories) =>
  JSON.stringify({ payload: JSON.stringify({ version, categories }), signature: 'AA==' });
const listResponse = (text, etag = '"e1"') => ({
  ok: true,
  status: 200,
  headers: new Headers({ ETag: etag }),
  text: async () => text,
});
let remoteResponse;

globalThis.fetch = jest.fn(async (url) =>
  url === REMOTE_LISTS_URL
    ? remoteResponse()
    : { json: async () => ({ generic: ['.ad'], specific: {}, exceptions: {} }) }
);
const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

await import('../../src/background/service-worker.js');

/** Send a message through the registered router and await its response. */
function send(msg, sender = {}) {
  return new Promise((resolve) => onMessage(msg, sender, resolve));
}

/** Deliver the pending storage.onChanged event, then let its rule sync finish. */
const flush = () =>
  new Promise((resolve) => setTimeout(resolve, 0)).then(
    () => new Promise((resolve) => setImmediate(resolve))
  );

beforeEach(() => {
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  Object.keys(mockLocal).forEach((k) => delete mockLocal[k]);
  dynamicRules = [];
  remoteResponse = () => ({ ok: false, status: 503, headers: new Headers() });
  jest.clearAllMocks();
});

describe('GET_STATE', () => {
  test('v0.5.3: blockedCategory on a category block page while the category is ON', async () => {
    mockStore[STORAGE_KEYS.CATEGORIES] = { malware: true, phishing: false };
    chrome.tabs.query.mockResolvedValueOnce([
      {
        id: 7,
        url: 'chrome-extension://abc/blockpage/blockpage.html?category=malware#https://mal.example/',
      },
    ]);
    expect((await send({ action: MSG.GET_STATE })).blockedCategory).toBe('malware');
    chrome.tabs.query.mockResolvedValueOnce([
      {
        id: 7,
        url: 'chrome-extension://abc/blockpage/blockpage.html?category=phishing#https://mal.example/',
      },
    ]);
    expect((await send({ action: MSG.GET_STATE })).blockedCategory).toBeNull();
  });

  test('v0.5.3: no blockedCategory on a normal page', async () => {
    expect((await send({ action: MSG.GET_STATE })).blockedCategory).toBeNull();
  });

  test('answers for the active tab when the sender has no tab (popup)', async () => {
    expect((await send({ action: MSG.GET_STATE })).host).toBe('active.example');
  });

  // B-05 (fixed 2026-12-05): a content script gets the state of its own tab, not the active tab.
  test('B-05: answers for sender.tab when a content script asks', async () => {
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['loading.example'];
    const state = await send(
      { action: MSG.GET_STATE },
      { tab: { url: 'https://loading.example/page' } }
    );
    expect(state.host).toBe('loading.example');
    expect(state.isBlocked).toBe(true);
    expect(state.showWarnings).toBe(true);
    expect(chrome.tabs.query).not.toHaveBeenCalled();
  });

  // B-16 (fixed 2026-12-05): on the block page the popup got the extension id as host, so Allow saved the id.
  test('B-16: on the block page the host is the blocked site', async () => {
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['blocked.example'];
    chrome.tabs.query.mockResolvedValueOnce([
      { url: 'chrome-extension://abc/blockpage/blockpage.html#https://www.blocked.example/a' },
    ]);
    const state = await send({ action: MSG.GET_STATE });
    expect([state.host, state.isBlocked]).toEqual(['blocked.example', true]);
  });
});

// B-08 (fixed 2026-12-05): the master toggle also switches the static rulesets.
describe('B-08: master toggle switches the static ruleset', () => {
  test('B-08: SET_ENABLED false disables the static ruleset', async () => {
    expect(await send({ action: MSG.SET_ENABLED, value: false })).toEqual({ ok: true });
    await flush();
    expect(chrome.declarativeNetRequest.updateEnabledRulesets).toHaveBeenCalledWith({
      disableRulesetIds: STATIC_RULESET_IDS,
    });
  });

  test('B-08: SET_ENABLED true enables the static ruleset', async () => {
    await send({ action: MSG.SET_ENABLED, value: true });
    await flush();
    expect(chrome.declarativeNetRequest.updateEnabledRulesets).toHaveBeenCalledWith({
      enableRulesetIds: STATIC_RULESET_IDS,
    });
  });

  // Chrome resets the enabled static rulesets to the manifest on extension update.
  test('B-08: a stored OFF disables the static ruleset after an update', async () => {
    mockStore[STORAGE_KEYS.ENABLED] = false;
    await onInstalled({ reason: 'update' });
    expect(chrome.declarativeNetRequest.updateEnabledRulesets).toHaveBeenCalledWith({
      disableRulesetIds: STATIC_RULESET_IDS,
    });
  });
});

// AD-05: the user lists are enforced at network level by dynamic rules.
describe('AD-05: user-list dynamic rules', () => {
  test('a popup Block adds the blocklist rules', async () => {
    await send({ action: MSG.BLOCK_SITE, host: 'b.com' });
    await flush();
    expect(dynamicRules.map((r) => r.condition.requestDomains)).toEqual([['b.com'], ['b.com']]);
  });

  test('warnings ON (default) redirects a blocklisted page to the block page', async () => {
    await send({ action: MSG.BLOCK_SITE, host: 'b.com' });
    await flush();
    expect(dynamicRules.find((r) => r.id === 3).action.redirect.regexSubstitution).toBe(
      'chrome-extension://abc/blockpage/blockpage.html#\\0'
    );
  });

  test('turning warnings OFF switches the page rule to block', async () => {
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['b.com'];
    await chrome.storage.sync.set({ [STORAGE_KEYS.SHOW_WARNINGS]: false });
    await flush();
    expect(dynamicRules.find((r) => r.id === 3).action).toEqual({ type: 'block' });
  });

  test('Allow answers only after the page rule is gone (block page navigates at once)', async () => {
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['b.com'];
    await chrome.storage.sync.set({ [STORAGE_KEYS.BLOCKLIST]: ['b.com'] });
    await flush();
    const response = await send({ action: MSG.ALLOW_SITE, host: 'b.com' }, { tab: { id: 1 } });
    expect(response).toEqual({ ok: true });
    expect(dynamicRules.map((r) => r.action.type)).toEqual(['allowAllRequests']);
  });

  test('an Options write (storage only) re-syncs the rules', async () => {
    await chrome.storage.sync.set({ [STORAGE_KEYS.ALLOWLIST]: ['a.com'] });
    await flush();
    expect(dynamicRules.map((r) => r.action.type)).toEqual(['allowAllRequests']);
  });

  test('every sync replaces the previous rules', async () => {
    await chrome.storage.sync.set({ [STORAGE_KEYS.BLOCKLIST]: ['b.com'] });
    await flush();
    await chrome.storage.sync.set({ [STORAGE_KEYS.BLOCKLIST]: [] });
    await flush();
    expect(dynamicRules).toEqual([]);
  });

  test('master toggle OFF removes the rules', async () => {
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['b.com'];
    await send({ action: MSG.SET_ENABLED, value: false });
    await flush();
    expect(dynamicRules).toEqual([]);
  });

  test('Options Reset re-enables the static ruleset', async () => {
    mockStore[STORAGE_KEYS.ENABLED] = false;
    await chrome.storage.sync.set({ [STORAGE_KEYS.ENABLED]: true });
    await flush();
    expect(chrome.declarativeNetRequest.updateEnabledRulesets).toHaveBeenCalledWith({
      enableRulesetIds: STATIC_RULESET_IDS,
    });
  });

  test('unrelated keys do not trigger a sync', async () => {
    await chrome.storage.sync.set({ [STORAGE_KEYS.THEME]: 'dark' });
    await flush();
    expect(chrome.declarativeNetRequest.updateDynamicRules).not.toHaveBeenCalled();
  });

  test('a failed rule update is logged, not thrown (fail-open)', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    chrome.declarativeNetRequest.updateDynamicRules.mockRejectedValueOnce(new Error('invalid'));
    await chrome.storage.sync.set({ [STORAGE_KEYS.BLOCKLIST]: ['b.com'] });
    await flush();
    // B-23: Safari's Errors list shows only the first argument — it carries the cause.
    expect(error).toHaveBeenCalledWith('[ViGuard] Rule sync failed: invalid', expect.any(Error));
    error.mockRestore();
  });

  test('Safari regression: overlapping syncs never call updateDynamicRules concurrently', async () => {
    const origUpdate = chrome.declarativeNetRequest.updateDynamicRules.getMockImplementation();
    let inFlight = 0;
    let maxInFlight = 0;
    chrome.declarativeNetRequest.updateDynamicRules.mockImplementation(
      async ({ removeRuleIds, addRules }) => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 10));
        dynamicRules = [...dynamicRules.filter((r) => !removeRuleIds.includes(r.id)), ...addRules];
        inFlight -= 1;
      }
    );

    try {
      await send({ action: MSG.ALLOW_SITE, host: 'a.com' });
      await flush();
      await new Promise((resolve) => setTimeout(resolve, 30));

      expect(maxInFlight).toBe(1);
      expect(dynamicRules.map((r) => r.id)).toEqual([USER_RULE_IDS.ALLOWLIST]);
    } finally {
      chrome.declarativeNetRequest.updateDynamicRules.mockImplementation(origUpdate);
    }
  });
});

// B-09 (fixed 2026-12-05): on MV3 the block count comes from the browser — per-tab badge (AD-05).
describe('B-09: toolbar badge shows the per-page block count', () => {
  test.each(['install', 'update'])('B-09: enabled on %s', async (reason) => {
    await onInstalled({ reason });
    expect(chrome.declarativeNetRequest.setExtensionActionOptions).toHaveBeenCalledWith({
      displayActionCountAsBadgeText: true,
    });
  });
});

describe('total of blocked requests (AD-05)', () => {
  const blocked = (overrides) => ({
    type: 'image',
    error: 'net::ERR_BLOCKED_BY_CLIENT',
    ...overrides,
  });

  test('adds blocked requests, but no pages or other errors, to the stored total', async () => {
    mockLocal[LOCAL_KEYS.BLOCKED_TOTAL] = 40;
    onErrorOccurred(blocked());
    onErrorOccurred(blocked({ type: 'main_frame' }));
    onErrorOccurred(blocked({ error: 'net::ERR_ABORTED' }));
    onErrorOccurred(blocked({ type: 'script' }));
    expect((await send({ action: MSG.GET_BLOCKED_TOTAL })).blockedTotal).toBe(42);
    expect(mockLocal[LOCAL_KEYS.BLOCKED_TOTAL]).toBe(42);
  });

  test('an unreadable total is answered with an error, not a number', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    chrome.storage.local.get.mockRejectedValueOnce(new Error('broken'));
    expect(await send({ action: MSG.GET_BLOCKED_TOTAL })).toEqual({
      ok: false,
      error: STORAGE_READ_ERROR,
    });
    error.mockRestore();
  });
});

// AD-12: element hiding — a user stylesheet inserted into the sending frame.
describe('AD-12: INJECT_COSMETIC', () => {
  const sender = { url: 'https://www.news.example/a', tab: { id: 7 }, frameId: 0 };

  test('inserts the hiding CSS as a user stylesheet into the sending frame', async () => {
    expect(await send({ action: MSG.INJECT_COSMETIC }, sender)).toEqual({
      ok: true,
      injected: true,
    });
    expect(chrome.scripting.insertCSS).toHaveBeenCalledWith({
      target: { tabId: 7, frameIds: [0] },
      css: ':is(.ad){display:none!important}',
      origin: 'USER',
    });
  });

  test.each([
    ['protection OFF', { [STORAGE_KEYS.ENABLED]: false }, sender],
    ['allowlisted site', { [STORAGE_KEYS.ALLOWLIST]: ['news.example'] }, sender],
    ['non-web page', {}, { ...sender, url: 'chrome://settings/' }],
    ['no tab', {}, { url: sender.url }],
  ])('does nothing for %s', async (_case, stored, from) => {
    Object.assign(mockStore, stored);
    expect(await send({ action: MSG.INJECT_COSMETIC }, from)).toEqual({
      ok: true,
      injected: false,
    });
    expect(chrome.scripting.insertCSS).not.toHaveBeenCalled();
  });
});

// AD-14: signed remote lists → category rules (ids 10–13), checked every 12 h.
describe('AD-14: remote lists', () => {
  const LISTS = { malware: ['mal.example'], phishing: ['phish.example'] };
  const ALL_ON = { malware: true, phishing: true };
  const categoryRules = () => dynamicRules.filter((r) => r.id >= 10);
  const storeLists = (extra = {}) =>
    Object.assign(mockLocal, {
      [LOCAL_KEYS.REMOTE_LISTS]: { version: 5, etag: '"e1"', categories: LISTS },
      ...extra,
    });

  test('install schedules the 12 h check and downloads without credentials or query', async () => {
    remoteResponse = () =>
      listResponse(envelope(5, { ...LISTS, phishing: ['phish.example', 'bad entry', '1.2.3.4'] }));
    await onInstalled({ reason: 'install' });
    expect(chrome.alarms.create).toHaveBeenCalledWith(REMOTE_LISTS_ALARM, {
      periodInMinutes: REMOTE_LISTS_PERIOD_MINUTES,
    });
    expect(fetch).toHaveBeenCalledWith(REMOTE_LISTS_URL, {
      credentials: 'omit',
      cache: 'no-store',
      headers: {},
    });
    expect(mockLocal[LOCAL_KEYS.REMOTE_LISTS]).toEqual({
      version: 5,
      etag: '"e1"',
      categories: LISTS,
    });
    expect(mockLocal[LOCAL_KEYS.REMOTE_LISTS_CHECKED_AT]).toEqual(expect.any(Number));
  });

  test('a new list becomes block + block page rules for the categories that are ON', async () => {
    remoteResponse = () => listResponse(envelope(5, LISTS));
    await onInstalled({ reason: 'install' });
    await flush();
    expect(categoryRules().map((r) => [r.id, r.condition.requestDomains])).toEqual([
      [10, ['mal.example']],
      [11, ['mal.example']],
      [12, ['phish.example']],
      [13, ['phish.example']],
    ]);
    expect(categoryRules()[3].action.redirect.regexSubstitution).toBe(
      'chrome-extension://abc/blockpage/blockpage.html?category=phishing#\\0'
    );
  });

  test('turning a category OFF removes only its rules', async () => {
    storeLists();
    await chrome.storage.sync.set({ [STORAGE_KEYS.CATEGORIES]: { ...ALL_ON, malware: false } });
    await flush();
    expect(categoryRules().map((r) => r.id)).toEqual([12, 13]);
  });

  test('protection OFF removes the category rules', async () => {
    storeLists();
    await chrome.storage.sync.set({ [STORAGE_KEYS.CATEGORIES]: ALL_ON });
    await flush();
    await send({ action: MSG.SET_ENABLED, value: false });
    await flush();
    expect(categoryRules()).toEqual([]);
  });

  test('an allow / block click does not re-apply the category rules', async () => {
    storeLists();
    await send({ action: MSG.BLOCK_SITE, host: 'b.com' });
    await flush();
    const removed = chrome.declarativeNetRequest.updateDynamicRules.mock.calls.map(
      ([update]) => update.removeRuleIds
    );
    expect(removed).toEqual(removed.map(() => Object.values(USER_RULE_IDS)));
  });

  test('the alarm sends the ETag; a 304 keeps the list and does not touch the rules', async () => {
    storeLists();
    remoteResponse = () => ({ ok: false, status: 304, headers: new Headers() });
    onAlarm({ name: REMOTE_LISTS_ALARM });
    await flush();
    expect(fetch).toHaveBeenCalledWith(REMOTE_LISTS_URL, {
      credentials: 'omit',
      cache: 'no-store',
      headers: { 'If-None-Match': '"e1"' },
    });
    expect(mockLocal[LOCAL_KEYS.REMOTE_LISTS].version).toBe(5);
    expect(mockLocal[LOCAL_KEYS.REMOTE_LISTS_CHECKED_AT]).toEqual(expect.any(Number));
    expect(chrome.declarativeNetRequest.updateDynamicRules).not.toHaveBeenCalled();
  });

  test('an older version is not applied', async () => {
    storeLists();
    remoteResponse = () => listResponse(envelope(4, { malware: ['old.example'] }), '"e0"');
    onAlarm({ name: REMOTE_LISTS_ALARM });
    await flush();
    expect(mockLocal[LOCAL_KEYS.REMOTE_LISTS]).toEqual({
      version: 5,
      etag: '"e1"',
      categories: LISTS,
    });
  });

  test.each([
    ['an HTTP error', () => ({ ok: false, status: 503, headers: new Headers() })],
    ['a network error', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['a malformed body', () => listResponse('<html>')],
  ])('%s keeps the stored list and logs (fail-open)', async (_case, response) => {
    storeLists();
    remoteResponse = response;
    onAlarm({ name: REMOTE_LISTS_ALARM });
    await flush();
    expect(mockLocal[LOCAL_KEYS.REMOTE_LISTS].version).toBe(5);
    expect(mockLocal[LOCAL_KEYS.REMOTE_LISTS_CHECKED_AT]).toBeUndefined();
    expect(warn).toHaveBeenCalledWith('[ViGuard] Remote list update failed:', expect.any(Error));
  });

  test('an invalid signature keeps the stored list', async () => {
    storeLists();
    crypto.subtle.verify.mockResolvedValueOnce(false);
    remoteResponse = () => listResponse(envelope(6, { malware: ['forged.example'] }));
    onAlarm({ name: REMOTE_LISTS_ALARM });
    await flush();
    expect(mockLocal[LOCAL_KEYS.REMOTE_LISTS].version).toBe(5);
  });

  test.each([
    ['checks when the last check is older than 12 h', 13 * 3_600_000, true],
    ['skips the download when the last check is recent', 3_600_000, false],
  ])('startup %s', async (_case, age, fetched) => {
    storeLists({ [LOCAL_KEYS.REMOTE_LISTS_CHECKED_AT]: Date.now() - age });
    onStartup();
    await flush();
    expect(chrome.alarms.create).toHaveBeenCalled();
    expect(fetch.mock.calls.some(([url]) => url === REMOTE_LISTS_URL)).toBe(fetched);
  });

  test('other alarms are ignored', async () => {
    onAlarm({ name: 'something-else' });
    await flush();
    expect(fetch).not.toHaveBeenCalled();
  });
});

// v0.5.2: the popup's site toggle ON takes the site off the allowlist only.
// B-22 (fixed 2026-12-08): Safari rejects category rules above ~40k domains in total;
// pages in a category list are then redirected by the content script (GET_STATE → redirect).
describe('B-22: category page check when the category rules are rejected', () => {
  const LISTS = { malware: ['mal.example'], phishing: ['phish.example'] };
  const page = (url) => send({ action: MSG.GET_STATE }, { tab: { url } });
  const rejectCategoryRules = () =>
    chrome.declarativeNetRequest.updateDynamicRules.mockImplementation(
      async ({ removeRuleIds, addRules }) => {
        if (addRules.some((r) => r.id >= 10)) throw new Error('Unable to load rules.');
        dynamicRules = [...dynamicRules.filter((r) => !removeRuleIds.includes(r.id)), ...addRules];
      }
    );
  const origUpdate = chrome.declarativeNetRequest.updateDynamicRules.getMockImplementation();

  beforeEach(() => {
    mockLocal[LOCAL_KEYS.REMOTE_LISTS] = { version: 5, etag: '"e1"', categories: LISTS };
  });
  afterEach(() => chrome.declarativeNetRequest.updateDynamicRules.mockImplementation(origUpdate));

  test('B-22: a rejected sync warns, keeps no category rules and redirects listed pages', async () => {
    rejectCategoryRules();
    dynamicRules = [{ id: 12 }];
    await chrome.storage.sync.set({ [STORAGE_KEYS.CATEGORIES]: { malware: true, phishing: true } });
    await flush();
    expect(warn).toHaveBeenCalledWith(
      '[ViGuard] Category rules rejected — checking pages on load:',
      expect.any(Error)
    );
    expect(dynamicRules.filter((r) => r.id >= 10)).toEqual([]);
    expect(mockLocal[LOCAL_KEYS.CATEGORY_FALLBACK]).toBe(true);
    expect((await page('https://a.phish.example/x?y=1')).redirect).toBe(
      'chrome-extension://abc/blockpage/blockpage.html?category=phishing#https://a.phish.example/x?y=1'
    );
    expect((await page('https://clean.example/')).redirect).toBeUndefined();
  });

  test('B-22: rules the browser accepts but does not keep also start the page check', async () => {
    // Safari 26 (user 2026-12-07): the update resolves, getDynamicRules() returns no category rules.
    chrome.declarativeNetRequest.updateDynamicRules.mockImplementation(
      async ({ removeRuleIds, addRules }) => {
        dynamicRules = [
          ...dynamicRules.filter((r) => !removeRuleIds.includes(r.id)),
          ...addRules.filter((r) => r.id < 10),
        ];
      }
    );
    await chrome.storage.sync.set({ [STORAGE_KEYS.CATEGORIES]: { malware: true, phishing: true } });
    await flush();
    expect(mockLocal[LOCAL_KEYS.CATEGORY_FALLBACK]).toBe(true);
    expect((await page('https://mal.example/')).redirect).toContain('category=malware');
  });

  test('B-22: warnings OFF → plain block page', async () => {
    rejectCategoryRules();
    await chrome.storage.sync.set({ [STORAGE_KEYS.SHOW_WARNINGS]: false });
    await flush();
    expect((await page('https://mal.example/')).redirect).toBe(
      'chrome-extension://abc/blockpage/blockpage.html?plain=&category=malware#https://mal.example/'
    );
  });

  test('B-22: no redirect when allowlisted, category OFF, protection OFF or for the popup', async () => {
    rejectCategoryRules();
    await chrome.storage.sync.set({
      [STORAGE_KEYS.CATEGORIES]: { malware: false, phishing: true },
      [STORAGE_KEYS.ALLOWLIST]: ['phish.example'],
    });
    await flush();
    expect((await page('https://phish.example/')).redirect).toBeUndefined();
    expect((await page('https://mal.example/')).redirect).toBeUndefined();
    expect((await send({ action: MSG.GET_STATE })).redirect).toBeUndefined();
    mockStore[STORAGE_KEYS.ENABLED] = false;
    mockStore[STORAGE_KEYS.ALLOWLIST] = [];
    expect((await page('https://phish.example/')).redirect).toBeUndefined();
  });

  test('B-22: rules that load clear the fallback — no page check', async () => {
    mockLocal[LOCAL_KEYS.CATEGORY_FALLBACK] = true;
    await chrome.storage.sync.set({ [STORAGE_KEYS.CATEGORIES]: { malware: true, phishing: true } });
    await flush();
    expect(mockLocal[LOCAL_KEYS.CATEGORY_FALLBACK]).toBe(false);
    expect(dynamicRules.filter((r) => r.id >= 10)).toHaveLength(4);
    expect((await page('https://mal.example/')).redirect).toBeUndefined();
  });
});

// B-23 (fixed 2026-12-08): Safari fails updateEnabledRulesets while a category update runs.
describe('B-23: user and category syncs share one queue', () => {
  test('B-23: a click during a running category sync never overlaps it', async () => {
    const D = chrome.declarativeNetRequest;
    const origDynamic = D.updateDynamicRules.getMockImplementation();
    const origRulesets = D.updateEnabledRulesets.getMockImplementation();
    let inFlight = 0;
    let maxInFlight = 0;
    const tracked = (fn) => async (arg) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 10));
      await fn(arg);
      inFlight -= 1;
    };
    D.updateDynamicRules.mockImplementation(tracked(origDynamic));
    D.updateEnabledRulesets.mockImplementation(tracked(origRulesets));
    mockLocal[LOCAL_KEYS.REMOTE_LISTS] = {
      version: 5,
      etag: '"e1"',
      categories: { malware: ['mal.example'], phishing: ['phish.example'] },
    };
    try {
      await chrome.storage.sync.set({
        [STORAGE_KEYS.CATEGORIES]: { malware: true, phishing: true },
      });
      await new Promise((resolve) => setTimeout(resolve, 1));
      await send({ action: MSG.ALLOW_SITE, host: 'a.com' });
      await new Promise((resolve) => setTimeout(resolve, 60));
      expect(maxInFlight).toBe(1);
      expect(dynamicRules.map((r) => r.id).sort((a, b) => a - b)).toEqual([
        USER_RULE_IDS.ALLOWLIST,
        10,
        11,
        12,
        13,
      ]);
    } finally {
      D.updateDynamicRules.mockImplementation(origDynamic);
      D.updateEnabledRulesets.mockImplementation(origRulesets);
    }
  });
});

test('B-30: CLOSE_TAB closes the tab of the content script that asks', async () => {
  expect(await send({ action: MSG.CLOSE_TAB }, { tab: { id: 3 } })).toEqual({ ok: true });
  expect(chrome.tabs.remove).toHaveBeenCalledWith(3);
});

describe('PROTECT_SITE', () => {
  test('removes the host (and its www. form) from the allowlist and re-syncs the rules', async () => {
    mockStore[STORAGE_KEYS.ALLOWLIST] = ['www.a.com', 'other.com'];
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['b.com'];
    expect(await send({ action: MSG.PROTECT_SITE, host: 'a.com' })).toEqual({ ok: true });
    expect(mockStore[STORAGE_KEYS.ALLOWLIST]).toEqual(['other.com']);
    expect(mockStore[STORAGE_KEYS.BLOCKLIST]).toEqual(['b.com']);
    expect(
      dynamicRules.find((r) => r.id === USER_RULE_IDS.ALLOWLIST).condition.requestDomains
    ).toEqual(['other.com']);
  });

  test('B-32: on a subdomain the covering allowlist entry is removed', async () => {
    mockStore[STORAGE_KEYS.ALLOWLIST] = ['example.org', 'other.com'];
    expect(await send({ action: MSG.PROTECT_SITE, host: 'sub.example.org' })).toEqual({ ok: true });
    expect(mockStore[STORAGE_KEYS.ALLOWLIST]).toEqual(['other.com']);
  });

  test('Allow then Protect returns the site to normal protection', async () => {
    await send({ action: MSG.ALLOW_SITE, host: 'a.com' });
    await send({ action: MSG.PROTECT_SITE, host: 'a.com' });
    expect(mockStore[STORAGE_KEYS.ALLOWLIST]).toEqual([]);
    expect(dynamicRules.filter((r) => r.id === USER_RULE_IDS.ALLOWLIST)).toEqual([]);
  });

  test('an invalid host is refused', async () => {
    expect(await send({ action: MSG.PROTECT_SITE, host: 'http://' })).toEqual({
      ok: false,
      error: 'Invalid host',
    });
  });
});

// The stored settings may already exist on install (sync from another device).
describe('B-27 / B-28: stored settings are never replaced by defaults', () => {
  const stored = {
    [STORAGE_KEYS.ENABLED]: false,
    [STORAGE_KEYS.ALLOWLIST]: ['ok.example'],
    [STORAGE_KEYS.BLOCKLIST]: ['bad.example'],
  };
  beforeEach(() => Object.assign(mockStore, stored));

  test('B-27: install keeps the settings that already exist', async () => {
    await onInstalled({ reason: 'install' });
    expect(mockStore).toMatchObject(stored);
    expect(chrome.declarativeNetRequest.updateEnabledRulesets).toHaveBeenCalledWith({
      disableRulesetIds: STATIC_RULESET_IDS,
    });
  });

  test.each(['install', 'update'])('B-28: a failed read on %s writes nothing', async (reason) => {
    chrome.storage.sync.get.mockRejectedValueOnce(new Error('sync unavailable'));
    await onInstalled({ reason });
    expect(mockStore).toEqual(stored);
    expect(chrome.alarms.create).toHaveBeenCalled();
  });

  test.each([MSG.ALLOW_SITE, MSG.PROTECT_SITE, MSG.BLOCK_SITE])(
    'B-28: %s with a failing read reports it and writes nothing',
    async (action) => {
      const error = jest.spyOn(console, 'error').mockImplementation(() => {});
      const readStore = chrome.storage.sync.get.getMockImplementation();
      chrome.storage.sync.get.mockRejectedValue(new Error('sync unavailable'));
      try {
        const response = await send({ action, host: 'new.example' });
        expect(response).toEqual({ ok: false, error: STORAGE_READ_ERROR });
        expect(mockStore).toEqual(stored);
      } finally {
        chrome.storage.sync.get.mockImplementation(readStore);
        error.mockRestore();
      }
    }
  );
});

// B-25: the block page left on storage.onChanged while the rules were still being removed,
// so the browser redirected it back several times. It now waits for RULES_APPLIED.
describe('B-25: RULES_APPLIED after each rule sync', () => {
  const LISTS = { malware: ['mal.example'], phishing: ['phish.example'] };
  const applied = () =>
    chrome.runtime.sendMessage.mock.calls.filter(([msg]) => msg?.action === MSG.RULES_APPLIED);
  const settle = () => new Promise((resolve) => setTimeout(resolve, 30));

  afterEach(() => chrome.runtime.sendMessage.mockImplementation(async () => {}));

  test('B-25: protection OFF → each sync reports once, after its own rules are gone', async () => {
    mockLocal[LOCAL_KEYS.REMOTE_LISTS] = { version: 5, etag: '"e1"', categories: LISTS };
    await chrome.storage.sync.set({
      [STORAGE_KEYS.CATEGORIES]: { malware: true, phishing: true },
      [STORAGE_KEYS.BLOCKLIST]: ['blocked.example'],
    });
    await settle();
    expect(dynamicRules.length).toBeGreaterThan(4);

    const rulesAtMessage = {};
    chrome.runtime.sendMessage.mockClear();
    chrome.runtime.sendMessage.mockImplementation(async ({ scope }) => {
      rulesAtMessage[scope] = dynamicRules.map((rule) => rule.id);
    });
    await chrome.storage.sync.set({ [STORAGE_KEYS.ENABLED]: false });
    await settle();
    expect(applied().map(([msg]) => msg.scope)).toEqual([RULE_SCOPE.USER, RULE_SCOPE.CATEGORY]);
    expect(applied().every(([msg]) => msg.settings[STORAGE_KEYS.ENABLED] === false)).toBe(true);
    expect(rulesAtMessage[RULE_SCOPE.USER]).not.toContain(USER_RULE_IDS.BLOCKLIST_MAIN_FRAME);
    expect(rulesAtMessage[RULE_SCOPE.CATEGORY]).toEqual([]);
  });

  test('B-25: a sync reports the settings it applied, not newer stored ones', async () => {
    mockLocal[LOCAL_KEYS.REMOTE_LISTS] = { version: 5, etag: '"e1"', categories: LISTS };
    mockStore[STORAGE_KEYS.ENABLED] = true;
    await chrome.storage.sync.set({ [STORAGE_KEYS.CATEGORIES]: { malware: true, phishing: true } });
    await settle();
    chrome.runtime.sendMessage.mockClear();
    chrome.declarativeNetRequest.updateDynamicRules.mockImplementationOnce(async () => {
      // The user switches Malware OFF while this sync is still writing its rules.
      mockStore[STORAGE_KEYS.CATEGORIES] = { malware: false, phishing: true };
    });
    await chrome.storage.sync.set({ [STORAGE_KEYS.CATEGORIES]: { malware: true, phishing: true } });
    await settle();
    expect(applied()).toHaveLength(1);
    expect(applied()[0][0].settings[STORAGE_KEYS.CATEGORIES].malware).toBe(true);
  });

  test('B-25: a failed sync reports nothing', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    chrome.runtime.sendMessage.mockClear();
    chrome.declarativeNetRequest.updateEnabledRulesets.mockRejectedValueOnce(new Error('x'));
    await chrome.storage.sync.set({ [STORAGE_KEYS.BLOCKLIST]: ['other.example'] });
    await settle();
    expect(applied()).toHaveLength(0);
    error.mockRestore();
  });

  test('B-25: no block page open (sendMessage rejects) is ignored', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    chrome.runtime.sendMessage.mockRejectedValue(
      new Error('Could not establish connection. Receiving end does not exist.')
    );
    await chrome.storage.sync.set({ [STORAGE_KEYS.ENABLED]: false });
    await settle();
    expect(applied()).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});

// Last in this file: it starts a second worker, whose listeners replace the first one's.
describe('Safari: no webRequest', () => {
  test('the worker starts and reports no total', async () => {
    const firstRouter = onMessage;
    delete chrome.webRequest;
    jest.resetModules();
    await import('../../src/background/service-worker.js');
    expect(onMessage).not.toBe(firstRouter);
    expect(await send({ action: MSG.GET_BLOCKED_TOTAL })).toEqual({});
  });
});
