/**
 * @fileoverview Unit tests — storage.js (mocked)
 * Run: npm test
 */

import { jest } from '@jest/globals';
import { DEFAULTS, STORAGE_KEYS } from '../../src/shared/constants.js';

// storage.js resolves the storage API at module evaluation, and static ESM
// imports are hoisted above this file's body — so the mock must exist before
// storage.js is loaded via dynamic import below.
const mockStore = {};

globalThis.chrome = {
  storage: {
    sync: {
      get: jest.fn(async (keys) => {
        const result = {};
        const keyList = Array.isArray(keys) ? keys : Object.keys(keys);
        for (const k of keyList) if (k in mockStore) result[k] = mockStore[k];
        return result;
      }),
      set: jest.fn(async (items) => Object.assign(mockStore, items)),
    },
    local: {
      get: jest.fn(async () => ({})),
      set: jest.fn(async () => {}),
    },
  },
};

const { storageGet, storageSet, getSettings } = await import('../../src/shared/storage.js');

beforeEach(() => {
  Object.keys(mockStore).forEach((k) => delete mockStore[k]);
  jest.clearAllMocks();
});

describe('storageSet / storageGet', () => {
  test('round-trips a value', async () => {
    await storageSet({ [STORAGE_KEYS.ENABLED]: false });
    const result = await storageGet([STORAGE_KEYS.ENABLED]);
    expect(result[STORAGE_KEYS.ENABLED]).toBe(false);
  });
});

describe('getSettings', () => {
  test('returns defaults when storage empty', async () => {
    const settings = await getSettings();
    expect(settings[STORAGE_KEYS.ENABLED]).toBe(DEFAULTS[STORAGE_KEYS.ENABLED]);
  });

  test('merges stored over defaults', async () => {
    await storageSet({ [STORAGE_KEYS.ENABLED]: false });
    const settings = await getSettings();
    expect(settings[STORAGE_KEYS.ENABLED]).toBe(false);
    // Other defaults still present
    expect(Array.isArray(settings[STORAGE_KEYS.ALLOWLIST])).toBe(true);
  });
});
