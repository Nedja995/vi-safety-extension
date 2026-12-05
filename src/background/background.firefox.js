/**
 * @fileoverview MV2 persistent background page — Firefox only.
 * Mirrors service-worker.js behaviour using webRequest API
 * instead of declarativeNetRequest.
 */

/* global browser */

import { STORAGE_KEYS, DEFAULTS, MSG } from '../shared/constants.js';
import { storageSet, getSettings } from '../shared/storage.js';
import { normaliseHost, isInList, blockHost, allowHost } from '../shared/rules.js';

// ─── Install ──────────────────────────────────────────────────────────────────

browser.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install') await storageSet(DEFAULTS);
  if (reason === 'update') {
    const settings = await getSettings();
    await storageSet(settings);
  }
});

// ─── webRequest blocking ──────────────────────────────────────────────────────

browser.webRequest.onBeforeRequest.addListener(
  async (details) => {
    try {
      const settings = await getSettings();
      if (!settings[STORAGE_KEYS.ENABLED]) return { cancel: false };
      const host = normaliseHost(details.url);
      if (isInList(host, settings[STORAGE_KEYS.ALLOWLIST])) return { cancel: false };
      if (isInList(host, settings[STORAGE_KEYS.BLOCKLIST])) {
        // Increment counter
        const count = (settings[STORAGE_KEYS.BLOCK_COUNT] || 0) + 1;
        storageSet({ [STORAGE_KEYS.BLOCK_COUNT]: count }).catch(() => {}); // counter only — never delay blocking
        return { cancel: true };
      }
      return { cancel: false };
    } catch (err) {
      console.error('[VI Safety] onBeforeRequest failed — allowing request (fail-open):', err);
      return { cancel: false };
    }
  },
  { urls: ['<all_urls>'], types: ['main_frame'] },
  ['blocking']
);

// ─── Message Router ───────────────────────────────────────────────────────────

browser.runtime.onMessage.addListener((msg, sender) => {
  return handleMessage(msg, sender).catch((err) => {
    console.error('[VI Safety] Message error:', err);
    return { ok: false, error: err.message };
  });
});

async function handleMessage(msg, sender) {
  const settings = await getSettings();
  switch (msg.action) {
    case MSG.GET_STATE: {
      // B-05: a content script asks for its own tab; the popup has no sender.tab.
      const tab =
        sender.tab ?? (await browser.tabs.query({ active: true, currentWindow: true }))[0];
      const host = tab?.url ? normaliseHost(tab.url) : '';
      return {
        enabled: settings[STORAGE_KEYS.ENABLED],
        host,
        isAllowed: isInList(host, settings[STORAGE_KEYS.ALLOWLIST]),
        isBlocked: isInList(host, settings[STORAGE_KEYS.BLOCKLIST]),
        showWarnings: settings[STORAGE_KEYS.SHOW_WARNINGS],
        blockCount: settings[STORAGE_KEYS.BLOCK_COUNT],
      };
    }
    case MSG.SET_ENABLED:
      await storageSet({ [STORAGE_KEYS.ENABLED]: msg.value });
      return { ok: true };
    case MSG.ALLOW_SITE: {
      const host = normaliseHost(msg.host);
      if (!host) return { ok: false, error: 'Invalid host' };
      const { allowlist, blocklist } = allowHost(
        host,
        settings[STORAGE_KEYS.ALLOWLIST],
        settings[STORAGE_KEYS.BLOCKLIST],
      );
      await storageSet({
        [STORAGE_KEYS.ALLOWLIST]: allowlist,
        [STORAGE_KEYS.BLOCKLIST]: blocklist,
      });
      return { ok: true };
    }
    case MSG.BLOCK_SITE: {
      const host = normaliseHost(msg.host);
      if (!host) return { ok: false, error: 'Invalid host' };
      const { allowlist, blocklist } = blockHost(
        host,
        settings[STORAGE_KEYS.ALLOWLIST],
        settings[STORAGE_KEYS.BLOCKLIST],
      );
      await storageSet({
        [STORAGE_KEYS.ALLOWLIST]: allowlist,
        [STORAGE_KEYS.BLOCKLIST]: blocklist,
      });
      return { ok: true };
    }
    case MSG.UPDATE_CATEGORIES:
      await storageSet({ [STORAGE_KEYS.CATEGORIES]: msg.categories });
      return { ok: true };
    case MSG.GET_STATS:
      return {
        blockCount: settings[STORAGE_KEYS.BLOCK_COUNT],
        allowlist: settings[STORAGE_KEYS.ALLOWLIST],
        blocklist: settings[STORAGE_KEYS.BLOCKLIST],
      };
    default:
      return { error: `Unknown action: ${msg.action}` };
  }
}
