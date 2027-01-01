/**
 * @fileoverview MV2 persistent background page — Firefox only (128+).
 * Mirrors service-worker.js: `declarativeNetRequest` static rulesets and user-list
 * dynamic rules (AD-05). Non-blocking `webRequest` listeners estimate the blocked
 * requests per page, since Firefox has no `getMatchedRules`.
 */

/* global browser */

import {
  STORAGE_KEYS,
  LOCAL_KEYS,
  BLOCKED_TOTAL_DELAY_MS,
  MSG,
  RULE_SCOPE,
  STATIC_RULESET_IDS,
  BLOCK_PAGE_PLAIN_PARAM,
  REMOTE_LISTS_ALARM,
  REMOTE_LISTS_PERIOD_MINUTES,
  REMOTE_LISTS_PUBLIC_KEY,
  REMOTE_LIST_CATEGORIES,
} from '../shared/constants.js';
import {
  storageSet,
  getSettings,
  getSettingsOrThrow,
  localGet,
  localGetOrThrow,
  localSet,
} from '../shared/storage.js';
import {
  normaliseHost,
  isInList,
  blockHost,
  allowHost,
  removeFromList,
  tabHost,
  blockPageCategory,
} from '../shared/rules.js';
import {
  buildUserRules,
  buildCategoryRules,
  USER_RULE_IDS,
  ALL_CATEGORY_RULE_IDS,
} from '../shared/dynamic-rules.js';
import { refreshRemoteLists, isStale } from '../shared/remote-lists.js';
import { createSerialQueue } from '../shared/serial-queue.js';
import { BlockedTotal, TabBlockCounter } from '../shared/request-counter.js';
import { buildCosmeticCss } from '../shared/cosmetic.js';

// ─── Install ──────────────────────────────────────────────────────────────────

browser.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install' || reason === 'update') {
    try {
      // B-27: on install, synced settings may already exist — fill in only what is missing.
      // B-28: a failed read must not save the defaults over them.
      await storageSet(await getSettingsOrThrow());
      await applyRules();
      await applyCategoryRules();
    } catch (err) {
      console.warn(`[ViGuard] Settings check on ${reason} failed:`, err);
    }
  }
  await startRemoteLists().catch((err) => console.warn('[ViGuard] Remote list check failed:', err));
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

/** Options of the block rules (AD-10, B-12); the allowlist for the page rules (B-36). */
const ruleOptions = (settings) => ({
  showWarnings: settings[STORAGE_KEYS.SHOW_WARNINGS],
  blockPageUrl: BLOCK_PAGE_URL,
  plainBlockPageUrl: PLAIN_BLOCK_PAGE_URL,
  pageRuleExceptions: settings[STORAGE_KEYS.ALLOWLIST],
});

// Options writes storage directly, so storage — not the message router — drives the rules.
browser.storage.onChanged.addListener((changes, area) => {
  const changed = (keys) => keys.some((key) => key in changes);
  if (area === 'sync' && changed(RULE_KEYS)) {
    applyRules().catch((err) => console.error('[ViGuard] Rule sync failed:', err));
  }
  if (
    (area === 'sync' && changed(CATEGORY_RULE_KEYS)) ||
    (area === 'local' && changed([LOCAL_KEYS.REMOTE_LISTS]))
  ) {
    applyCategoryRules().catch((err) => console.error('[ViGuard] Category sync failed:', err));
  }
});

/** Every rule update runs through one queue, like `service-worker.js` (B-19 parity, B-23). */
const enqueueRuleSync = createSerialQueue();

/**
 * B-25: tell an open block page which settings the rules now match. It decides from these, not
 * from storage: a newer change may be stored already while its own sync has not run yet.
 * Rejects when no extension page listens: ignored.
 * @param {'user' | 'category'} scope - `RULE_SCOPE` of the finished sync
 * @param {object} settings - the settings that sync applied
 */
function notifyRulesApplied(scope, settings) {
  browser.runtime.sendMessage({ action: MSG.RULES_APPLIED, scope, settings }).catch(() => {});
}

/**
 * Apply the stored settings to the network rules — same as `service-worker.js`:
 * the master toggle switches the static rulesets and the user-list dynamic rules.
 * Queued with the category syncs (`enqueueRuleSync`).
 * @returns {Promise<void>}
 */
function applyRules() {
  return enqueueRuleSync(syncUserRules);
}

