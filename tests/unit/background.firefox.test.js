/**
 * @fileoverview Unit tests — background.firefox.js: message router, DNR rule sync and
 * page block counter (MV2, mocked browser)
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
import { USER_RULE_IDS, CATEGORY_RULE_IDS } from '../../src/shared/dynamic-rules.js';

// background.firefox.js registers its listeners and storage.js resolves the
// storage API at module evaluation — the mock must exist before the dynamic import below.
const mockStore = {};
const mockLocal = {};
const BLOCK_PAGE_URL = 'moz-extension://vi-safety-test/blockpage/blockpage.html';
let onMessage;
let onInstalled;
let onStartup;
let onAlarm;
let onStorageChanged;
let dynamicRules = [];
const webRequest = {};
let onTabRemoved;

/** Mock of a `webRequest` event that keeps its listener under `name`. */
const webRequestEvent = (name) => ({
  addListener: jest.fn((listener) => (webRequest[name] = listener)),
});

globalThis.browser = {
  runtime: {
    getURL: jest.fn((path) => `moz-extension://vi-safety-test/${path}`),
    onInstalled: { addListener: jest.fn((listener) => (onInstalled = listener)) },
    onMessage: { addListener: jest.fn((listener) => (onMessage = listener)) },
    onStartup: { addListener: jest.fn((listener) => (onStartup = listener)) },
    sendMessage: jest.fn(async () => {}),
  },
  alarms: {
    create: jest.fn(),
    onAlarm: { addListener: jest.fn((listener) => (onAlarm = listener)) },
  },
  browserAction: { setBadgeText: jest.fn(async () => {}) },
  declarativeNetRequest: {
    updateEnabledRulesets: jest.fn(async () => {}),
    updateDynamicRules: jest.fn(async ({ removeRuleIds, addRules }) => {
      dynamicRules = [...dynamicRules.filter((r) => !removeRuleIds.includes(r.id)), ...addRules];
    }),
  },
  webRequest: {
    onSendHeaders: webRequestEvent('onSendHeaders'),
    onCompleted: webRequestEvent('onCompleted'),
    onErrorOccurred: webRequestEvent('onErrorOccurred'),
    onBeforeRequest: webRequestEvent('onBeforeRequest'),
  },
  tabs: {
    insertCSS: jest.fn(async () => {}),
    query: jest.fn(async () => [{ id: 7, url: 'https://active.example/' }]),
    remove: jest.fn(async () => {}),
    onRemoved: { addListener: jest.fn((listener) => (onTabRemoved = listener)) },
  },
  storage: {
    onChanged: { addListener: jest.fn((listener) => (onStorageChanged = listener)) },
    sync: {
      get: jest.fn(async (keys) => {
        const result = {};
        for (const k of keys) if (k in mockStore) result[k] = mockStore[k];
        return result;
      }),
      set: jest.fn(async (items) => Object.assign(mockStore, items)),
    },
    local: {
      get: jest.fn(async (keys) => {
        const result = {};
        for (const k of [keys].flat()) if (k in mockLocal) result[k] = mockLocal[k];
        return result;
      }),
      set: jest.fn(async (items) => Object.assign(mockLocal, items)),
    },
  },
};

// AD-14: signatures are verified for real in remote-lists.test.js; here every signature is valid.
Object.defineProperty(globalThis, 'crypto', {
  configurable: true,
  value: { subtle: { importKey: jest.fn(async () => ({})), verify: jest.fn(async () => true) } },
});
const LISTS = { malware: ['mal.example'], phishing: ['phish.example'] };
const listEnvelope = JSON.stringify({
  payload: JSON.stringify({ version: 5, categories: LISTS }),
  signature: 'AA==',
});

globalThis.fetch = jest.fn(async (url) =>
  url === REMOTE_LISTS_URL
    ? {
        ok: true,
        status: 200,
        headers: new Headers({ ETag: '"e1"' }),
        text: async () => listEnvelope,
      }
    : { json: async () => ({ generic: ['.ad'], specific: {}, exceptions: {} }) }
);

await import('../../src/background/background.firefox.js');

