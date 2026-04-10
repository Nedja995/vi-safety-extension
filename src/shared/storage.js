/**
 * @fileoverview Cross-browser storage wrapper.
 * Abstracts chrome.storage.sync with fallback to local,
 * and supports the webextension-polyfill in Firefox.
 */

import { DEFAULTS } from './constants.js';

const _api = (() => {
  if (typeof browser !== 'undefined' && browser.storage) return browser.storage;
  if (typeof chrome !== 'undefined' && chrome.storage) return chrome.storage;
  throw new Error('[VI Safety] No storage API available.');
})();

/**
 * Get one or more keys from sync storage (falls back to local).
 * @param {string|string[]} keys
 * @returns {Promise<object>}
 */
export async function storageGet(keys) {
  try {
    return await _api.sync.get(keys);
  } catch {
    return _api.local.get(keys);
  }
}

/**
 * Set values in sync storage (falls back to local).
 * @param {object} items
 * @returns {Promise<void>}
 */
export async function storageSet(items) {
  try {
    await _api.sync.set(items);
  } catch {
    await _api.local.set(items);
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
