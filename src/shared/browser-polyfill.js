/**
 * @fileoverview Minimal browser API shim.
 *
 * For Chrome/Edge/Safari MV3 builds the `browser` global is NOT available;
 * this shim re-exports `chrome` as `browser` so shared code works uniformly.
 *
 * For Firefox builds the real webextension-polyfill package is bundled instead.
 * The build script (scripts/build.js) swaps this file for the npm package
 * output when target === 'firefox'.
 *
 * Usage in shared modules:
 *   import { browser } from './browser-polyfill.js';
 */

export const browser = (() => {
  if (typeof globalThis.browser !== 'undefined') return globalThis.browser;
  if (typeof globalThis.chrome !== 'undefined') return globalThis.chrome;
  throw new Error('[VI Safety] No browser extension API found.');
})();
