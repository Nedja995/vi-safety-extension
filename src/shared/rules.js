/**
 * @fileoverview Blocklist / allowlist domain rule helpers.
 * Pure functions — no storage side-effects. Call from any context.
 */

import {
  BLOCK_PAGE_CATEGORY_PARAM,
  REMOTE_LIST_CATEGORIES,
  RULE_SCOPE,
  STORAGE_KEYS,
} from './constants.js';

/** Dot-separated labels (letters, digits, `-`, `_`; IDN already punycode) or a bracketed IPv6 literal. */
const VALID_HOST_PATTERN = /^(?:[a-z0-9_-]+(?:\.[a-z0-9_-]+)*|\[[0-9a-f:.]+\])$/;

/**
 * Normalise a URL or hostname to bare hostname.
 * @param {string} input - full URL or bare hostname
 * @returns {string} lowercase hostname without www. and trailing dot; `''` if not a valid host
 */
export function normaliseHost(input) {
  let hostname;
  try {
    const url = input.includes('://') ? new URL(input) : new URL(`https://${input}`);
    hostname = url.hostname;
  } catch {
    return '';
  }
  const host = hostname
    .toLowerCase()
    .replace(/\.$/, '')
    .replace(/^www\./, '');
  return VALID_HOST_PATTERN.test(host) ? host : '';
}

/**
 * Check if a hostname is in a list (exact or suffix match).
 * @param {string} host
 * @param {string[]} list
 * @returns {boolean}
 */
export function isInList(host, list) {
  const h = normaliseHost(host);
  if (!h) return false;
  return list.some((entry) => {
    const e = normaliseHost(entry);
    return e !== '' && (h === e || h.endsWith(`.${e}`));
  });
}

/**
 * List entry that already covers a host: the host itself or a listed parent domain (B-02).
 * @param {string} host
 * @param {string[]} list
 * @returns {string | null} the entry as stored
 */
export function coveringEntry(host, list) {
  return list.find((entry) => isInList(host, [entry])) ?? null;
}

/**
 * Add a hostname to a list (deduped). Invalid input leaves the list unchanged.
 * @param {string} host
 * @param {string[]} list
 * @returns {string[]} new list
 */
export function addToList(host, list) {
  const h = normaliseHost(host);
  return !h || isInList(h, list) ? list : [...list, h];
}

/**
 * Remove a hostname from a list. An exact string match also removes entries
 * stored raw before B-03 (invalid hosts), one at a time.
 * @param {string} host
 * @param {string[]} list
 * @returns {string[]} new list
 */
export function removeFromList(host, list) {
  const h = normaliseHost(host);
  return list.filter((entry) => entry !== host && (h === '' || normaliseHost(entry) !== h));
}

/**
 * Take every entry that covers a host off a list — the host itself and its parent domains,
 * so the whole listed site is affected (B-32).
 * @param {string} host
 * @param {string[]} list
 * @returns {string[]} new list
 */
export function removeCovering(host, list) {
  return list.filter((entry) => !isInList(host, [entry]));
}

/**
 * Put a host on the blocklist and take it off the allowlist.
 * @param {string} host
 * @param {string[]} allowlist
 * @param {string[]} blocklist
 * @returns {{ allowlist: string[], blocklist: string[] }} updated lists
 */
export function blockHost(host, allowlist, blocklist) {
  return {
    allowlist: removeFromList(host, allowlist),
    blocklist: addToList(host, blocklist),
  };
}

/**
 * Put a host on the allowlist and take it off the blocklist.
 * @param {string} host
 * @param {string[]} allowlist
 * @param {string[]} blocklist
 * @returns {{ allowlist: string[], blocklist: string[] }} updated lists
 */
export function allowHost(host, allowlist, blocklist) {
  return {
    allowlist: addToList(host, allowlist),
    blocklist: removeFromList(host, blocklist),
  };
}

/**
 * Read the blocked page's URL from the block page fragment (`#<url>`, AD-10).
 * Only http(s) URLs with a valid host are accepted — the page is web-accessible,
 * so any site can open it with an arbitrary fragment (e.g. `javascript:`).
 * @param {string} hash - `location.hash`
 * @returns {{ url: string, host: string } | null}
 */
