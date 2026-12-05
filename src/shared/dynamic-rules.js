/**
 * @fileoverview MV3 `declarativeNetRequest` dynamic rules for the user lists (AD-05).
 * Pure functions — no browser API calls. Call from any context.
 */

import { normaliseHost } from './rules.js';

/** Fixed dynamic rule ids — every sync replaces all dynamic rules. */
export const USER_RULE_IDS = {
  ALLOWLIST: 1,
  BLOCKLIST_SUBRESOURCES: 2,
  BLOCKLIST_MAIN_FRAME: 3,
};

/** Above the static ruleset (priority 1), so an allowlisted site is exempt from every rule. */
const ALLOW_PRIORITY = 2;
const BLOCK_PRIORITY = 1;

/**
 * Convert a stored list to `requestDomains` (matches subdomains on a label boundary, AD-09).
 * Drops invalid legacy entries (B-03) and bracketed IPv6 literals, which are not domain names.
 * @param {string[]} list
 * @returns {string[]} unique, normalised hosts
 */
export function toRequestDomains(list) {
  const hosts = list.map(normaliseHost).filter((h) => h !== '' && !h.startsWith('['));
  return [...new Set(hosts)];
}

/**
 * Build the dynamic rules for the user lists. A rule is omitted when its list is
 * empty — `requestDomains` must not be empty.
 * @param {string[]} allowlist
 * @param {string[]} blocklist
 * @param {{ showWarnings: boolean, blockPageUrl: string }} options - `blockPageUrl`:
 *   absolute URL of the block page (AD-10), e.g. from `runtime.getURL`
 * @returns {chrome.declarativeNetRequest.Rule[]}
 */
export function buildUserRules(allowlist, blocklist, { showWarnings, blockPageUrl }) {
  const rules = [];
  const allowed = toRequestDomains(allowlist);
  const blocked = toRequestDomains(blocklist);
  if (allowed.length) {
    rules.push({
      id: USER_RULE_IDS.ALLOWLIST,
      priority: ALLOW_PRIORITY,
      action: { type: 'allowAllRequests' },
      condition: { requestDomains: allowed, resourceTypes: ['main_frame', 'sub_frame'] },
    });
  }
  if (blocked.length) {
    // No resourceTypes: DNR then matches every type except main_frame.
    rules.push({
      id: USER_RULE_IDS.BLOCKLIST_SUBRESOURCES,
      priority: BLOCK_PRIORITY,
      action: { type: 'block' },
      condition: { requestDomains: blocked },
    });
    // Warnings ON: redirect to the block page with the original URL (`\\0`) in the fragment.
    rules.push({
      id: USER_RULE_IDS.BLOCKLIST_MAIN_FRAME,
      priority: BLOCK_PRIORITY,
      action: showWarnings
        ? { type: 'redirect', redirect: { regexSubstitution: `${blockPageUrl}#\\0` } }
        : { type: 'block' },
      condition: showWarnings
        ? { regexFilter: '^.+$', requestDomains: blocked, resourceTypes: ['main_frame'] }
        : { requestDomains: blocked, resourceTypes: ['main_frame'] },
    });
  }
  return rules;
}

/** `rulesetId` of dynamic rules in `getMatchedRules` results (`DYNAMIC_RULESET_ID`). */
export const DYNAMIC_RULESET_ID = '_dynamic';

/**
 * Count blocked requests from `declarativeNetRequest.getMatchedRules` (B-09, AD-05).
 * The allowlist rule also "matches"; it allows, so it is not counted. Every static
 * rule and the other user rules block or redirect.
 * @param {{ rule: { ruleId: number, rulesetId: string } }[]} rulesMatchedInfo
 * @returns {number}
 */
export function countBlockedRequests(rulesMatchedInfo) {
  return rulesMatchedInfo.filter(
    ({ rule }) =>
      !(rule.rulesetId === DYNAMIC_RULESET_ID && rule.ruleId === USER_RULE_IDS.ALLOWLIST)
  ).length;
}
