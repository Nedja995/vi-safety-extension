/**
 * @fileoverview Element hiding (cosmetic filtering, AD-12): builds the CSS the
 * background inserts as a user stylesheet. Pure functions — no browser API calls.
 */

/**
 * Selectors per `:is()` group. `:is()` skips an invalid selector instead of
 * dropping the whole rule, so one bad list entry hides nothing less.
 */
const SELECTORS_PER_RULE = 1000;

/**
 * `host` and every parent domain (`a.b.com` → `a.b.com`, `b.com`, `com`).
 * @param {string} host - normalised host (AD-09)
 * @returns {string[]}
 */
function domainChain(host) {
  const labels = host.split('.');
  return labels.map((_, i) => labels.slice(i).join('.'));
}

/**
 * Own-property lookup — list domains are data, never prototype keys (`constructor`).
 * @param {Record<string, string[]>} map
 * @param {string} key
 * @returns {string[]}
 */
function lookup(map, key) {
  return Object.hasOwn(map, key) ? map[key] : [];
}

/**
 * CSS that hides the list's elements on `host`: generic selectors plus the
 * selectors for `host` and its parent domains, minus their exceptions.
 * @param {{ generic: string[], specific: Record<string, string[]>, exceptions: Record<string, string[]> }} cosmetic
 *   `src/rules/cosmetic.json`
 * @param {string} host - normalised host (AD-09)
 * @returns {string} `''` when nothing is hidden
 */
export function buildCosmeticCss(cosmetic, host) {
  const domains = domainChain(host);
  const excluded = new Set(domains.flatMap((d) => lookup(cosmetic.exceptions, d)));
  const selectors = [
    ...new Set([...cosmetic.generic, ...domains.flatMap((d) => lookup(cosmetic.specific, d))]),
  ].filter((selector) => !excluded.has(selector));
  const rules = [];
  for (let i = 0; i < selectors.length; i += SELECTORS_PER_RULE) {
    const group = selectors.slice(i, i + SELECTORS_PER_RULE).join(',');
    rules.push(`:is(${group}){display:none!important}`);
  }
  return rules.join('\n');
}