/** Deliver a storage.onChanged event and let its rule sync finish. */
async function changeStorage(items) {
  Object.assign(mockStore, items);
  const changes = Object.fromEntries(Object.keys(items).map((k) => [k, {}]));
  onStorageChanged(changes, 'sync');
  await new Promise((resolve) => setImmediate(resolve));
}

/** A subresource request of tab 7 that Firefox aborted before sending (DNR block). */
const blockedRequest = (requestId) => ({
  requestId,
  tabId: 7,
  type: 'image',
  error: 'NS_ERROR_ABORT',
});

beforeEach(() => {
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  Object.keys(mockLocal).forEach((k) => delete mockLocal[k]);
  dynamicRules = [];
  jest.clearAllMocks();
});

describe('GET_STATE', () => {
  test('v0.5.3: blockedCategory on a category block page while the category is ON', async () => {
    mockStore[STORAGE_KEYS.CATEGORIES] = { malware: true, phishing: false };
    browser.tabs.query.mockResolvedValueOnce([
      { id: 7, url: `${BLOCK_PAGE_URL}?category=malware#https://mal.example/` },
    ]);
    expect((await onMessage({ action: MSG.GET_STATE }, {})).blockedCategory).toBe('malware');
    browser.tabs.query.mockResolvedValueOnce([
      { id: 7, url: `${BLOCK_PAGE_URL}?category=phishing#https://mal.example/` },
    ]);
    expect((await onMessage({ action: MSG.GET_STATE }, {})).blockedCategory).toBeNull();
  });

  test('v0.5.3: no blockedCategory on a normal page', async () => {
    expect((await onMessage({ action: MSG.GET_STATE }, {})).blockedCategory).toBeNull();
  });

  test('answers for the active tab when the sender has no tab (popup)', async () => {
    expect((await onMessage({ action: MSG.GET_STATE }, {})).host).toBe('active.example');
  });

  // B-05 (fixed 2026-12-05): a content script gets the state of its own tab, not the active tab.
  test('B-05: answers for sender.tab when a content script asks', async () => {
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['loading.example'];
    const state = await onMessage(
      { action: MSG.GET_STATE },
      { tab: { id: 3, url: 'https://loading.example/page' } }
    );
    expect(state.host).toBe('loading.example');
    expect(state.isBlocked).toBe(true);
    expect(browser.tabs.query).not.toHaveBeenCalled();
  });

  // B-16 (fixed 2026-12-05): on the block page the popup got the extension id as host, so Allow saved the id.
  test('B-16: on the plain block page the host is the blocked site', async () => {
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['blocked.example'];
    browser.tabs.query.mockResolvedValueOnce([
      { id: 7, url: `${BLOCK_PAGE_URL}?plain#https://www.blocked.example/a` },
    ]);
    const state = await onMessage({ action: MSG.GET_STATE }, {});
    expect([state.host, state.isBlocked]).toEqual(['blocked.example', true]);
  });
});

test('B-30: CLOSE_TAB closes the tab of the content script that asks', async () => {
  expect(await onMessage({ action: MSG.CLOSE_TAB }, { tab: { id: 3 } })).toEqual({ ok: true });
  expect(browser.tabs.remove).toHaveBeenCalledWith(3);
});

