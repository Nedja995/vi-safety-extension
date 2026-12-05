/**
 * @fileoverview `declarativeNetRequest` dynamic rules for the user lists (AD-05) —
 * MV3 targets and Firefox MV2.
 * Pure functions — no browser API calls. Call from any context.
 */

import { normaliseHost } from './rules.js';
import { MAX_LIST_RULE_PRIORITY, NON_BLOCKING_RULE_ID_MIN } from './constants.js';

/** Fixed dynamic rule ids — every sync replaces all dynamic rules. */
export const USER_RULE_IDS = {
  ALLOWLIST: 1,
  BLOCKLIST_SUBRESOURCES: 2,
  BLOCKLIST_MAIN_FRAME: 3,
};

/**
 * User rules win over every static list rule (≤ `MAX_LIST_RULE_PRIORITY`): the
 * allowlist exempts a site from every rule, the blocklist overrides list exceptions.
 */
const BLOCK_PRIORITY = MAX_LIST_RULE_PRIORITY + 1;
const ALLOW_PRIORITY = BLOCK_PRIORITY * 2;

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
 * @param {{ showWarnings: boolean, blockPageUrl: string, plainBlockPageUrl?: string }} options -
 *   `blockPageUrl`: absolute URL of the block page (AD-10), e.g. from `runtime.getURL`;
 *   `plainBlockPageUrl` (Firefox): with warnings OFF, redirect there instead of `block` —
 *   Firefox shows no error page for a blocked navigation and keeps the old page (B-12)
 * @returns {chrome.declarativeNetRequest.Rule[]}
 */
export function buildUserRules(
  allowlist,
  blocklist,
  { showWarnings, blockPageUrl, plainBlockPageUrl }
) {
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
    // Redirect to the block page with the original URL (`\\0`) in the fragment:
    // warnings ON → full page; OFF → plain page where given (Firefox), else `block`.
    const target = showWarnings ? blockPageUrl : plainBlockPageUrl;
    rules.push({
      id: USER_RULE_IDS.BLOCKLIST_MAIN_FRAME,
      priority: BLOCK_PRIORITY,
      action: target
        ? { type: 'redirect', redirect: { regexSubstitution: `${target}#\\0` } }
        : { type: 'block' },
      condition: target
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
 * Allowing matches are not counted: the user allowlist rule and static list rules
 * with ids from `NON_BLOCKING_RULE_ID_MIN` (`allow`, `allowAllRequests`,
 * `modifyHeaders`). Every other rule blocks or redirects.
 * @param {{ rule: { ruleId: number, rulesetId: string } }[]} rulesMatchedInfo
 * @returns {number}
 */
export function countBlockedRequests(rulesMatchedInfo) {
  return rulesMatchedInfo.filter(({ rule }) =>
    rule.rulesetId === DYNAMIC_RULESET_ID
      ? rule.ruleId !== USER_RULE_IDS.ALLOWLIST
      : rule.ruleId < NON_BLOCKING_RULE_ID_MIN
  ).length;
}
