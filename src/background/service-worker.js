/**
 * @fileoverview MV3 Service Worker — Chrome, Edge, Safari.
 * Handles install/update lifecycle, message routing, and
 * runtime declarativeNetRequest rule management.
 */

import { STORAGE_KEYS, DEFAULTS, MSG, STATIC_RULESET_ID } from '../shared/constants.js';
import { storageSet, getSettings } from '../shared/storage.js';
import { normaliseHost, isInList, blockHost, allowHost } from '../shared/rules.js';

// ─── Install / Update ────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install') {
    await storageSet(DEFAULTS);
    console.info('[VI Safety] Installed — defaults written.');
  }
  if (reason === 'update') {
    // Migrate: merge new defaults without clobbering user data
    const settings = await getSettings();
    await storageSet(settings);
    await applyStaticRuleset(settings[STORAGE_KEYS.ENABLED]);
    console.info('[VI Safety] Updated — settings migrated.');
  }
});

// ─── Static Ruleset ───────────────────────────────────────────────────────────

/**
 * Switch the static ruleset with the master toggle (B-08). Chrome keeps the
 * enabled set across restarts but resets it to the manifest on extension update.
 * @param {boolean} enabled
 * @returns {Promise<void>}
 */
async function applyStaticRuleset(enabled) {
  const ids = [STATIC_RULESET_ID];
  await chrome.declarativeNetRequest.updateEnabledRulesets(
    enabled ? { enableRulesetIds: ids } : { disableRulesetIds: ids }
  );
}

// ─── Message Router ───────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  handleMessage(msg, sender).then(sendResponse).catch((err) => {
    console.error('[VI Safety] Message error:', err);
    sendResponse({ ok: false, error: err.message });
  });
  return true; // keep channel open for async response
});

// ─── Message Handler ──────────────────────────────────────────────────────────

async function handleMessage(msg, sender) {
  const settings = await getSettings();

  switch (msg.action) {
    case MSG.GET_STATE: {
      // B-05: a content script asks for its own tab; the popup has no sender.tab.
      const tab =
        sender.tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
      const host = tab?.url ? normaliseHost(tab.url) : '';
      return {
        enabled: settings[STORAGE_KEYS.ENABLED],
        host,
        isAllowed: isInList(host, settings[STORAGE_KEYS.ALLOWLIST]),
        isBlocked: isInList(host, settings[STORAGE_KEYS.BLOCKLIST]),
        blockCount: settings[STORAGE_KEYS.BLOCK_COUNT],
      };
    }

    case MSG.SET_ENABLED:
      await storageSet({ [STORAGE_KEYS.ENABLED]: msg.value });
      await applyStaticRuleset(msg.value);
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