/**
 * B-36: the allowlist the category page rules skip, as text. Unknown after a browser start:
 * the first user sync then writes the category rules once.
 * @type {string | undefined}
 */
let _categoryAllowlist;

/** One user-rule sync — see `applyRules`. */
async function syncUserRules() {
  const settings = await getSettings();
  // B-36: before the allowlist rule and the report — an open block page leaves on that report,
  // and a category rule without the exception would bring it back.
  if (String(settings[STORAGE_KEYS.ALLOWLIST]) !== _categoryAllowlist) {
    await writeCategoryRules(settings).catch((err) =>
      console.error('[ViGuard] Category sync failed:', err)
    );
  }
  const enabled = settings[STORAGE_KEYS.ENABLED];
  await browser.declarativeNetRequest.updateEnabledRulesets(
    enabled ? { enableRulesetIds: STATIC_RULESET_IDS } : { disableRulesetIds: STATIC_RULESET_IDS }
  );
  await browser.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: Object.values(USER_RULE_IDS),
    addRules: enabled
      ? buildUserRules(
          settings[STORAGE_KEYS.ALLOWLIST],
          settings[STORAGE_KEYS.BLOCKLIST],
          ruleOptions(settings)
        )
      : [],
  });
  notifyRulesApplied(RULE_SCOPE.USER, settings);
}

// ─── Remote Lists (AD-14) ────────────────────────────────────────────────────

/** Settings that change the category rules. */
const CATEGORY_RULE_KEYS = [
  STORAGE_KEYS.ENABLED,
  STORAGE_KEYS.CATEGORIES,
  STORAGE_KEYS.SHOW_WARNINGS,
];

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== REMOTE_LISTS_ALARM) return;
  updateRemoteLists().catch((err) => console.warn('[ViGuard] Remote list update failed:', err));
});

browser.runtime.onStartup.addListener(() => {
  startRemoteLists().catch((err) => console.warn('[ViGuard] Remote list check failed:', err));
});

/**
 * Schedule the periodic check (alarms may not survive a browser restart) and check
 * now when the last successful check is older than one period.
 * @returns {Promise<void>}
 */
async function startRemoteLists() {
  await browser.alarms.create(REMOTE_LISTS_ALARM, { periodInMinutes: REMOTE_LISTS_PERIOD_MINUTES });
  const checkedAt = (await localGet(LOCAL_KEYS.REMOTE_LISTS_CHECKED_AT))[
    LOCAL_KEYS.REMOTE_LISTS_CHECKED_AT
  ];
  if (isStale(checkedAt, Date.now(), REMOTE_LISTS_PERIOD_MINUTES)) await updateRemoteLists();
}

/**
 * Fetch and verify a newer list; storing it triggers `applyCategoryRules` through
 * `storage.onChanged`. A failure throws and leaves the stored list in force (AD-06).
 * @returns {Promise<void>}
 */
async function updateRemoteLists() {
  const stored = (await localGet(LOCAL_KEYS.REMOTE_LISTS))[LOCAL_KEYS.REMOTE_LISTS];
  const { record, changed } = await refreshRemoteLists(stored, {
    fetchFn: (url, init) => fetch(url, init),
    subtle: crypto.subtle,
    publicKey: REMOTE_LISTS_PUBLIC_KEY,
    categoryIds: REMOTE_LIST_CATEGORIES,
  });
  const checked = { [LOCAL_KEYS.REMOTE_LISTS_CHECKED_AT]: Date.now() };
  await localSet(changed ? { [LOCAL_KEYS.REMOTE_LISTS]: record, ...checked } : checked);
}

/**
 * Apply the stored remote lists to the category rules: only categories that are ON,
 * none while protection is OFF. Queued with the user-rule syncs (`enqueueRuleSync`):
 * an older sync finishing last would undo a newer one — a click can wait for a running
 * category sync (~1 s), like MV3.
 * @returns {Promise<void>}
 */
function applyCategoryRules() {
  return enqueueRuleSync(syncCategoryRules);
}

/** One category sync — see `applyCategoryRules`. */
async function syncCategoryRules() {
  const settings = await getSettings();
  await writeCategoryRules(settings);
  notifyRulesApplied(RULE_SCOPE.CATEGORY, settings);
}

/**
 * Replace the category rules. Only inside a queued sync (B-23).
 * @param {object} settings
 * @returns {Promise<void>}
 */
