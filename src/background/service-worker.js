/**
 * @fileoverview MV3 Service Worker — Chrome, Edge, Safari.
 * Handles install/update lifecycle, message routing, and
 * runtime declarativeNetRequest rule management.
 */

import { STORAGE_KEYS, DEFAULTS, MSG, STATIC_RULESET_IDS } from '../shared/constants.js';
import { storageSet, getSettings } from '../shared/storage.js';
import { normaliseHost, isInList, blockHost, allowHost, tabHost } from '../shared/rules.js';
import { buildUserRules, USER_RULE_IDS } from '../shared/dynamic-rules.js';
import { buildCosmeticCss } from '../shared/cosmetic.js';

// ─── Install / Update ────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  // B-09: the browser counts blocked requests per tab and shows them as the badge (AD-05).
  await chrome.declarativeNetRequest.setExtensionActionOptions({
    displayActionCountAsBadgeText: true,
  });
  if (reason === 'install') {
    await storageSet(DEFAULTS);
    console.info('[VI Safety] Installed — defaults written.');
  }
  if (reason === 'update') {
    // Migrate: merge new defaults without clobbering user data
    const settings = await getSettings();
    await storageSet(settings);
    await applyRules();
    console.info('[VI Safety] Updated — settings migrated.');
  }
});

// ─── Rule Sync ────────────────────────────────────────────────────────────────

/** Settings that change the network rules. */
const RULE_KEYS = [
  STORAGE_KEYS.ENABLED,
  STORAGE_KEYS.ALLOWLIST,
  STORAGE_KEYS.BLOCKLIST,
  STORAGE_KEYS.SHOW_WARNINGS,
];

/** Block page (AD-10) — redirect target of the blocklist `main_frame` rule. */
const BLOCK_PAGE_URL = chrome.runtime.getURL('blockpage/blockpage.html');

// Options writes storage directly, so storage — not the message router — drives the rules.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !RULE_KEYS.some((key) => key in changes)) return;
  applyRules().catch((err) => console.error('[VI Safety] Rule sync failed:', err));
});

/**
 * Apply the stored settings to the network rules (AD-05): the master toggle
 * switches the static ruleset (B-08) and the user-list dynamic rules. Chrome
 * resets the enabled static rulesets to the manifest on extension update.
 * Removing the fixed rule ids (instead of reading the current rules) keeps each
 * update atomic, so overlapping syncs cannot add the same id twice.
 * @returns {Promise<void>}
 */
async function applyRules() {
  const settings = await getSettings();
  const enabled = settings[STORAGE_KEYS.ENABLED];
  await chrome.declarativeNetRequest.updateEnabledRulesets(
    enabled ? { enableRulesetIds: STATIC_RULESET_IDS } : { disableRulesetIds: STATIC_RULESET_IDS }
  );
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: Object.values(USER_RULE_IDS),
    addRules: enabled
      ? buildUserRules(settings[STORAGE_KEYS.ALLOWLIST], settings[STORAGE_KEYS.BLOCKLIST], {
          showWarnings: settings[STORAGE_KEYS.SHOW_WARNINGS],
          blockPageUrl: BLOCK_PAGE_URL,
        })
      : [],
  });
}

// ─── Element Hiding (AD-12) ──────────────────────────────────────────────────

/** Packaged selector data — static, so caching it is safe; re-read after the worker restarts. */
let _cosmetic;

/** @returns {Promise<object>} `src/rules/cosmetic.json` */
function loadCosmetic() {
  _cosmetic ??= fetch(chrome.runtime.getURL('rules/cosmetic.json'))
    .then((response) => response.json())
    .catch((err) => {
      _cosmetic = undefined;
      throw err;
    });
  return _cosmetic;
}

/**
 * Insert the hiding stylesheet into the sending frame. A user-origin sheet
 * overrides page CSS and is not subject to the page's CSP.
 * @param {chrome.runtime.MessageSender} sender
 * @param {object} settings
 * @returns {Promise<{ ok: true, injected: boolean }>}
 */
async function injectCosmetic(sender, settings) {
  // Web pages only — `normaliseHost` also accepts single-label hosts such as `chrome://settings`.
  const host = /^https?:/.test(sender.url ?? '') ? normaliseHost(sender.url) : '';
  if (
    !settings[STORAGE_KEYS.ENABLED] ||
    !host ||
    sender.tab?.id === undefined ||
    isInList(host, settings[STORAGE_KEYS.ALLOWLIST])
  ) {
    return { ok: true, injected: false };
  }
  const css = buildCosmeticCss(await loadCosmetic(), host);
  if (!css) return { ok: true, injected: false };
  await chrome.scripting.insertCSS({
    target: { tabId: sender.tab.id, frameIds: [sender.frameId ?? 0] },
    css,
    origin: 'USER',
  });
  return { ok: true, injected: true };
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
      const host = tab?.url ? tabHost(tab.url, BLOCK_PAGE_URL) : ''; // B-16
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
      // Answer after the rules match the lists: the block page navigates right away.
      await applyRules();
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
      // Answer after the rules match the lists: the block page navigates right away.
      await applyRules();
      return { ok: true };
    }

    case MSG.UPDATE_CATEGORIES:
      await storageSet({ [STORAGE_KEYS.CATEGORIES]: msg.categories });
      return { ok: true };

    case MSG.INJECT_COSMETIC:
      return injectCosmetic(sender, settings);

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
