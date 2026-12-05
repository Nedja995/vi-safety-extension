/**
 * @fileoverview Unit tests — dynamic-rules.js
 * Run: npm test
 */

import { toRequestDomains, buildUserRules, USER_RULE_IDS } from '../../src/shared/dynamic-rules.js';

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
  test('no rules for empty lists', () => {
    expect(buildUserRules([], [])).toEqual([]);
  });
  test('no rules when every entry is invalid', () => {
    expect(buildUserRules(['http://'], ['exa mple.com'])).toEqual([]);
  });
  test('allowlist → allowAllRequests above the static ruleset priority', () => {
    expect(buildUserRules(['a.com'], [])).toEqual([
      {
        id: USER_RULE_IDS.ALLOWLIST,
        priority: 2,
        action: { type: 'allowAllRequests' },
        condition: { requestDomains: ['a.com'], resourceTypes: ['main_frame', 'sub_frame'] },
      },
    ]);
  });
  test('blocklist → block every resource type except main_frame', () => {
    expect(buildUserRules([], ['b.com'])).toEqual([
      {
        id: USER_RULE_IDS.BLOCKLIST_SUBRESOURCES,
        priority: 1,
        action: { type: 'block' },
        condition: { requestDomains: ['b.com'] },
      },
    ]);
  });
  test('both lists → both rules with distinct ids', () => {
    expect(buildUserRules(['a.com'], ['b.com']).map((r) => r.id)).toEqual([
      USER_RULE_IDS.ALLOWLIST,
      USER_RULE_IDS.BLOCKLIST_SUBRESOURCES,
    ]);
  });
});
