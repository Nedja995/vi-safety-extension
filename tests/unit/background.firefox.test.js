/**
 * @fileoverview Unit tests — background.firefox.js message router (MV2, mocked browser)
 * Run: npm test
 */

import { jest } from '@jest/globals';
import { MSG, STORAGE_KEYS } from '../../src/shared/constants.js';

// background.firefox.js registers its listeners and storage.js resolves the
// storage API at module evaluation — the mock must exist before the dynamic import below.
const mockStore = {};
let onMessage;

globalThis.browser = {
  runtime: {
    onInstalled: { addListener: jest.fn() },
    onMessage: { addListener: jest.fn((listener) => (onMessage = listener)) },
  },
  webRequest: { onBeforeRequest: { addListener: jest.fn() } },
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

await import('../../src/background/background.firefox.js');

beforeEach(() => {
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  jest.clearAllMocks();
});

describe('GET_STATE', () => {
  test('answers for the active tab when the sender has no tab (popup)', async () => {
    expect((await onMessage({ action: MSG.GET_STATE }, {})).host).toBe('active.example');
  });

  // B-05 (fixed 2026-12-05): a content script gets the state of its own tab, not the active tab.
  test('B-05: answers for sender.tab when a content script asks', async () => {
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['loading.example'];
    const state = await onMessage(
      { action: MSG.GET_STATE },
      { tab: { url: 'https://loading.example/page' } }
    );
    expect(state.host).toBe('loading.example');
    expect(state.isBlocked).toBe(true);
    expect(browser.tabs.query).not.toHaveBeenCalled();
  });
});
