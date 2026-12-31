/**
 * @fileoverview `declarativeNetRequest` dynamic rules for the user lists (AD-05) —
 * MV3 targets and Firefox MV2.
 * Pure functions — no browser API calls. Call from any context.
 */

import { normaliseHost } from './rules.js';
import {
  MAX_LIST_RULE_PRIORITY,
  NON_BLOCKING_RULE_ID_MIN,
  BLOCK_PAGE_CATEGORY_PARAM,
  REMOTE_LIST_CATEGORIES,
} from './constants.js';

/** Fixed dynamic rule ids of the user lists — every user sync replaces exactly these. */
export const USER_RULE_IDS = {
  ALLOWLIST: 1,
  BLOCKLIST_SUBRESOURCES: 2,
  BLOCKLIST_MAIN_FRAME: 3,
};

/**
 * Fixed dynamic rule ids of the remote-list categories (AD-14): two per category,
 * in `REMOTE_LIST_CATEGORIES` order — e.g. malware 10 / 11, phishing 12 / 13.
 * Synced apart from the user rules: re-adding ~300k domains takes about a second.
 */
export const CATEGORY_RULE_IDS = Object.freeze(
  Object.fromEntries(
    REMOTE_LIST_CATEGORIES.map((id, index) => [
      id,
      { SUBRESOURCES: 10 + 2 * index, MAIN_FRAME: 11 + 2 * index },
    ])
  )
);

/**
 * User rules win over every static list rule (≤ `MAX_LIST_RULE_PRIORITY`): the
 * allowlist exempts a site from every rule, the blocklist overrides list exceptions.
 */
const BLOCK_PRIORITY = MAX_LIST_RULE_PRIORITY + 1;
const ALLOW_PRIORITY = BLOCK_PRIORITY * 2;

/** B-36 (Firefox): `main_frame` block rules above the allowlist rule — see `buildBlockRules`. */
const PAGE_PRIORITY = ALLOW_PRIORITY + 1;

/**
 * Convert a stored list to `requestDomains` (matches subdomains on a label boundary, AD-09).
 * Drops invalid legacy entries (B-03); IPv6 literals stay in brackets, the form DNR matches (B-34).
 * @param {string[]} list
 * @returns {string[]} unique, normalised hosts
 */
export function toRequestDomains(list) {
  const hosts = list.map(normaliseHost).filter((h) => h !== '');
  return [...new Set(hosts)];
}

/**
 * Build the dynamic rules for the user lists. A rule is omitted when its list is
 * empty — `requestDomains` must not be empty.
 * @param {string[]} allowlist
 * @param {string[]} blocklist
 * @param {{ showWarnings: boolean, blockPageUrl: string, plainBlockPageUrl?: string, pageRuleExceptions?: string[] }} options -
 *   `blockPageUrl`: absolute URL of the block page (AD-10), e.g. from `runtime.getURL`;
 *   `plainBlockPageUrl` (Firefox): with warnings OFF, redirect there instead of `block` —
 *   Firefox shows no error page for a blocked navigation and keeps the old page (B-12);
 *   `pageRuleExceptions` (Firefox): the allowlist — see `buildBlockRules` (B-36)
 * @returns {chrome.declarativeNetRequest.Rule[]}
 */
export function buildUserRules(allowlist, blocklist, options) {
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
    rules.push(
      ...buildBlockRules(
        USER_RULE_IDS.BLOCKLIST_SUBRESOURCES,
        USER_RULE_IDS.BLOCKLIST_MAIN_FRAME,
        blocked,
        options
      )
    );
  }
  return rules;
}

