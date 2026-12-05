/**
 * @fileoverview Cross-browser storage wrapper.
 * Single store: chrome.storage.sync (AD-04). No fallback to local — the stores
 * would diverge (B-13).
 * and supports the webextension-polyfill in Firefox.
 */

import { DEFAULTS, STORAGE_WRITE_ERROR } from './constants.js';

const _api = (() => {
  if (typeof browser !== 'undefined' && browser.storage) return browser.storage;
  if (typeof chrome !== 'undefined' && chrome.storage) return chrome.storage;
  throw new Error('[VI Safety] No storage API available.');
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
    console.warn('[VI Safety] storage.sync read failed — using defaults:', err);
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
 * Get all settings, merging stored values over defaults.
 * @returns {Promise<object>}
 */
export async function getSettings() {
  const stored = await storageGet(Object.keys(DEFAULTS));
  return { ...DEFAULTS, ...stored };
}

/**
 * Merge partial settings update.
 * @param {object} partial
 */
export async function updateSettings(partial) {
  await storageSet(partial);
}
