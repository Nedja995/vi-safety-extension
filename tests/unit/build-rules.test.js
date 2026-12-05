/**
 * @fileoverview Unit tests — scripts/build-rules.js (pure parts; no download, no converter)
 * Run: npm test
 */

import {
  mergeDomainRules,
  assignRuleIds,
  assertListPriorities,
} from '../../scripts/build-rules.js';
import { MAX_LIST_RULE_PRIORITY, NON_BLOCKING_RULE_ID_MIN } from '../../src/shared/constants.js';

const block = (condition, priority = 1000) => ({ priority, condition, action: { type: 'block' } });

describe('mergeDomainRules', () => {
  test('merges ||domain^ rules with the same action, priority and condition', () => {
    expect(
      mergeDomainRules([block({ urlFilter: '||b.com^' }), block({ urlFilter: '||a.com^' })])
    ).toEqual([block({ requestDomains: ['a.com', 'b.com'] })]);
  });
  test('keeps groups apart when the remaining condition differs', () => {
    const merged = mergeDomainRules([
      block({ urlFilter: '||a.com^' }),
      block({ urlFilter: '||b.com^', domainType: 'thirdParty' }),
    ]);
    expect(merged).toEqual([
      block({ requestDomains: ['a.com'] }),
      block({ domainType: 'thirdParty', requestDomains: ['b.com'] }),
    ]);
  });
  test('keeps groups apart when the priority differs', () => {
    expect(
      mergeDomainRules([block({ urlFilter: '||a.com^' }), block({ urlFilter: '||b.com^' }, 2000)])
    ).toHaveLength(2);
  });
  test('removes duplicate domains', () => {
    expect(
      mergeDomainRules([block({ urlFilter: '||a.com^' }), block({ urlFilter: '||a.com^' })])
    ).toEqual([block({ requestDomains: ['a.com'] })]);
  });
  test.each(['||a.com/ads^', '||a.com^$', '/banner/*', '||A.com^', '|https://a.com^'])(
    'leaves %s unmerged',
    (urlFilter) => {
      expect(mergeDomainRules([block({ urlFilter })])).toEqual([block({ urlFilter })]);
    }
  );
  test('leaves case-sensitive and requestDomains rules unmerged', () => {
    const rules = [
      block({ urlFilter: '||a.com^', isUrlFilterCaseSensitive: true }),
      block({ urlFilter: '||a.com^', requestDomains: ['x.com'] }),
    ];
    expect(mergeDomainRules(rules)).toEqual(rules);
  });
});

describe('assignRuleIds', () => {
  test('blocking rules from 1, other actions from NON_BLOCKING_RULE_ID_MIN', () => {
    const rules = [
      { action: { type: 'block' } },
      { action: { type: 'allow' } },
      { action: { type: 'redirect' } },
      { action: { type: 'modifyHeaders' } },
      { action: { type: 'allowAllRequests' } },
    ];
    expect(assignRuleIds(rules).map((r) => r.id)).toEqual([
      1,
      NON_BLOCKING_RULE_ID_MIN,
      2,
      NON_BLOCKING_RULE_ID_MIN + 1,
      NON_BLOCKING_RULE_ID_MIN + 2,
    ]);
  });
  test('id is the first key (readable output)', () => {
    expect(Object.keys(assignRuleIds([{ action: { type: 'block' } }])[0])[0]).toBe('id');
  });
});

describe('assertListPriorities', () => {
  test('accepts priorities up to MAX_LIST_RULE_PRIORITY', () => {
    expect(() =>
      assertListPriorities([block({}, MAX_LIST_RULE_PRIORITY), { condition: {} }])
    ).not.toThrow();
  });
  test('rejects a list rule that could override the user rules', () => {
    expect(() => assertListPriorities([block({}, MAX_LIST_RULE_PRIORITY + 1)])).toThrow(
      `List rule priority ${MAX_LIST_RULE_PRIORITY + 1} exceeds ${MAX_LIST_RULE_PRIORITY}`
    );
  });
});
