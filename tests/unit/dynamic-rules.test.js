/**
 * @fileoverview Unit tests — dynamic-rules.js
 * Run: npm test
 */

import {
  toRequestDomains,
  buildUserRules,
  buildCategoryRules,
  countBlockedRequests,
  parseBadgeCount,
  USER_RULE_IDS,
  CATEGORY_RULE_IDS,
  ALL_CATEGORY_RULE_IDS,
} from '../../src/shared/dynamic-rules.js';
import { MAX_LIST_RULE_PRIORITY, NON_BLOCKING_RULE_ID_MIN } from '../../src/shared/constants.js';

const BLOCK_PAGE_URL = 'chrome-extension://abc/blockpage/blockpage.html';
const WARN_ON = { showWarnings: true, blockPageUrl: BLOCK_PAGE_URL };
const WARN_OFF = { showWarnings: false, blockPageUrl: BLOCK_PAGE_URL };

describe('toRequestDomains', () => {
  test('normalises entries (AD-09)', () => {
    expect(toRequestDomains(['https://www.Example.com/a', 'sub.test.org'])).toEqual([
      'example.com',
      'sub.test.org',
    ]);
  });
  test('drops invalid legacy entries (B-03)', () => {
    expect(toRequestDomains(['exa mple.com', 'http://', 'a.com'])).toEqual(['a.com']);
  });
  test('B-34: keeps IPv4 and bracketed IPv6 literals in canonical form', () => {
    expect(toRequestDomains(['192.168.0.1', '[2001:DB8:0::1]'])).toEqual([
      '192.168.0.1',
      '[2001:db8::1]',
    ]);
  });
  test('removes duplicates after normalisation', () => {
    expect(toRequestDomains(['a.com', 'www.a.com', 'A.COM'])).toEqual(['a.com']);
  });
});

describe('buildUserRules', () => {
  test('user rules sit above every list rule priority (AD-05)', () => {
    const rules = buildUserRules(['a.com'], ['b.com'], WARN_ON);
    expect(Math.min(...rules.map((r) => r.priority))).toBeGreaterThan(MAX_LIST_RULE_PRIORITY);
  });
  test('no rules for empty lists', () => {
    expect(buildUserRules([], [], WARN_ON)).toEqual([]);
  });
  test('no rules when every entry is invalid', () => {
    expect(buildUserRules(['http://'], ['exa mple.com'], WARN_ON)).toEqual([]);
  });
  test('B-34: IPv6-only lists get the same rules as names', () => {
    const rules = buildUserRules(['[::1]'], ['[::2]'], WARN_OFF);
    expect(rules.map(({ id, condition }) => [id, condition.requestDomains])).toEqual([
      [USER_RULE_IDS.ALLOWLIST, ['[::1]']],
      [USER_RULE_IDS.BLOCKLIST_SUBRESOURCES, ['[::2]']],
      [USER_RULE_IDS.BLOCKLIST_MAIN_FRAME, ['[::2]']],
    ]);
  });
  test('allowlist → allowAllRequests above every rule', () => {
    expect(buildUserRules(['a.com'], [], WARN_ON)).toEqual([
      {
        id: USER_RULE_IDS.ALLOWLIST,
        priority: 20_000,
        action: { type: 'allowAllRequests' },
        condition: { requestDomains: ['a.com'], resourceTypes: ['main_frame', 'sub_frame'] },
      },
    ]);
  });
  test('blocklist → block every resource type except main_frame', () => {
    expect(buildUserRules([], ['b.com'], WARN_ON)[0]).toEqual({
      id: USER_RULE_IDS.BLOCKLIST_SUBRESOURCES,
      priority: 10_000,
      action: { type: 'block' },
      condition: { requestDomains: ['b.com'] },
    });
  });
  test('warnings ON → blocklist main_frame redirects to the block page with the URL', () => {
    expect(buildUserRules([], ['b.com'], WARN_ON)[1]).toEqual({
      id: USER_RULE_IDS.BLOCKLIST_MAIN_FRAME,
      priority: 10_000,
      action: { type: 'redirect', redirect: { regexSubstitution: `${BLOCK_PAGE_URL}#\\0` } },
      condition: { regexFilter: '^.+$', requestDomains: ['b.com'], resourceTypes: ['main_frame'] },
    });
  });
  test('warnings OFF → blocklist main_frame is blocked', () => {
    expect(buildUserRules([], ['b.com'], WARN_OFF)[1]).toEqual({
      id: USER_RULE_IDS.BLOCKLIST_MAIN_FRAME,
      priority: 10_000,
      action: { type: 'block' },
      condition: { requestDomains: ['b.com'], resourceTypes: ['main_frame'] },
    });
  });
  // B-12 (fixed 2026-12-05): Firefox keeps the old page for a blocked navigation — plain block page instead.
  test('B-12: warnings OFF with plainBlockPageUrl → main_frame redirects to the plain block page', () => {
    const plain = `${BLOCK_PAGE_URL}?plain`;
    expect(buildUserRules([], ['b.com'], { ...WARN_OFF, plainBlockPageUrl: plain })[1]).toEqual({
      id: USER_RULE_IDS.BLOCKLIST_MAIN_FRAME,
      priority: 10_000,
      action: { type: 'redirect', redirect: { regexSubstitution: `${plain}#\\0` } },
      condition: { regexFilter: '^.+$', requestDomains: ['b.com'], resourceTypes: ['main_frame'] },
    });
  });
  test('warnings ON ignores plainBlockPageUrl', () => {
    const rule = buildUserRules([], ['b.com'], { ...WARN_ON, plainBlockPageUrl: 'x' })[1];
    expect(rule.action.redirect.regexSubstitution).toBe(`${BLOCK_PAGE_URL}#\\0`);
  });
  test('both lists → all three rules with distinct ids', () => {
    expect(buildUserRules(['a.com'], ['b.com'], WARN_ON).map((r) => r.id)).toEqual([
      USER_RULE_IDS.ALLOWLIST,
      USER_RULE_IDS.BLOCKLIST_SUBRESOURCES,
      USER_RULE_IDS.BLOCKLIST_MAIN_FRAME,
    ]);
  });
});

