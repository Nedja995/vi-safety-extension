/**
 * @fileoverview Blocklist / allowlist domain rule helpers.
 * Pure functions — no storage side-effects. Call from any context.
 */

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
  const host = hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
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
