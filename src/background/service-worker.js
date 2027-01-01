/**
 * @fileoverview MV3 Service Worker — Chrome, Edge, Safari.
 * Handles install/update lifecycle, message routing, and
 * runtime declarativeNetRequest rule management.
 */

import {
  STORAGE_KEYS,
  LOCAL_KEYS,
  BLOCKED_TOTAL_DELAY_MS,
  MSG,
  RULE_SCOPE,
  STATIC_RULESET_IDS,
  REMOTE_LISTS_ALARM,
  REMOTE_LISTS_PERIOD_MINUTES,
  REMOTE_LISTS_PUBLIC_KEY,
  REMOTE_LIST_CATEGORIES,
  BLOCK_PAGE_PLAIN_PARAM,
  BLOCK_PAGE_CATEGORY_PARAM,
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
  removeCovering,
  tabHost,
  listedCategory,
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
import { BlockedTotal, isBlockedSubresource } from '../shared/request-counter.js';
import { buildCosmeticCss } from '../shared/cosmetic.js';

// ─── Install / Update ────────────────────────────────────────────────────────

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  // B-09: the browser counts blocked requests per tab and shows them as the badge (AD-05).
  await chrome.declarativeNetRequest.setExtensionActionOptions({
    displayActionCountAsBadgeText: true,
  });
  if (reason === 'install' || reason === 'update') {
    try {
      // B-27: on install, synced settings may already exist — fill in only what is missing.
      // B-28: a failed read must not save the defaults over them.
      await storageSet(await getSettingsOrThrow());
      await applyRules();
      await applyCategoryRules();
      console.info(`[ViGuard] Settings checked on ${reason}.`);
    } catch (err) {
      console.warn(`[ViGuard] Settings check on ${reason} failed:`, err);
    }
  }
  await startRemoteLists().catch((err) => console.warn('[ViGuard] Remote list check failed:', err));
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

/** Block page options of the redirect rules (AD-10). */
const ruleOptions = (settings) => ({
  showWarnings: settings[STORAGE_KEYS.SHOW_WARNINGS],
  blockPageUrl: BLOCK_PAGE_URL,
});

// Options writes storage directly, so storage — not the message router — drives the rules.
chrome.storage.onChanged.addListener((changes, area) => {
  const changed = (keys) => keys.some((key) => key in changes);
  if (area === 'sync' && changed(RULE_KEYS)) {
    applyRules().catch((err) =>
      console.error(`[ViGuard] Rule sync failed: ${err?.message ?? err}`, err)
    );
  }
  if (
    (area === 'sync' && changed(CATEGORY_RULE_KEYS)) ||
    (area === 'local' && changed([LOCAL_KEYS.REMOTE_LISTS]))
  ) {
    applyCategoryRules().catch((err) =>
      console.error(`[ViGuard] Category sync failed: ${err?.message ?? err}`, err)
    );
  }
});

/** Every rule update runs through one queue — Safari fails overlapping DNR calls (B-19, B-23). */
const enqueueRuleSync = createSerialQueue();

/**
 * B-25: tell an open block page which settings the rules now match. It decides from these, not
 * from storage: a newer change may be stored already while its own sync has not run yet.
 * Rejects when no extension page listens: ignored.
 * @param {'user' | 'category'} scope - `RULE_SCOPE` of the finished sync
 * @param {object} settings - the settings that sync applied
 */
function notifyRulesApplied(scope, settings) {
  chrome.runtime.sendMessage({ action: MSG.RULES_APPLIED, scope, settings }).catch(() => {});
}

/**
 * Apply the stored settings to the network rules (AD-05): the master toggle
 * switches the static ruleset (B-08) and the user-list dynamic rules. Chrome
 * resets the enabled static rulesets to the manifest on extension update.
 * Queued with the category syncs (`enqueueRuleSync`, B-19, B-23).
 * @returns {Promise<void>}
 */
function applyRules() {
  return enqueueRuleSync(syncUserRules);
}

/** One user-rule sync — see `applyRules`. */
async function syncUserRules() {
  const settings = await getSettings();
  const enabled = settings[STORAGE_KEYS.ENABLED];
  await chrome.declarativeNetRequest.updateEnabledRulesets(
    enabled ? { enableRulesetIds: STATIC_RULESET_IDS } : { disableRulesetIds: STATIC_RULESET_IDS }
  );
  await chrome.declarativeNetRequest.updateDynamicRules({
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

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== REMOTE_LISTS_ALARM) return;
  updateRemoteLists().catch((err) => console.warn('[ViGuard] Remote list update failed:', err));
});

chrome.runtime.onStartup.addListener(() => {
  startRemoteLists().catch((err) => console.warn('[ViGuard] Remote list check failed:', err));
});

/**
 * Schedule the periodic check (alarms may not survive a browser restart) and check
 * now when the last successful check is older than one period.
 * @returns {Promise<void>}
 */
async function startRemoteLists() {
  await chrome.alarms.create(REMOTE_LISTS_ALARM, { periodInMinutes: REMOTE_LISTS_PERIOD_MINUTES });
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
 * an older sync finishing last would undo a newer one, and Safari fails overlapping
 * DNR calls (B-23) — a click can wait for a running category sync (~1 s on Chrome).
 * @returns {Promise<void>}
 */
function applyCategoryRules() {
  return enqueueRuleSync(syncCategoryRules);
}

/** B-22: domains per category as `Set`s, built on the first page check after the worker starts. */
let _categorySets;

/** One category sync — see `applyCategoryRules`. */
async function syncCategoryRules() {
  const settings = await getSettings();
  const lists = settings[STORAGE_KEYS.ENABLED]
    ? (await localGet(LOCAL_KEYS.REMOTE_LISTS))[LOCAL_KEYS.REMOTE_LISTS]
    : undefined;
  const addRules = lists
    ? buildCategoryRules(lists.categories, settings[STORAGE_KEYS.CATEGORIES], ruleOptions(settings))
    : [];
  _categorySets = undefined;
  try {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ALL_CATEGORY_RULE_IDS,
      addRules,
    });
    // B-22: Safari can accept the update and still drop the rules — read them back.
    const kept = new Set(
      (await chrome.declarativeNetRequest.getDynamicRules()).map((rule) => rule.id)
    );
    if (!addRules.every((rule) => kept.has(rule.id))) {
      throw new Error('category rules were not kept by the browser');
    }
  } catch (err) {
    // B-22: Safari caps dynamic rules at ~40k domains in total — check pages on load instead.
    console.warn('[ViGuard] Category rules rejected — checking pages on load:', err);
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: ALL_CATEGORY_RULE_IDS,
      addRules: [],
    });
    await localSet({ [LOCAL_KEYS.CATEGORY_FALLBACK]: true });
    notifyRulesApplied(RULE_SCOPE.CATEGORY, settings);
    return;
  }
  await localSet({ [LOCAL_KEYS.CATEGORY_FALLBACK]: false });
  notifyRulesApplied(RULE_SCOPE.CATEGORY, settings);
}

