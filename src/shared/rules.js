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