describe('countBlockedRequests (B-09)', () => {
  const match = (rulesetId, ruleId) => ({ rule: { rulesetId, ruleId }, tabId: 1, timeStamp: 0 });
  test('counts static and user block / redirect matches', () => {
    expect(
      countBlockedRequests([
        match('block_rules', 1),
        match('block_rules', 3),
        match('_dynamic', USER_RULE_IDS.BLOCKLIST_SUBRESOURCES),
        match('_dynamic', USER_RULE_IDS.BLOCKLIST_MAIN_FRAME),
      ])
    ).toBe(4);
  });
  test('does not count allowlist matches', () => {
    expect(countBlockedRequests([match('_dynamic', USER_RULE_IDS.ALLOWLIST)])).toBe(0);
  });
  test('does not count non-blocking list rules (ids from NON_BLOCKING_RULE_ID_MIN)', () => {
    expect(
      countBlockedRequests([
        match('easylist', NON_BLOCKING_RULE_ID_MIN),
        match('easyprivacy', NON_BLOCKING_RULE_ID_MIN + 5),
        match('easylist', NON_BLOCKING_RULE_ID_MIN - 1),
      ])
    ).toBe(1);
  });
  test('static rule id 1 is not the allowlist rule', () => {
    expect(countBlockedRequests([match('block_rules', USER_RULE_IDS.ALLOWLIST)])).toBe(1);
  });
  test('empty → 0', () => {
    expect(countBlockedRequests([])).toBe(0);
  });
});

// B-20: Safari rejects getMatchedRules in the popup; the count comes from the badge text.
describe('parseBadgeCount (B-20)', () => {
  test('plain number → count', () => {
    expect(parseBadgeCount('78')).toBe(78);
    expect(parseBadgeCount('0')).toBe(0);
  });
  test('empty, placeholder or abbreviated text → null', () => {
    for (const text of ['', ' 78', '78+', '1K', '999+', '-1', '7.5', '•']) {
      expect(parseBadgeCount(text)).toBeNull();
    }
  });
  test('non-string → null', () => {
    for (const value of [undefined, null, 78]) expect(parseBadgeCount(value)).toBeNull();
  });
});

