/**
 * @fileoverview Unit tests — dynamic-rules.js
 * Run: npm test
 */

import {
  toRequestDomains,
  buildUserRules,
  countBlockedRequests,
  USER_RULE_IDS,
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
  test('drops bracketed IPv6 literals, keeps IPv4', () => {
    expect(toRequestDomains(['[::1]', '192.168.0.1'])).toEqual(['192.168.0.1']);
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