describe('DNR rule sync (AD-05)', () => {
  test('a list change enables the static rulesets and applies the user rules', async () => {
    await changeStorage({ [STORAGE_KEYS.BLOCKLIST]: ['blocked.example'] });
    expect(browser.declarativeNetRequest.updateEnabledRulesets).toHaveBeenCalledWith({
      enableRulesetIds: STATIC_RULESET_IDS,
    });
    expect(dynamicRules.map((r) => r.id)).toEqual([
      USER_RULE_IDS.BLOCKLIST_SUBRESOURCES,
      USER_RULE_IDS.BLOCKLIST_MAIN_FRAME,
    ]);
  });

  test('warnings ON → blocklisted page redirects to the block page', async () => {
    await changeStorage({
      [STORAGE_KEYS.BLOCKLIST]: ['blocked.example'],
      [STORAGE_KEYS.SHOW_WARNINGS]: true,
    });
    const rule = dynamicRules.find((r) => r.id === USER_RULE_IDS.BLOCKLIST_MAIN_FRAME);
    expect(rule.action.redirect.regexSubstitution).toBe(`${BLOCK_PAGE_URL}#\\0`);
  });

  // B-12 (fixed 2026-12-05): Firefox keeps the old page for a blocked navigation — plain block page.
  test('B-12: warnings OFF → blocklisted page redirects to the plain block page', async () => {
    await changeStorage({
      [STORAGE_KEYS.BLOCKLIST]: ['blocked.example'],
      [STORAGE_KEYS.SHOW_WARNINGS]: false,
    });
    const rule = dynamicRules.find((r) => r.id === USER_RULE_IDS.BLOCKLIST_MAIN_FRAME);
    expect(rule.action.redirect.regexSubstitution).toBe(`${BLOCK_PAGE_URL}?plain#\\0`);
  });

  test('master toggle OFF disables the static rulesets and removes the user rules', async () => {
    await changeStorage({ [STORAGE_KEYS.BLOCKLIST]: ['blocked.example'] });
    await changeStorage({ [STORAGE_KEYS.ENABLED]: false });
    expect(browser.declarativeNetRequest.updateEnabledRulesets).toHaveBeenLastCalledWith({
      disableRulesetIds: STATIC_RULESET_IDS,
    });
    expect(dynamicRules).toEqual([]);
  });

  test('ignores unrelated keys and other storage areas', async () => {
    onStorageChanged({ [STORAGE_KEYS.THEME]: {} }, 'sync');
    onStorageChanged({ [STORAGE_KEYS.BLOCKLIST]: {} }, 'local');
    await new Promise((resolve) => setImmediate(resolve));
    expect(browser.declarativeNetRequest.updateDynamicRules).not.toHaveBeenCalled();
  });

  test('BLOCK_SITE answers after the rules contain the host', async () => {
    const response = await onMessage({ action: MSG.BLOCK_SITE, host: 'new.example' }, {});
    expect(response).toEqual({ ok: true });
    expect(dynamicRules[0].condition.requestDomains).toEqual(['new.example']);
  });

  test('ALLOW_SITE answers after the allowlist rule exists', async () => {
    await onMessage({ action: MSG.ALLOW_SITE, host: 'ok.example' }, {});
    expect(dynamicRules.map((r) => r.id)).toEqual([USER_RULE_IDS.ALLOWLIST]);
  });

  test('an extension update re-applies the rules', async () => {
    await onInstalled({ reason: 'update' });
    expect(browser.declarativeNetRequest.updateDynamicRules).toHaveBeenCalled();
  });
});

describe('page block counter (estimate)', () => {
  beforeEach(() => webRequest.onBeforeRequest({ tabId: 7, type: 'main_frame' }));
  afterEach(() => onMessage({ action: MSG.GET_BLOCKED_TOTAL }, {})); // no waiting total write left

  test('GET_STATE reports requests aborted before sending on the tab', async () => {
    webRequest.onErrorOccurred(blockedRequest('1'));
    webRequest.onErrorOccurred(blockedRequest('2'));
    expect((await onMessage({ action: MSG.GET_STATE }, {})).pageBlockCount).toBe(2);
  });

  test('a new page resets the count', async () => {
    webRequest.onErrorOccurred(blockedRequest('1'));
    webRequest.onBeforeRequest({ tabId: 7, type: 'main_frame' });
    expect((await onMessage({ action: MSG.GET_STATE }, {})).pageBlockCount).toBe(0);
  });

  test('a closed tab drops its count', async () => {
    webRequest.onErrorOccurred(blockedRequest('1'));
    onTabRemoved(7);
    expect((await onMessage({ action: MSG.GET_STATE }, {})).pageBlockCount).toBe(0);
  });

  test('the toolbar badge shows the tab count and is cleared for a new page', () => {
    webRequest.onErrorOccurred(blockedRequest('1'));
    webRequest.onErrorOccurred(blockedRequest('2'));
    expect(browser.browserAction.setBadgeText).toHaveBeenLastCalledWith({ tabId: 7, text: '2' });
    webRequest.onBeforeRequest({ tabId: 7, type: 'main_frame' });
    expect(browser.browserAction.setBadgeText).toHaveBeenLastCalledWith({ tabId: 7, text: '' });
  });

  test('an uncounted error does not touch the badge', () => {
    browser.browserAction.setBadgeText.mockClear();
    webRequest.onErrorOccurred({ ...blockedRequest('1'), error: 'NS_ERROR_NET_RESET' });
    expect(browser.browserAction.setBadgeText).not.toHaveBeenCalled();
  });

  test('a request aborted after sending is not counted', async () => {
    webRequest.onSendHeaders({ requestId: '1' });
    webRequest.onErrorOccurred(blockedRequest('1'));
    expect((await onMessage({ action: MSG.GET_STATE }, {})).pageBlockCount).toBe(0);
  });
});

