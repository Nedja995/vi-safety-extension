/**
 * @fileoverview Shared DOM/URL utility helpers.
 * Pure functions — no extension API dependencies.
 */

/**
 * Extract the registrable domain (eTLD+1) from a hostname.
 * Falls back to the full hostname for IP addresses or localhost.
 * @param {string} hostname - Already-normalised lowercase hostname.
 * @returns {string}
 */
export function getRegistrableDomain(hostname) {
  if (!hostname || hostname === 'localhost') return hostname;
  // Naive eTLD+1 — for production replace with 'tldts' or 'psl' npm package.
  const parts = hostname.split('.');
  if (parts.length <= 2) return hostname;
  return parts.slice(-2).join('.');
}

/**
 * Determine whether a URL scheme is web-navigable (http/https).
 * @param {string} url
 * @returns {boolean}
 */
export function isWebUrl(url) {
  try {
    const { protocol } = new URL(url);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Build a content-security-policy-safe data URI for a given SVG string.
 * Useful for injecting inline badge icons without external image loads.
 * @param {string} svg - Raw SVG markup.
 * @returns {string} data:image/svg+xml URI
 */
export function svgToDataUri(svg) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Debounce a function.
 * @template {(...args: any[]) => void} T
 * @param {T} fn
 * @param {number} delayMs
 * @returns {T}
 */
export function debounce(fn, delayMs) {
  let timer;
  return /** @type {T} */ ((...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delayMs);
  });
}
