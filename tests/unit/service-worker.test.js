/**
 * @fileoverview Unit tests — service-worker.js message router (MV3, mocked chrome)
 * Run: npm test
 */

import { jest } from '@jest/globals';
import { MSG, STORAGE_KEYS } from '../../src/shared/constants.js';

// service-worker.js registers its listeners and storage.js resolves the storage
// API at module evaluation — the mock must exist before the dynamic import below.
const mockStore = {};
let onMessage;
let onInstalled;

globalThis.chrome = {
  runtime: {
    onInstalled: { addListener: jest.fn((listener) => (onInstalled = listener)) },
    onMessage: { addListener: jest.fn((listener) => (onMessage = listener)) },
  },
  declarativeNetRequest: { updateEnabledRulesets: jest.fn(async () => {}) },
  tabs: { query: jest.fn(async () => [{ url: 'https://active.example/' }]) },
  storage: {
    sync: {
      get: jest.fn(async (keys) => {
        const result = {};
        for (const k of keys) if (k in mockStore) result[k] = mockStore[k];
        return result;
      }),
      set: jest.fn(async (items) => Object.assign(mockStore, items)),
    },
  },
};

await import('../../src/background/service-worker.js');

/** Send a message through the registered router and await its response. */
function send(msg, sender = {}) {
  return new Promise((resolve) => onMessage(msg, sender, resolve));
}

beforeEach(() => {
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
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
    expect(chrome.tabs.query).not.toHaveBeenCalled();
  });
});

// B-08 (fixed 2026-12-05): the master toggle also switches the static ruleset (block_rules.json).
describe('B-08: master toggle switches the static ruleset', () => {
  test('B-08: SET_ENABLED false disables the static ruleset', async () => {
    expect(await send({ action: MSG.SET_ENABLED, value: false })).toEqual({ ok: true });
    expect(chrome.declarativeNetRequest.updateEnabledRulesets).toHaveBeenCalledWith({
      disableRulesetIds: ['block_rules'],
    });
  });

  test('B-08: SET_ENABLED true enables the static ruleset', async () => {
    await send({ action: MSG.SET_ENABLED, value: true });
    expect(chrome.declarativeNetRequest.updateEnabledRulesets).toHaveBeenCalledWith({
      enableRulesetIds: ['block_rules'],
    });
  });

  // Chrome resets the enabled static rulesets to the manifest on extension update.
  test('B-08: a stored OFF disables the static ruleset after an update', async () => {
    mockStore[STORAGE_KEYS.ENABLED] = false;
    await onInstalled({ reason: 'update' });
    expect(chrome.declarativeNetRequest.updateEnabledRulesets).toHaveBeenCalledWith({
      disableRulesetIds: ['block_rules'],
    });
  });
});