describe('total of blocked requests (AD-05)', () => {
  const blockedTotal = async () =>
    (await onMessage({ action: MSG.GET_BLOCKED_TOTAL }, {})).blockedTotal;

  test('adds the counted requests to the stored total; a new page does not reset it', async () => {
    mockLocal[LOCAL_KEYS.BLOCKED_TOTAL] = 40;
    webRequest.onErrorOccurred(blockedRequest('1'));
    webRequest.onErrorOccurred({ ...blockedRequest('2'), error: 'NS_ERROR_NET_RESET' });
    webRequest.onBeforeRequest({ tabId: 7, type: 'main_frame' });
    webRequest.onErrorOccurred(blockedRequest('3'));
    expect(await blockedTotal()).toBe(42);
    expect(mockLocal[LOCAL_KEYS.BLOCKED_TOTAL]).toBe(42);
  });

  test('starts at 0', async () => {
    expect(await blockedTotal()).toBe(0);
  });
});

// AD-12: element hiding — a user stylesheet inserted into the sending frame.
describe('AD-12: INJECT_COSMETIC', () => {
  const sender = { url: 'https://www.news.example/a', tab: { id: 7 }, frameId: 0 };

  test('inserts the hiding CSS as a user stylesheet into the sending frame', async () => {
    expect(await onMessage({ action: MSG.INJECT_COSMETIC }, sender)).toEqual({
      ok: true,
      injected: true,
    });
    expect(browser.tabs.insertCSS).toHaveBeenCalledWith(7, {
      code: ':is(.ad){display:none!important}',
      cssOrigin: 'user',
      frameId: 0,
      runAt: 'document_start',
    });
  });

  test.each([
    ['protection OFF', { [STORAGE_KEYS.ENABLED]: false }, sender],
    ['allowlisted site', { [STORAGE_KEYS.ALLOWLIST]: ['news.example'] }, sender],
    ['non-web page', {}, { ...sender, url: 'about:preferences' }],
    ['no tab', {}, { url: sender.url }],
  ])('does nothing for %s', async (_case, stored, from) => {
    Object.assign(mockStore, stored);
    expect(await onMessage({ action: MSG.INJECT_COSMETIC }, from)).toEqual({
      ok: true,
      injected: false,
    });
    expect(browser.tabs.insertCSS).not.toHaveBeenCalled();
  });
});

