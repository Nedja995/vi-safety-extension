/**
 * @fileoverview Unit tests — storage.js (mocked)
 * Run: npm test
 */

import { jest } from '@jest/globals';
import {
  DEFAULTS,
  STORAGE_KEYS,
  STORAGE_READ_ERROR,
  STORAGE_WRITE_ERROR,
} from '../../src/shared/constants.js';

// storage.js resolves the storage API at module evaluation, and static ESM
// imports are hoisted above this file's body — so the mock must exist before
// storage.js is loaded via dynamic import below.
const mockStore = {};
const mockLocal = {};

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
      get: jest.fn(async (keys) => (keys in mockLocal ? { [keys]: mockLocal[keys] } : {})),
      set: jest.fn(async (items) => Object.assign(mockLocal, items)),
    },
  },
};

const {
  storageGet,
  storageSet,
  getSettings,
  getSettingsOrThrow,
  updateSettings,
  localGet,
  localGetOrThrow,
  localSet,
} = await import('../../src/shared/storage.js');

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

  test('round-trips several keys in one write', async () => {
    const items = {
      [STORAGE_KEYS.ENABLED]: false,
      [STORAGE_KEYS.ALLOWLIST]: ['a.com'],
      [STORAGE_KEYS.BLOCKLIST]: ['b.com'],
    };
    await storageSet(items);
    expect(await storageGet(Object.keys(items))).toEqual(items);
  });

  test('a shortened list overwrites the stored list', async () => {
    await storageSet({ [STORAGE_KEYS.BLOCKLIST]: ['a.com', 'b.com'] });
    await storageSet({ [STORAGE_KEYS.BLOCKLIST]: ['b.com'] });
    const result = await storageGet([STORAGE_KEYS.BLOCKLIST]);
    expect(result[STORAGE_KEYS.BLOCKLIST]).toEqual(['b.com']);
  });
});

describe('updateSettings', () => {
  test('writes the partial and keeps other stored keys', async () => {
    await storageSet({ [STORAGE_KEYS.ALLOWLIST]: ['a.com'] });
    await updateSettings({ [STORAGE_KEYS.ENABLED]: false });
    const settings = await getSettings();
    expect(settings[STORAGE_KEYS.ENABLED]).toBe(false);
    expect(settings[STORAGE_KEYS.ALLOWLIST]).toEqual(['a.com']);
  });

  test('reports a failed write', async () => {
    chrome.storage.sync.set.mockRejectedValueOnce(new Error('QUOTA_BYTES quota exceeded'));
    await expect(updateSettings({ [STORAGE_KEYS.ENABLED]: false })).rejects.toThrow(
      STORAGE_WRITE_ERROR
    );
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

// B-28: for a change derived from the settings — defaults must not replace unread lists.
describe('getSettingsOrThrow', () => {
  test('merges stored over defaults', async () => {
    await storageSet({ [STORAGE_KEYS.ALLOWLIST]: ['a.com'] });
    expect(await getSettingsOrThrow()).toEqual({
      ...DEFAULTS,
      [STORAGE_KEYS.ALLOWLIST]: ['a.com'],
    });
  });

  test('B-28: a failed read throws STORAGE_READ_ERROR with the cause', async () => {
    const cause = new Error('sync unavailable');
    chrome.storage.sync.get.mockRejectedValueOnce(cause);
    await expect(getSettingsOrThrow()).rejects.toMatchObject({
      message: STORAGE_READ_ERROR,
      cause,
    });
  });
});

// B-13 (fixed 2026-12-05): no silent storage.local fallback — a failed write
// is reported, a failed read falls back to defaults.
describe('B-13: no silent storage.local fallback', () => {
  test('B-13: a failed sync write is reported, not redirected to local', async () => {
    chrome.storage.sync.set.mockRejectedValueOnce(new Error('QUOTA_BYTES_PER_ITEM quota exceeded'));
    await expect(storageSet({ [STORAGE_KEYS.ENABLED]: false })).rejects.toThrow(
      STORAGE_WRITE_ERROR
    );
    expect(chrome.storage.local.set).not.toHaveBeenCalled();
  });
  test('B-13: a failed sync read returns defaults without reading local', async () => {
    chrome.storage.sync.get.mockRejectedValueOnce(new Error('sync unavailable'));
    expect(await getSettings()).toEqual(DEFAULTS);
    expect(chrome.storage.local.get).not.toHaveBeenCalled();
  });
});

// AD-04 / AD-14: large datasets (the remote lists) live in storage.local.
describe('localGet / localSet', () => {
  test('round-trip through storage.local, not storage.sync', async () => {
    await localSet({ vi_remote_lists: { version: 1 } });
    expect(await localGet('vi_remote_lists')).toEqual({ vi_remote_lists: { version: 1 } });
    expect(chrome.storage.sync.set).not.toHaveBeenCalled();
  });

  test('a failed read returns {} (fail-open)', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    chrome.storage.local.get.mockRejectedValueOnce(new Error('broken'));
    expect(await localGet('vi_remote_lists')).toEqual({});
    warn.mockRestore();
  });

  test('localGetOrThrow reads the value and reports a failed read', async () => {
    await localSet({ vi_blocked_total: 5 });
    expect(await localGetOrThrow('vi_blocked_total')).toEqual({ vi_blocked_total: 5 });
    const cause = new Error('broken');
    chrome.storage.local.get.mockRejectedValueOnce(cause);
    await expect(localGetOrThrow('vi_blocked_total')).rejects.toMatchObject({
      message: STORAGE_READ_ERROR,
      cause,
    });
  });

  test('a failed write throws STORAGE_WRITE_ERROR with the cause', async () => {
    const cause = new Error('QUOTA_BYTES quota exceeded');
    chrome.storage.local.set.mockRejectedValueOnce(cause);
    await expect(localSet({ vi_remote_lists: {} })).rejects.toMatchObject({
      message: STORAGE_WRITE_ERROR,
      cause,
    });
  });
});
