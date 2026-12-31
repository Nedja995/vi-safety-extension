/**
 * @fileoverview Cross-browser storage wrapper.
 * Settings: chrome.storage.sync only (AD-04). No fallback to local — the stores
 * would diverge (B-13). Large datasets (the remote lists, AD-14): storage.local.
 * and supports the webextension-polyfill in Firefox.
 */

import { DEFAULTS, STORAGE_READ_ERROR, STORAGE_WRITE_ERROR } from './constants.js';

const _api = (() => {
  if (typeof browser !== 'undefined' && browser.storage) return browser.storage;
  if (typeof chrome !== 'undefined' && chrome.storage) return chrome.storage;
  throw new Error('[ViGuard] No storage API available.');
})();

/**
 * Get one or more keys from sync storage. On error returns `{}` so callers
 * fall back to defaults (fail-open, AD-06).
 * @param {string|string[]} keys
 * @returns {Promise<object>}
 */
export async function storageGet(keys) {
  try {
    return await _api.sync.get(keys);
  } catch (err) {
    console.warn('[ViGuard] storage.sync read failed — using defaults:', err);
    return {};
  }
}

/**
 * Set values in sync storage.
 * @param {object} items
 * @returns {Promise<void>}
 * @throws {Error} `STORAGE_WRITE_ERROR` (original error as `cause`) when the write fails, e.g. quota
 */
export async function storageSet(items) {
  try {
    await _api.sync.set(items);
  } catch (err) {
    throw new Error(STORAGE_WRITE_ERROR, { cause: err });
  }
}

/**
 * Get keys from local storage (large datasets, AD-04). On error returns `{}` (fail-open, AD-06).
 * @param {string|string[]} keys
 * @returns {Promise<object>}
 */
export async function localGet(keys) {
  try {
    return await _api.local.get(keys);
  } catch (err) {
    console.warn('[ViGuard] storage.local read failed:', err);
    return {};
  }
}

/**
 * Like `localGet`, but a failed read throws. Use it before writing a value derived from
 * the stored one.
 * @param {string|string[]} keys
 * @returns {Promise<object>}
 * @throws {Error} `STORAGE_READ_ERROR` (original error as `cause`)
 */
export async function localGetOrThrow(keys) {
  try {
    return await _api.local.get(keys);
  } catch (err) {
    throw new Error(STORAGE_READ_ERROR, { cause: err });
  }
}

/**
 * Set values in local storage.
 * @param {object} items
 * @returns {Promise<void>}
 * @throws {Error} `STORAGE_WRITE_ERROR` (original error as `cause`) when the write fails, e.g. quota
 */
export async function localSet(items) {
  try {
    await _api.local.set(items);
  } catch (err) {
    throw new Error(STORAGE_WRITE_ERROR, { cause: err });
  }
}

/**
 * Get all settings, merging stored values over defaults.
 * @returns {Promise<object>}
 */
export async function getSettings() {
  const stored = await storageGet(Object.keys(DEFAULTS));
  return { ...DEFAULTS, ...stored };
}

/**
 * Like `getSettings`, but a failed read throws. Use it before writing a value
 * derived from the settings: saving the defaults would erase the user's lists (B-28).
 * @returns {Promise<object>}
 * @throws {Error} `STORAGE_READ_ERROR` (original error as `cause`)
 */
export async function getSettingsOrThrow() {
  try {
    return { ...DEFAULTS, ...(await _api.sync.get(Object.keys(DEFAULTS))) };
  } catch (err) {
    throw new Error(STORAGE_READ_ERROR, { cause: err });
  }
}

/**
 * Merge partial settings update.
 * @param {object} partial
 */
export async function updateSettings(partial) {
  await storageSet(partial);
}