/**
 * Build the dynamic rules of the remote-list categories (AD-14): for each category
 * that is ON and has domains, the same two rules as the user blocklist; the block
 * page gets the category in its query (`BLOCK_PAGE_CATEGORY_PARAM`). Same priority as
 * the user blocklist — the allowlist (`allowAllRequests`) wins.
 * @param {Record<string, string[]>} lists - verified domains per category (`parsePayload`)
 * @param {Record<string, boolean>} categories - the user's category toggles
 * @param {{ showWarnings: boolean, blockPageUrl: string, plainBlockPageUrl?: string, pageRuleExceptions?: string[] }} options -
 *   as in `buildUserRules`
 * @returns {chrome.declarativeNetRequest.Rule[]}
 */
export function buildCategoryRules(lists, categories, options) {
  return REMOTE_LIST_CATEGORIES.flatMap((id) => {
    const domains = lists[id] ?? [];
    if (!categories?.[id] || domains.length === 0) return [];
    const ids = CATEGORY_RULE_IDS[id];
    return buildBlockRules(ids.SUBRESOURCES, ids.MAIN_FRAME, domains, options, id);
  });
}

/** All category rule ids — removed on every category sync. */
export const ALL_CATEGORY_RULE_IDS = Object.freeze(
  Object.values(CATEGORY_RULE_IDS).flatMap(({ SUBRESOURCES, MAIN_FRAME }) => [
    SUBRESOURCES,
    MAIN_FRAME,
  ])
);

/**
 * Block rules for a non-empty domain list: every resource type except `main_frame`
 * is blocked; `main_frame` redirects to the block page with the original URL (`\\0`)
 * in the fragment — warnings ON → full page; OFF → plain page where given (Firefox),
 * else `block`.
 * With `pageRuleExceptions` (Firefox: the allowlist, B-36) the `main_frame` rule sits above the
 * allowlist rule and skips those hosts itself: Firefox applies the `allowAllRequests` rule of the
 * page being left to the next page load, so a lower rule would not block it.
 * @param {number} subresourcesId
 * @param {number} mainFrameId
 * @param {string[]} domains
 * @param {{ showWarnings: boolean, blockPageUrl: string, plainBlockPageUrl?: string, pageRuleExceptions?: string[] }} options
 * @param {string} [category] - added to the block page query (AD-14)
 * @returns {chrome.declarativeNetRequest.Rule[]}
 */
function buildBlockRules(
  subresourcesId,
  mainFrameId,
  domains,
  { showWarnings, blockPageUrl, plainBlockPageUrl, pageRuleExceptions },
  category
) {
  const exceptions = toRequestDomains(pageRuleExceptions ?? []);
  const page = showWarnings ? blockPageUrl : plainBlockPageUrl;
  let target = page;
  if (page && category) {
    const url = new URL(page);
    url.searchParams.set(BLOCK_PAGE_CATEGORY_PARAM, category);
    target = url.href;
  }
  return [
    // No resourceTypes: DNR then matches every type except main_frame.
    {
      id: subresourcesId,
      priority: BLOCK_PRIORITY,
      action: { type: 'block' },
      condition: { requestDomains: domains },
    },
    {
      id: mainFrameId,
      priority: pageRuleExceptions ? PAGE_PRIORITY : BLOCK_PRIORITY,
      action: target
        ? { type: 'redirect', redirect: { regexSubstitution: `${target}#\\0` } }
        : { type: 'block' },
      condition: {
        ...(target && { regexFilter: '^.+$' }),
        requestDomains: domains,
        ...(exceptions.length && { excludedRequestDomains: exceptions }),
        resourceTypes: ['main_frame'],
      },
    },
  ];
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

/**
 * Block count from the toolbar badge text (B-20). Safari fills the badge through
 * `displayActionCountAsBadgeText` but rejects `getMatchedRules` from the popup
 * (`activeTab` not granted), so the popup falls back to `action.getBadgeText`.
 * @param {unknown} text - `action.getBadgeText` result
 * @returns {number | null} the count, or `null` when the text is not a plain number
 */
export function parseBadgeCount(text) {
  return typeof text === 'string' && /^\d+$/.test(text) ? Number(text) : null;
}
