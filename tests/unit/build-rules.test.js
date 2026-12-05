/**
 * @fileoverview Unit tests — scripts/build-rules.js (pure parts; no download, no converter)
 * Run: npm test
 */

import {
  mergeDomainRules,
  assignRuleIds,
  assertListPriorities,
  parseCosmeticFilters,
  removeChromeOnlyResourceTypes,
  packageDataRedirects,
} from '../../scripts/build-rules.js';
import { MAX_LIST_RULE_PRIORITY, NON_BLOCKING_RULE_ID_MIN } from '../../src/shared/constants.js';
import { readFileSync } from 'fs';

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

describe('parseCosmeticFilters (AD-12)', () => {
  test('generic, site-specific and sorted output', () => {
    expect(parseCosmeticFilters(['##.b', '##.a', 'x.com,y.com##.promo', 'x.com##.top'])).toEqual({
      generic: ['.a', '.b'],
      specific: { 'x.com': ['.promo', '.top'], 'y.com': ['.promo'] },
      exceptions: {},
    });
  });
  test('domain exceptions (#@#) and negated domains (~)', () => {
    expect(parseCosmeticFilters(['##.ad', 'x.com#@#.ad', '~y.com##.banner'])).toEqual({
      generic: ['.ad', '.banner'],
      specific: {},
      exceptions: { 'x.com': ['.ad'], 'y.com': ['.banner'] },
    });
  });
  test('mixed included and negated domains', () => {
    expect(parseCosmeticFilters(['a.com,~b.a.com##.x'])).toEqual({
      generic: [],
      specific: { 'a.com': ['.x'] },
      exceptions: { 'b.a.com': ['.x'] },
    });
  });
  test('a generic exception removes the generic selector', () => {
    expect(parseCosmeticFilters(['##.ad', '##.keep', '#@#.ad']).generic).toEqual(['.keep']);
  });
  test.each([
    'x.com#?#.ad:-abp-has(span)',
    'x.com#$#abort-on-property-read ads',
    '##div:has-text(Sponsored)',
    '##.a:xpath(//div)',
    'example.*##.ad',
    '##.a{color:red}',
    '##.a } body { display:none',
    '||ads.com^',
    '@@||ads.com^$document',
    '! comment ##.ad',
  ])('drops %s', (line) => {
    expect(parseCosmeticFilters([line])).toEqual({ generic: [], specific: {}, exceptions: {} });
  });
  test('keeps :has() (native CSS)', () => {
    expect(parseCosmeticFilters(['##div:has(> .ad)']).generic).toEqual(['div:has(> .ad)']);
  });
});

describe('removeChromeOnlyResourceTypes (B-15)', () => {
  test('removes webbundle and webtransport, keeps the other types', () => {
    const [rule] = removeChromeOnlyResourceTypes([
      block({ urlFilter: 'ad', resourceTypes: ['script', 'webbundle', 'webtransport'] }),
    ]);
    expect(rule.condition.resourceTypes).toEqual(['script']);
  });
  test('drops a rule that named only Chrome-only types — empty would match every type', () => {
    expect(removeChromeOnlyResourceTypes([block({ resourceTypes: ['webbundle'] })])).toEqual([]);
  });
  test('removes them from excludedResourceTypes and drops an emptied list', () => {
    const [rule] = removeChromeOnlyResourceTypes([
      block({ urlFilter: 'ad', excludedResourceTypes: ['webbundle'] }),
    ]);
    expect(rule.condition).toEqual({ urlFilter: 'ad' });
  });
  test('leaves rules without resource types unchanged', () => {
    const rule = block({ urlFilter: 'ad' });
    expect(removeChromeOnlyResourceTypes([rule])[0]).toBe(rule);
  });
});

describe('packageDataRedirects (B-17)', () => {
  const redirect = (url) => ({
    priority: 1000,
    condition: {},
    action: { type: 'redirect', redirect: { url } },
  });

  test('base64 data: target → packaged file, rule uses extensionPath', () => {
    const { rules, files } = packageDataRedirects([redirect('data:video/mp4;base64,AAEC')]);
    const [[name, bytes]] = [...files];
    expect(name).toMatch(/^[0-9a-f]{12}\.mp4$/);
    expect([...bytes]).toEqual([0, 1, 2]);
    expect(rules[0].action.redirect).toEqual({ extensionPath: `/rules/redirect/${name}` });
  });
  test('plain data: target (empty script) → empty .js file', () => {
    const { files } = packageDataRedirects([redirect('data:application/javascript,')]);
    const [[name, bytes]] = [...files];
    expect(name.endsWith('.js')).toBe(true);
    expect(bytes.length).toBe(0);
  });
  test('equal targets share one file', () => {
    const { files } = packageDataRedirects([
      redirect('data:video/mp4;base64,AAEC'),
      redirect('data:video/mp4;base64,AAEC'),
    ]);
    expect(files.size).toBe(1);
  });
  test('other rules and http redirects are unchanged', () => {
    const http = redirect('https://example.com/x.js');
    const blockRule = block({ urlFilter: 'ad' });
    expect(packageDataRedirects([http, blockRule]).rules).toEqual([http, blockRule]);
  });
  test('an unknown MIME type fails the update', () => {
    expect(() => packageDataRedirects([redirect('data:image/gif;base64,R0lG')])).toThrow(
      'image/gif'
    );
  });
});

describe('generated rulesets (src/rules)', () => {
  /** Read a generated ruleset from the repository. */
  const ruleset = (name) =>
    JSON.parse(readFileSync(new URL(`../../src/rules/${name}.json`, import.meta.url), 'utf8'));

  // B-15 (fixed 2026-12-05): Firefox dropped a whole rule that named a resource type it does not know.
  test('B-15: no rule names a Chrome-only resource type (webbundle, webtransport)', () => {
    const chromeOnly = ['webbundle', 'webtransport'];
    for (const name of ['easylist', 'easyprivacy', 'block_rules']) {
      const offending = ruleset(name).filter(({ condition }) =>
        [...(condition.resourceTypes ?? []), ...(condition.excludedResourceTypes ?? [])].some((t) =>
          chromeOnly.includes(t)
        )
      );
      expect(offending).toEqual([]);
    }
  });

  // B-17 (fixed 2026-12-05): Firefox refused a redirect to a `data:` URL and dropped the rule.
  test('B-17: no rule redirects to a data: URL', () => {
    for (const name of ['easylist', 'easyprivacy', 'block_rules']) {
      const offending = ruleset(name).filter(({ action }) =>
        action.redirect?.url?.startsWith('data:')
      );
      expect(offending).toEqual([]);
    }
  });
});