export function parseBlockedUrl(hash) {
  let url;
  try {
    url = new URL(hash.replace(/^#/, ''));
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const host = normaliseHost(url.href);
  return host ? { url: url.href, host } : null;
}

/**
 * Host of the site a tab shows (B-16): on the block page (AD-10, full or plain mode)
 * the blocked site from the fragment — the page URL itself only holds the extension id.
 * Browser, extension and file pages are no website (B-35).
 * @param {string} tabUrl
 * @param {string} blockPageUrl - `runtime.getURL('blockpage/blockpage.html')`
 * @returns {string} normalised host, or `''`
 */
export function tabHost(tabUrl, blockPageUrl) {
  if (!tabUrl.startsWith(blockPageUrl)) {
    return /^https?:/.test(tabUrl) ? normaliseHost(tabUrl) : '';
  }
  return parseBlockedUrl(new URL(tabUrl).hash)?.host ?? '';
}

/**
 * Whether a site is still blocked for the block page (AD-10): on the user blocklist,
 * or the page was opened by a remote-list category rule (AD-14) and that category is
 * still ON. Without the category, reloading the block page of a category-blocked site
 * would return to the site and be redirected again — a loop.
 * @param {string} host
 * @param {string | null} category - `BLOCK_PAGE_CATEGORY_PARAM` of the block page
 * @param {string[]} blocklist
 * @param {Record<string, boolean> | undefined} categories - the user's category toggles
 * @returns {boolean}
 */
export function isSiteBlocked(host, category, blocklist, categories) {
  return isInList(host, blocklist) || Boolean(category && categories?.[category]);
}

/**
 * Why the block page is shown (AD-10, v0.5.3) — selects its title and text.
 * The page is web-accessible, so `category` can be anything: an unknown value gets
 * the generic text, never the user-blocklist one.
 * @param {string | null} category - `BLOCK_PAGE_CATEGORY_PARAM` of the block page
 * @returns {'malware' | 'phishing' | 'blocklist' | 'site'}
 */
export function blockReason(category) {
  if (!category) return 'blocklist';
  return REMOTE_LIST_CATEGORIES.includes(category) ? category : 'site';
}

/**
 * Category that blocks the page a tab shows (AD-10, v0.5.3): the block page's
 * `?category=` while that category is ON — the same rule as `isSiteBlocked`.
 * @param {string} tabUrl
 * @param {string} blockPageUrl - `runtime.getURL('blockpage/blockpage.html')`
 * @param {Record<string, boolean> | undefined} categories - the user's category toggles
 * @returns {string | null} category id
 */
export function blockPageCategory(tabUrl, blockPageUrl, categories) {
  if (!tabUrl.startsWith(blockPageUrl)) return null;
  // Starts with the extension's own absolute URL, so it always parses.
  const category = new URL(tabUrl).searchParams.get(BLOCK_PAGE_CATEGORY_PARAM);
  return category && categories?.[category] ? category : null;
}

/**
 * Category of a page when the category rules are rejected (B-22): the first category
 * that is ON whose domains hold the page host or a parent domain — label boundary,
 * like `requestDomains` (AD-09). `www.` is not stripped: list entries are exact hosts.
 * @param {string} pageUrl
 * @param {Record<string, Set<string>>} lists - domains per category
 * @param {Record<string, boolean> | undefined} categories - the user's category toggles
 * @returns {string | null} category id
 */
export function listedCategory(pageUrl, lists, categories) {
  let url;
  try {
    url = new URL(pageUrl);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const labels = url.hostname.toLowerCase().replace(/\.$/, '').split('.');
  for (const [id, domains] of Object.entries(lists)) {
    if (!categories?.[id]) continue;
    for (let i = 0; i < labels.length - 1; i += 1) {
      if (domains.has(labels.slice(i).join('.'))) return id;
    }
  }
  return null;
}

/**
 * Decide whether the content script shows the block overlay.
 * The allowlist wins over the blocklist (same rule as the Firefox `webRequest` path);
 * the *"Show block warning page"* setting turns the overlay off (AD-05).
 * @param {{ enabled?: boolean, isBlocked?: boolean, isAllowed?: boolean, showWarnings?: boolean } | undefined} state
 *   `GET_STATE` response from the background
 * @returns {boolean}
 */
export function shouldShowOverlay(state) {
  return Boolean(state?.enabled && state.isBlocked && !state.isAllowed && state.showWarnings);
}

/**
 * Decide whether the block page stays on reload (AD-10): only while the site
 * would still be redirected to this page mode — the full page needs warnings ON,
 * the plain page (Firefox, B-12) warnings OFF. Otherwise the page returns to the site.
 * @param {{ enabled?: boolean, isBlocked?: boolean, isAllowed?: boolean, showWarnings?: boolean } | undefined} state
 * @param {boolean} plain - the page was opened in plain mode
 * @returns {boolean}
 */
export function shouldStayOnBlockPage(state, plain) {
  if (!plain) return shouldShowOverlay(state);
  return Boolean(state?.enabled && state.isBlocked && !state.isAllowed && !state.showWarnings);
}

/**
 * Whether a finished rule sync lets the block page return to its site (B-25). User rules and
 * category rules are synced one after the other, so only the sync that owns the redirect
 * counts: the user sync for a user-blocklist page, the category sync for a category page —
 * or the user sync once the site is allowlisted, because that rule overrides the category.
 * @param {{ host: string, category: string | null, plain: boolean }} page - the open block page
 * @param {{ scope: 'user' | 'category', settings: object }} applied - `RULES_APPLIED` message
 * @returns {boolean}
 */
export function rulesReleaseSite({ host, category, plain }, { scope, settings }) {
  const enabled = settings[STORAGE_KEYS.ENABLED];
  const showWarnings = settings[STORAGE_KEYS.SHOW_WARNINGS];
  if (scope === RULE_SCOPE.CATEGORY) {
    if (!category) return false;
    const isBlocked = Boolean(settings[STORAGE_KEYS.CATEGORIES]?.[category]);
    return !shouldStayOnBlockPage({ enabled, isBlocked, isAllowed: false, showWarnings }, plain);
  }
  const isAllowed = isInList(host, settings[STORAGE_KEYS.ALLOWLIST]);
  if (category) return enabled && isAllowed;
  const isBlocked = isInList(host, settings[STORAGE_KEYS.BLOCKLIST]);
  return !shouldStayOnBlockPage({ enabled, isBlocked, isAllowed, showWarnings }, plain);
}