// AD-14: the same remote-list flow as MV3; Firefox has the plain block page (B-12).
describe('AD-14: remote lists', () => {
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  const categoryRules = () => dynamicRules.filter((r) => r.id >= 10);

  test('install schedules the 12 h check and stores the verified list', async () => {
    await onInstalled({ reason: 'install' });
    expect(browser.alarms.create).toHaveBeenCalledWith(REMOTE_LISTS_ALARM, {
      periodInMinutes: REMOTE_LISTS_PERIOD_MINUTES,
    });
    expect(mockLocal[LOCAL_KEYS.REMOTE_LISTS]).toEqual({
      version: 5,
      etag: '"e1"',
      categories: LISTS,
    });
  });

  test('a stored list applies; warnings OFF redirects to the plain block page', async () => {
    mockLocal[LOCAL_KEYS.REMOTE_LISTS] = { version: 5, categories: LISTS };
    mockStore[STORAGE_KEYS.CATEGORIES] = { malware: true, phishing: false };
    mockStore[STORAGE_KEYS.SHOW_WARNINGS] = false;
    onStorageChanged({ [LOCAL_KEYS.REMOTE_LISTS]: {} }, 'local');
    await settle();
    expect(categoryRules().map((r) => r.id)).toEqual([10, 11]);
    expect(categoryRules()[1].action.redirect.regexSubstitution).toBe(
      `${BLOCK_PAGE_URL}?plain=&category=malware#\\0`
    );
  });

  test('the alarm downloads the list', async () => {
    onAlarm({ name: REMOTE_LISTS_ALARM });
    await settle();
    expect(fetch).toHaveBeenCalledWith(REMOTE_LISTS_URL, {
      credentials: 'omit',
      cache: 'no-store',
      headers: {},
    });
  });

  test('startup with a recent check does not download', async () => {
    mockLocal[LOCAL_KEYS.REMOTE_LISTS_CHECKED_AT] = Date.now();
    onStartup();
    await settle();
    expect(browser.alarms.create).toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
});

// v0.5.2: the popup's site toggle ON takes the site off the allowlist only.
describe('PROTECT_SITE', () => {
  test('removes the host from the allowlist, keeps the blocklist, re-syncs the rules', async () => {
    mockStore[STORAGE_KEYS.ALLOWLIST] = ['a.com'];
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['b.com'];
    expect(await onMessage({ action: MSG.PROTECT_SITE, host: 'https://www.a.com/x' }, {})).toEqual({
      ok: true,
    });
    expect(mockStore[STORAGE_KEYS.ALLOWLIST]).toEqual([]);
    expect(mockStore[STORAGE_KEYS.BLOCKLIST]).toEqual(['b.com']);
    expect(dynamicRules.some((r) => r.id === USER_RULE_IDS.ALLOWLIST)).toBe(false);
  });

  test('B-32: on a subdomain the covering allowlist entry is removed', async () => {
    mockStore[STORAGE_KEYS.ALLOWLIST] = ['example.org', 'other.com'];
    const response = await onMessage({ action: MSG.PROTECT_SITE, host: 'sub.example.org' }, {});
    expect(response).toEqual({ ok: true });
    expect(mockStore[STORAGE_KEYS.ALLOWLIST]).toEqual(['other.com']);
  });

  test('an invalid host is refused', async () => {
    expect(await onMessage({ action: MSG.PROTECT_SITE, host: '' }, {})).toEqual({
      ok: false,
      error: 'Invalid host',
    });
  });
});

// B-19 parity (fixed 2026-12-08): Firefox ran user and category syncs unqueued — they overlapped.
describe('B-19: user and category syncs share one queue (Firefox)', () => {
  const D = browser.declarativeNetRequest;
  let origDynamic;
  let origRulesets;
  let inFlight;
  let maxInFlight;

  /** Wrap a DNR mock so it counts calls in flight and takes 10 ms. */
  const tracked = (fn) => async (arg) => {
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((resolve) => setTimeout(resolve, 10));
    await fn(arg);
    inFlight -= 1;
  };

  beforeEach(() => {
    origDynamic = D.updateDynamicRules.getMockImplementation();
    origRulesets = D.updateEnabledRulesets.getMockImplementation();
    inFlight = 0;
    maxInFlight = 0;
    D.updateDynamicRules.mockImplementation(tracked(origDynamic));
    D.updateEnabledRulesets.mockImplementation(tracked(origRulesets));
  });

  afterEach(() => {
    D.updateDynamicRules.mockImplementation(origDynamic);
    D.updateEnabledRulesets.mockImplementation(origRulesets);
  });

  test('B-19: overlapping user-rule syncs never call DNR concurrently', async () => {
    // Firefox fires storage.onChanged for the allowlist write while the handler syncs too.
    const answer = onMessage({ action: MSG.ALLOW_SITE, host: 'a.com' }, {});
    onStorageChanged({ [STORAGE_KEYS.ALLOWLIST]: {} }, 'sync');
    await answer;
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(maxInFlight).toBe(1);
    expect(dynamicRules.map((r) => r.id)).toEqual([USER_RULE_IDS.ALLOWLIST]);
  });

  test('B-19: a click during a running category sync never overlaps it', async () => {
    mockLocal[LOCAL_KEYS.REMOTE_LISTS] = { version: 5, etag: '"e1"', categories: LISTS };
    mockStore[STORAGE_KEYS.CATEGORIES] = { malware: true, phishing: true };
    onStorageChanged({ [STORAGE_KEYS.CATEGORIES]: {} }, 'sync');
    await new Promise((resolve) => setTimeout(resolve, 1));
    await onMessage({ action: MSG.ALLOW_SITE, host: 'a.com' }, {});
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(maxInFlight).toBe(1);
    expect(dynamicRules.map((r) => r.id).sort((a, b) => a - b)).toEqual([
      USER_RULE_IDS.ALLOWLIST,
      10,
      11,
      12,
      13,
    ]);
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
    expect(browser.declarativeNetRequest.updateEnabledRulesets).toHaveBeenCalledWith({
      disableRulesetIds: STATIC_RULESET_IDS,
    });
  });

  test.each(['install', 'update'])('B-28: a failed read on %s writes nothing', async (reason) => {
    browser.storage.sync.get.mockRejectedValueOnce(new Error('sync unavailable'));
    await onInstalled({ reason });
    expect(mockStore).toEqual(stored);
    expect(browser.alarms.create).toHaveBeenCalled();
  });

  test.each([MSG.ALLOW_SITE, MSG.PROTECT_SITE, MSG.BLOCK_SITE])(
    'B-28: %s with a failing read reports it and writes nothing',
    async (action) => {
      const error = jest.spyOn(console, 'error').mockImplementation(() => {});
      const readStore = browser.storage.sync.get.getMockImplementation();
      browser.storage.sync.get.mockRejectedValue(new Error('sync unavailable'));
      try {
        const response = await onMessage({ action, host: 'new.example' }, {});
        expect(response).toEqual({ ok: false, error: STORAGE_READ_ERROR });
        expect(mockStore).toEqual(stored);
      } finally {
        browser.storage.sync.get.mockImplementation(readStore);
        error.mockRestore();
      }
    }
  );
});

// B-25: the block page waits for RULES_APPLIED instead of leaving on storage.onChanged.
describe('B-25: RULES_APPLIED after each rule sync', () => {
  const applied = () =>
    browser.runtime.sendMessage.mock.calls.filter(([msg]) => msg?.action === MSG.RULES_APPLIED);
  const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

  afterEach(() => browser.runtime.sendMessage.mockImplementation(async () => {}));

  test('B-25: protection OFF → each sync reports once, after its own rules are gone', async () => {
    mockLocal[LOCAL_KEYS.REMOTE_LISTS] = { version: 5, etag: '"e1"', categories: LISTS };
    await changeStorage({
      [STORAGE_KEYS.CATEGORIES]: { malware: true, phishing: true },
      [STORAGE_KEYS.BLOCKLIST]: ['blocked.example'],
    });
    await settle();
    expect(dynamicRules.length).toBeGreaterThan(4);

    const rulesAtMessage = {};
    browser.runtime.sendMessage.mockClear();
    browser.runtime.sendMessage.mockImplementation(async ({ scope }) => {
      rulesAtMessage[scope] = dynamicRules.map((rule) => rule.id);
    });
    await changeStorage({ [STORAGE_KEYS.ENABLED]: false });
    await settle();
    expect(applied().map(([msg]) => msg.scope)).toEqual([RULE_SCOPE.USER, RULE_SCOPE.CATEGORY]);
    expect(applied().every(([msg]) => msg.settings[STORAGE_KEYS.ENABLED] === false)).toBe(true);
    expect(rulesAtMessage[RULE_SCOPE.USER]).not.toContain(USER_RULE_IDS.BLOCKLIST_MAIN_FRAME);
    expect(rulesAtMessage[RULE_SCOPE.CATEGORY]).toEqual([]);
  });

  test('B-25: a sync reports the settings it applied, not newer stored ones', async () => {
    mockLocal[LOCAL_KEYS.REMOTE_LISTS] = { version: 5, etag: '"e1"', categories: LISTS };
    mockStore[STORAGE_KEYS.ENABLED] = true;
    await changeStorage({ [STORAGE_KEYS.CATEGORIES]: { malware: true, phishing: true } });
    await settle();
    browser.runtime.sendMessage.mockClear();
    browser.declarativeNetRequest.updateDynamicRules.mockImplementationOnce(async () => {
      // The user switches Malware OFF while this sync is still writing its rules.
      mockStore[STORAGE_KEYS.CATEGORIES] = { malware: false, phishing: true };
    });
    await changeStorage({ [STORAGE_KEYS.CATEGORIES]: { malware: true, phishing: true } });
    await settle();
    expect(applied()).toHaveLength(1);
    expect(applied()[0][0].settings[STORAGE_KEYS.CATEGORIES].malware).toBe(true);
  });

  test('B-25: a failed sync reports nothing', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    browser.runtime.sendMessage.mockClear();
    browser.declarativeNetRequest.updateEnabledRulesets.mockRejectedValueOnce(new Error('x'));
    await changeStorage({ [STORAGE_KEYS.BLOCKLIST]: ['other.example'] });
    await settle();
    expect(applied()).toHaveLength(0);
    error.mockRestore();
  });

  test('B-25: no block page open (sendMessage rejects) is ignored', async () => {
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    browser.runtime.sendMessage.mockRejectedValue(
      new Error('Could not establish connection. Receiving end does not exist.')
    );
    await changeStorage({ [STORAGE_KEYS.ENABLED]: false });
    await settle();
    expect(applied()).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});

// B-36: a blocked page opened from an allowlisted page in the same tab was not blocked.
describe('B-36: page rules and the allowlist', () => {
  const settle = () => new Promise((resolve) => setTimeout(resolve, 60));
  const rule = (id) => dynamicRules.find((candidate) => candidate.id === id);
  const PAGE_RULE_IDS = [USER_RULE_IDS.BLOCKLIST_MAIN_FRAME, CATEGORY_RULE_IDS.malware.MAIN_FRAME];

  beforeEach(async () => {
    mockLocal[LOCAL_KEYS.REMOTE_LISTS] = { version: 5, etag: '"e1"', categories: LISTS };
    await changeStorage({
      [STORAGE_KEYS.CATEGORIES]: { malware: true, phishing: true },
      [STORAGE_KEYS.BLOCKLIST]: ['blocked.example'],
      [STORAGE_KEYS.ALLOWLIST]: ['first.example'],
    });
    await settle();
  });
  afterEach(() => browser.runtime.sendMessage.mockImplementation(async () => {}));

  test('B-36: an allowlist change updates user and category page rules', async () => {
    await changeStorage({ [STORAGE_KEYS.ALLOWLIST]: ['second.example'] });
    await settle();
    for (const id of PAGE_RULE_IDS) {
      expect(rule(id).priority).toBeGreaterThan(rule(USER_RULE_IDS.ALLOWLIST).priority);
      expect(rule(id).condition.excludedRequestDomains).toEqual(['second.example']);
    }
  });

  test('B-36: the category exception exists before the user sync reports', async () => {
    let atMessage;
    browser.runtime.sendMessage.mockImplementation(async ({ scope }) => {
      if (scope !== RULE_SCOPE.USER) return;
      atMessage = rule(CATEGORY_RULE_IDS.malware.MAIN_FRAME).condition.excludedRequestDomains;
    });
    await changeStorage({ [STORAGE_KEYS.ALLOWLIST]: ['mal.example'] });
    await settle();
    expect(atMessage).toEqual(['mal.example']);
  });

  test('B-36: a blocklist change does not rewrite the category rules', async () => {
    browser.declarativeNetRequest.updateDynamicRules.mockClear();
    await changeStorage({ [STORAGE_KEYS.BLOCKLIST]: ['other.example'] });
    await settle();
    const updated = browser.declarativeNetRequest.updateDynamicRules.mock.calls;
    expect(updated.map(([{ removeRuleIds }]) => removeRuleIds)).toEqual([
      Object.values(USER_RULE_IDS),
    ]);
  });

  test('B-36: failing category rules do not stop the user rules', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    browser.declarativeNetRequest.updateDynamicRules.mockImplementation(
      async ({ removeRuleIds, addRules }) => {
        if (removeRuleIds.includes(CATEGORY_RULE_IDS.malware.MAIN_FRAME)) throw new Error('x');
        dynamicRules = [...dynamicRules.filter((r) => !removeRuleIds.includes(r.id)), ...addRules];
      }
    );
    await changeStorage({ [STORAGE_KEYS.ALLOWLIST]: ['third.example'] });
    await settle();
    expect(rule(USER_RULE_IDS.ALLOWLIST).condition.requestDomains).toEqual(['third.example']);
    warn.mockRestore();
    error.mockRestore();
  });
});
