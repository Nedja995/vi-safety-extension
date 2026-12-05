/**
 * @fileoverview Unit tests — service-worker.js message router (MV3, mocked chrome)
 * Run: npm test
 */

import { jest } from '@jest/globals';
import { MSG, STORAGE_KEYS, STATIC_RULESET_IDS } from '../../src/shared/constants.js';

// service-worker.js registers its listeners and storage.js resolves the storage
// API at module evaluation — the mock must exist before the dynamic import below.
const mockStore = {};
let onMessage;
let onInstalled;
const onChangedListeners = [];
let dynamicRules = [];

globalThis.chrome = {
  runtime: {
    getURL: (path) => `chrome-extension://abc/${path}`,
    onInstalled: { addListener: jest.fn((listener) => (onInstalled = listener)) },
    onMessage: { addListener: jest.fn((listener) => (onMessage = listener)) },
  },
  declarativeNetRequest: {
    updateEnabledRulesets: jest.fn(async () => {}),
    setExtensionActionOptions: jest.fn(async () => {}),
    updateDynamicRules: jest.fn(async ({ removeRuleIds, addRules }) => {
      dynamicRules = [...dynamicRules.filter((r) => !removeRuleIds.includes(r.id)), ...addRules];
    }),
  },
  scripting: { insertCSS: jest.fn(async () => {}) },
  tabs: { query: jest.fn(async () => [{ url: 'https://active.example/' }]) },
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
  },
};

globalThis.fetch = jest.fn(async () => ({
  json: async () => ({ generic: ['.ad'], specific: {}, exceptions: {} }),
}));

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
  dynamicRules = [];
  jest.clearAllMocks();
});

describe('GET_STATE', () => {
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
    expect(error).toHaveBeenCalledWith('[VI Safety] Rule sync failed:', expect.any(Error));
    error.mockRestore();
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