// AD-14: remote-list categories → the blocklist rule pattern, own ids, category in the block page query.
describe('AD-14: buildCategoryRules', () => {
  const LISTS = { malware: ['mal.example'], phishing: ['phish.example'] };
  const ALL_ON = { malware: true, phishing: true };

  test('fixed ids: malware 10 / 11, phishing 12 / 13, none shared with the user rules', () => {
    expect(CATEGORY_RULE_IDS).toEqual({
      malware: { SUBRESOURCES: 10, MAIN_FRAME: 11 },
      phishing: { SUBRESOURCES: 12, MAIN_FRAME: 13 },
    });
    expect(ALL_CATEGORY_RULE_IDS).toEqual([10, 11, 12, 13]);
    expect(Object.values(USER_RULE_IDS).some((id) => ALL_CATEGORY_RULE_IDS.includes(id))).toBe(
      false
    );
  });

  test('a category that is ON → block + block page rules with the category in the query', () => {
    expect(buildCategoryRules(LISTS, { malware: true }, WARN_ON)).toEqual([
      {
        id: 10,
        priority: MAX_LIST_RULE_PRIORITY + 1,
        action: { type: 'block' },
        condition: { requestDomains: ['mal.example'] },
      },
      {
        id: 11,
        priority: MAX_LIST_RULE_PRIORITY + 1,
        action: {
          type: 'redirect',
          redirect: { regexSubstitution: `${BLOCK_PAGE_URL}?category=malware#\\0` },
        },
        condition: {
          regexFilter: '^.+$',
          requestDomains: ['mal.example'],
          resourceTypes: ['main_frame'],
        },
      },
    ]);
  });

  test('same priority as the user blocklist — the allowlist wins over both', () => {
    const [category] = buildCategoryRules(LISTS, ALL_ON, WARN_ON);
    const [allow, block] = buildUserRules(['a.com'], ['b.com'], WARN_ON);
    expect(category.priority).toBe(block.priority);
    expect(allow.priority).toBeGreaterThan(category.priority);
  });

  test('categories OFF, missing or empty produce no rules', () => {
    expect(buildCategoryRules(LISTS, { malware: false, phishing: false }, WARN_ON)).toEqual([]);
    expect(buildCategoryRules(LISTS, undefined, WARN_ON)).toEqual([]);
    expect(buildCategoryRules({ malware: [] }, ALL_ON, WARN_ON)).toEqual([]);
  });

  test('warnings OFF → page rule blocks (MV3)', () => {
    expect(buildCategoryRules(LISTS, { phishing: true }, WARN_OFF)[1]).toEqual({
      id: 13,
      priority: MAX_LIST_RULE_PRIORITY + 1,
      action: { type: 'block' },
      condition: { requestDomains: ['phish.example'], resourceTypes: ['main_frame'] },
    });
  });

  test('B-12: warnings OFF on Firefox → plain block page keeps its flag and gets the category', () => {
    const rules = buildCategoryRules(
      LISTS,
      { phishing: true },
      {
        ...WARN_OFF,
        plainBlockPageUrl: `${BLOCK_PAGE_URL}?plain`,
      }
    );
    const target = new URL(rules[1].action.redirect.regexSubstitution.replace(/#.*$/, ''));
    expect([target.searchParams.has('plain'), target.searchParams.get('category')]).toEqual([
      true,
      'phishing',
    ]);
  });

  test('category matches count as blocked requests', () => {
    expect(countBlockedRequests([{ rule: { ruleId: 12, rulesetId: '_dynamic' } }])).toBe(1);
  });
});

// B-36: Firefox applies the allowlist rule of the page being left to the next page load.
describe('B-36: pageRuleExceptions — page rules above the allowlist rule', () => {
  const FIREFOX = { ...WARN_ON, pageRuleExceptions: ['www.a.com', '[::1]'] };
  const pageRules = (rules) =>
    rules.filter(({ condition }) => condition.resourceTypes?.join() === 'main_frame');

  test('B-36: page rules outrank the allowlist rule and skip allowlisted hosts', () => {
    const user = buildUserRules(['a.com', '[::1]'], ['b.com'], FIREFOX);
    const category = buildCategoryRules({ malware: ['m.com'] }, { malware: true }, FIREFOX);
    const allow = user.find(({ id }) => id === USER_RULE_IDS.ALLOWLIST);
    const pages = pageRules([...user, ...category]);
    expect(pages.map(({ id }) => id)).toEqual([USER_RULE_IDS.BLOCKLIST_MAIN_FRAME, 11]);
    for (const { priority, condition } of pages) {
      expect(priority).toBeGreaterThan(allow.priority);
      expect(condition.excludedRequestDomains).toEqual(['a.com', '[::1]']);
    }
  });
  test('B-36: an empty allowlist adds no excludedRequestDomains', () => {
    const [, page] = buildUserRules([], ['b.com'], { ...WARN_ON, pageRuleExceptions: [] });
    expect(page.priority).toBeGreaterThan(20_000);
    expect(page.condition).not.toHaveProperty('excludedRequestDomains');
  });
  test('subresource rules stay below the allowlist rule', () => {
    const [allow, subresources] = buildUserRules(['a.com'], ['b.com'], FIREFOX);
    expect(subresources.priority).toBeLessThan(allow.priority);
    expect(subresources.condition).not.toHaveProperty('excludedRequestDomains');
  });
});
