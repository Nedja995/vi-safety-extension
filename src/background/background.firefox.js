/**
 * @fileoverview MV2 persistent background page — Firefox only (128+).
 * Mirrors service-worker.js: `declarativeNetRequest` static rulesets and user-list
 * dynamic rules (AD-05). Non-blocking `webRequest` listeners estimate the blocked
 * requests per page, since Firefox has no `getMatchedRules`.
 */

/* global browser */

import {
  STORAGE_KEYS,
  DEFAULTS,
  MSG,
  STATIC_RULESET_IDS,
  BLOCK_PAGE_PLAIN_PARAM,
} from '../shared/constants.js';
import { storageSet, getSettings } from '../shared/storage.js';
import { normaliseHost, isInList, blockHost, allowHost, tabHost } from '../shared/rules.js';
import { buildUserRules, USER_RULE_IDS } from '../shared/dynamic-rules.js';
import { TabBlockCounter } from '../shared/request-counter.js';
import { buildCosmeticCss } from '../shared/cosmetic.js';

// ─── Install ──────────────────────────────────────────────────────────────────

browser.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install') await storageSet(DEFAULTS);
  if (reason === 'update') {
    const settings = await getSettings();
    await storageSet(settings);
    await applyRules();
  }
});

// ─── Rule Sync (AD-05) ────────────────────────────────────────────────────────

/** Settings that change the network rules. */
const RULE_KEYS = [
  STORAGE_KEYS.ENABLED,
  STORAGE_KEYS.ALLOWLIST,
  STORAGE_KEYS.BLOCKLIST,
  STORAGE_KEYS.SHOW_WARNINGS,
];

/** Block page (AD-10): full page with warnings ON, plain page with warnings OFF (B-12). */
const BLOCK_PAGE_URL = browser.runtime.getURL('blockpage/blockpage.html');
const PLAIN_BLOCK_PAGE_URL = `${BLOCK_PAGE_URL}?${BLOCK_PAGE_PLAIN_PARAM}`;

// Options writes storage directly, so storage — not the message router — drives the rules.
browser.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !RULE_KEYS.some((key) => key in changes)) return;
  applyRules().catch((err) => console.error('[VI Safety] Rule sync failed:', err));
});

/**
 * Apply the stored settings to the network rules — same as `service-worker.js`:
 * the master toggle switches the static rulesets and the user-list dynamic rules.
 * @returns {Promise<void>}
 */
async function applyRules() {
  const settings = await getSettings();
  const enabled = settings[STORAGE_KEYS.ENABLED];
  await browser.declarativeNetRequest.updateEnabledRulesets(
    enabled ? { enableRulesetIds: STATIC_RULESET_IDS } : { disableRulesetIds: STATIC_RULESET_IDS }
  );
  await browser.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: Object.values(USER_RULE_IDS),
    addRules: enabled
      ? buildUserRules(settings[STORAGE_KEYS.ALLOWLIST], settings[STORAGE_KEYS.BLOCKLIST], {
          showWarnings: settings[STORAGE_KEYS.SHOW_WARNINGS],
          blockPageUrl: BLOCK_PAGE_URL,
          plainBlockPageUrl: PLAIN_BLOCK_PAGE_URL,
        })
      : [],
  });
}

// ─── Page Block Counter (AD-05, estimate) ────────────────────────────────────

const blockCounter = new TabBlockCounter();
const ALL_URLS = { urls: ['<all_urls>'] };

/**
 * Toolbar badge = the tab's count — Firefox has no `displayActionCountAsBadgeText`
 * (MV3 badge, B-09). Empty at 0. The tab may already be closed; the badge is cosmetic.
 * @param {number} tabId
 */
function showBadge(tabId) {
  const count = blockCounter.count(tabId);
  browser.browserAction.setBadgeText({ tabId, text: count ? String(count) : '' }).catch(() => {});
}

browser.webRequest.onSendHeaders.addListener(
  ({ requestId }) => blockCounter.markSent(requestId),
  ALL_URLS
);
browser.webRequest.onCompleted.addListener(
  ({ requestId }) => blockCounter.forget(requestId),
  ALL_URLS
);
browser.webRequest.onErrorOccurred.addListener((details) => {
  if (blockCounter.recordError(details)) showBadge(details.tabId);
}, ALL_URLS);
browser.webRequest.onBeforeRequest.addListener(
  ({ tabId }) => {
    blockCounter.resetTab(tabId);
    showBadge(tabId);
  },
  { ...ALL_URLS, types: ['main_frame'] }
);
browser.tabs.onRemoved.addListener((tabId) => blockCounter.resetTab(tabId));

// ─── Element Hiding (AD-12) ──────────────────────────────────────────────────

/** Packaged selector data — static, read once per background page. */
let _cosmetic;

/** @returns {Promise<object>} `src/rules/cosmetic.json` */
function loadCosmetic() {
  _cosmetic ??= fetch(browser.runtime.getURL('rules/cosmetic.json'))
    .then((response) => response.json())
    .catch((err) => {
      _cosmetic = undefined;
      throw err;
    });
  return _cosmetic;
}

/**
 * Insert the hiding stylesheet into the sending frame — same decision as
 * `service-worker.js`; Firefox MV2 uses `tabs.insertCSS` with a user-origin sheet,
 * which overrides page CSS and is not subject to the page's CSP.
 * @param {browser.runtime.MessageSender} sender
 * @param {object} settings
 * @returns {Promise<{ ok: true, injected: boolean }>}
 */
async function injectCosmetic(sender, settings) {
  // Web pages only — `normaliseHost` also accepts single-label hosts such as `about:` pages.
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
  await browser.tabs.insertCSS(sender.tab.id, {
    code: css,
    cssOrigin: 'user',
    frameId: sender.frameId ?? 0,
    runAt: 'document_start',
  });
  return { ok: true, injected: true };
}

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
      const host = tab?.url ? tabHost(tab.url, BLOCK_PAGE_URL) : ''; // B-16
      return {
        enabled: settings[STORAGE_KEYS.ENABLED],
        host,
        isAllowed: isInList(host, settings[STORAGE_KEYS.ALLOWLIST]),
        isBlocked: isInList(host, settings[STORAGE_KEYS.BLOCKLIST]),
        showWarnings: settings[STORAGE_KEYS.SHOW_WARNINGS],
        blockCount: settings[STORAGE_KEYS.BLOCK_COUNT],
        pageBlockCount: tab?.id === undefined ? 0 : blockCounter.count(tab.id),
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
        settings[STORAGE_KEYS.BLOCKLIST]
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
        settings[STORAGE_KEYS.BLOCKLIST]
      );
      await storageSet({
        [STORAGE_KEYS.ALLOWLIST]: allowlist,
        [STORAGE_KEYS.BLOCKLIST]: blocklist,
      });
      // Answer after the rules match the lists: the block page navigates right away.
      await applyRules();
      return { ok: true };
    }
    case MSG.INJECT_COSMETIC:
      return injectCosmetic(sender, settings);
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
