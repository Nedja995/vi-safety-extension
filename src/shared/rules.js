/**
 * @fileoverview Blocklist / allowlist domain rule helpers.
 * Pure functions — no storage side-effects. Call from any context.
 */

/**
 * Normalise a URL or hostname to bare hostname.
 * @param {string} input - full URL or bare hostname
 * @returns {string} lowercase hostname without www.
 */
export function normaliseHost(input) {
  try {
    const url = input.includes('://') ? new URL(input) : new URL(`https://${input}`);
    return url.hostname.replace(/^www\./, '').toLowerCase();
  } catch {
    return input.toLowerCase();
  }
}

/**
 * Check if a hostname is in a list (exact or suffix match).
 * @param {string} host
 * @param {string[]} list
 * @returns {boolean}
 */
export function isInList(host, list) {
  const h = normaliseHost(host);
  return list.some((entry) => {
    const e = normaliseHost(entry);
    return h === e || h.endsWith(`.${e}`);
  });
}

/**
 * Add a hostname to a list (deduped).
 * @param {string} host
 * @param {string[]} list
 * @returns {string[]} new list
 */
export function addToList(host, list) {
  const h = normaliseHost(host);
  return isInList(h, list) ? list : [...list, h];
}

/**
 * Remove a hostname from a list.
 * @param {string} host
 * @param {string[]} list
 * @returns {string[]} new list
 */
export function removeFromList(host, list) {
  const h = normaliseHost(host);
  return list.filter((entry) => normaliseHost(entry) !== h);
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
 * Decide whether the content script shows the block overlay.
 * The allowlist wins over the blocklist (same rule as the Firefox `webRequest` path).
 * @param {{ enabled?: boolean, isBlocked?: boolean, isAllowed?: boolean } | undefined} state
 *   `GET_STATE` response from the background
 * @returns {boolean}
 */
export function shouldShowOverlay(state) {
  return Boolean(state?.enabled && state.isBlocked && !state.isAllowed);
}