async function writeCategoryRules(settings) {
  const lists = settings[STORAGE_KEYS.ENABLED]
    ? (await localGet(LOCAL_KEYS.REMOTE_LISTS))[LOCAL_KEYS.REMOTE_LISTS]
    : undefined;
  await browser.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: ALL_CATEGORY_RULE_IDS,
    addRules: lists
      ? buildCategoryRules(
          lists.categories,
          settings[STORAGE_KEYS.CATEGORIES],
          ruleOptions(settings)
        )
      : [],
  });
  _categoryAllowlist = String(settings[STORAGE_KEYS.ALLOWLIST]);
}

// ─── Page Block Counter (AD-05, estimate) ────────────────────────────────────

const blockCounter = new TabBlockCounter();

/** Running total over all pages, from the same estimate. */
const blockedTotal = new BlockedTotal({
  read: async () =>
    (await localGetOrThrow(LOCAL_KEYS.BLOCKED_TOTAL))[LOCAL_KEYS.BLOCKED_TOTAL] ?? 0,
  write: (total) => localSet({ [LOCAL_KEYS.BLOCKED_TOTAL]: total }),
  delayMs: BLOCKED_TOTAL_DELAY_MS,
});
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
  if (!blockCounter.recordError(details)) return;
  showBadge(details.tabId);
  blockedTotal.add();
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
    console.error('[ViGuard] Message error:', err);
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
        // v0.5.3: the popup on a category block page shows BLOCKED · <category>.
        blockedCategory: tab?.url
          ? blockPageCategory(tab.url, BLOCK_PAGE_URL, settings[STORAGE_KEYS.CATEGORIES])
          : null,
        pageBlockCount: tab?.id === undefined ? 0 : blockCounter.count(tab.id),
      };
    }
    case MSG.SET_ENABLED:
      await storageSet({ [STORAGE_KEYS.ENABLED]: msg.value });
      return { ok: true };
    case MSG.ALLOW_SITE: {
      const host = normaliseHost(msg.host);
      if (!host) return { ok: false, error: 'Invalid host' };
      const stored = await getSettingsOrThrow(); // B-28
      const { allowlist, blocklist } = allowHost(
        host,
        stored[STORAGE_KEYS.ALLOWLIST],
        stored[STORAGE_KEYS.BLOCKLIST]
      );
      await storageSet({
        [STORAGE_KEYS.ALLOWLIST]: allowlist,
        [STORAGE_KEYS.BLOCKLIST]: blocklist,
      });
      // Answer after the rules match the lists: the block page navigates right away.
      await applyRules();
      return { ok: true };
    }
    case MSG.PROTECT_SITE: {
      const host = normaliseHost(msg.host);
      if (!host) return { ok: false, error: 'Invalid host' };
      const stored = await getSettingsOrThrow(); // B-28
      await storageSet({
        [STORAGE_KEYS.ALLOWLIST]: removeFromList(host, stored[STORAGE_KEYS.ALLOWLIST]),
      });
      // Answer after the rules match the lists, like ALLOW_SITE.
      await applyRules();
      return { ok: true };
    }

    case MSG.BLOCK_SITE: {
      const host = normaliseHost(msg.host);
      if (!host) return { ok: false, error: 'Invalid host' };
      const stored = await getSettingsOrThrow(); // B-28
      const { allowlist, blocklist } = blockHost(
        host,
        stored[STORAGE_KEYS.ALLOWLIST],
        stored[STORAGE_KEYS.BLOCKLIST]
      );
      await storageSet({
        [STORAGE_KEYS.ALLOWLIST]: allowlist,
        [STORAGE_KEYS.BLOCKLIST]: blocklist,
      });
      // Answer after the rules match the lists: the block page navigates right away.
      await applyRules();
      return { ok: true };
    }
    case MSG.CLOSE_TAB: // B-30: content scripts have no `tabs` API
      await browser.tabs.remove(sender.tab.id);
      return { ok: true };
    case MSG.INJECT_COSMETIC:
      return injectCosmetic(sender, settings);
    case MSG.UPDATE_CATEGORIES:
      await storageSet({ [STORAGE_KEYS.CATEGORIES]: msg.categories });
      return { ok: true };
    case MSG.GET_STATS:
      return {
        allowlist: settings[STORAGE_KEYS.ALLOWLIST],
        blocklist: settings[STORAGE_KEYS.BLOCKLIST],
      };
    case MSG.GET_BLOCKED_TOTAL:
      return { blockedTotal: await blockedTotal.current() };
    default:
      return { error: `Unknown action: ${msg.action}` };
  }
}