/** @returns {Promise<Record<string, Set<string>>>} */
async function loadCategorySets() {
  const lists = (await localGet(LOCAL_KEYS.REMOTE_LISTS))[LOCAL_KEYS.REMOTE_LISTS];
  return Object.fromEntries(
    REMOTE_LIST_CATEGORIES.map((id) => [id, new Set(lists?.categories?.[id] ?? [])])
  );
}

/**
 * Block page URL for a page in a listed category while the category rules are
 * rejected (B-22); `undefined` when the page may load.
 * @param {string} pageUrl
 * @param {object} settings
 * @returns {Promise<string | undefined>}
 */
async function categoryRedirect(pageUrl, settings) {
  if (!settings[STORAGE_KEYS.ENABLED]) return undefined;
  const flag = (await localGet(LOCAL_KEYS.CATEGORY_FALLBACK))[LOCAL_KEYS.CATEGORY_FALLBACK];
  if (!flag) return undefined;
  _categorySets ??= loadCategorySets();
  const category = listedCategory(pageUrl, await _categorySets, settings[STORAGE_KEYS.CATEGORIES]);
  if (!category) return undefined;
  const target = new URL(BLOCK_PAGE_URL);
  if (!settings[STORAGE_KEYS.SHOW_WARNINGS]) target.searchParams.set(BLOCK_PAGE_PLAIN_PARAM, '');
  target.searchParams.set(BLOCK_PAGE_CATEGORY_PARAM, category);
  return `${target.href}#${pageUrl}`;
}

// ─── Total of Blocked Requests (AD-05) ───────────────────────────────────────

const blockedTotal = new BlockedTotal({
  read: async () =>
    (await localGetOrThrow(LOCAL_KEYS.BLOCKED_TOTAL))[LOCAL_KEYS.BLOCKED_TOTAL] ?? 0,
  write: (total) => localSet({ [LOCAL_KEYS.BLOCKED_TOTAL]: total }),
  delayMs: BLOCKED_TOTAL_DELAY_MS,
});

// Only observes. Safari has no `webRequest` permission: no total there.
chrome.webRequest?.onErrorOccurred.addListener(
  (details) => {
    if (isBlockedSubresource(details)) blockedTotal.add();
  },
  { urls: ['<all_urls>'] }
);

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
  handleMessage(msg, sender)
    .then(sendResponse)
    .catch((err) => {
      // B-23: the text in the first argument — Safari's Errors list shows only that one.
      console.error(`[ViGuard] Message error: ${err?.message ?? err}`, err);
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
      const tab = sender.tab ?? (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
      const host = tab?.url ? tabHost(tab.url, BLOCK_PAGE_URL) : ''; // B-16
      const isAllowed = isInList(host, settings[STORAGE_KEYS.ALLOWLIST]);
      return {
        enabled: settings[STORAGE_KEYS.ENABLED],
        host,
        isAllowed,
        isBlocked: isInList(host, settings[STORAGE_KEYS.BLOCKLIST]),
        showWarnings: settings[STORAGE_KEYS.SHOW_WARNINGS],
        // v0.5.3: the popup on a category block page shows BLOCKED · <category>.
        blockedCategory: tab?.url
          ? blockPageCategory(tab.url, BLOCK_PAGE_URL, settings[STORAGE_KEYS.CATEGORIES])
          : null,
        // B-22: only a content script (sender.tab) is redirected, never the popup.
        redirect:
          sender.tab?.url && !isAllowed
            ? await categoryRedirect(sender.tab.url, settings)
            : undefined,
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
        [STORAGE_KEYS.ALLOWLIST]: removeCovering(host, stored[STORAGE_KEYS.ALLOWLIST]),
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

    case MSG.UPDATE_CATEGORIES:
      await storageSet({ [STORAGE_KEYS.CATEGORIES]: msg.categories });
      return { ok: true };

    case MSG.CLOSE_TAB: // B-30: content scripts have no `tabs` API
      await chrome.tabs.remove(sender.tab.id);
      return { ok: true };

    case MSG.INJECT_COSMETIC:
      return injectCosmetic(sender, settings);

    case MSG.GET_STATS:
      return {
        allowlist: settings[STORAGE_KEYS.ALLOWLIST],
        blocklist: settings[STORAGE_KEYS.BLOCKLIST],
      };

    case MSG.GET_BLOCKED_TOTAL:
      return chrome.webRequest ? { blockedTotal: await blockedTotal.current() } : {};

    default:
      return { error: `Unknown action: ${msg.action}` };
  }
}
