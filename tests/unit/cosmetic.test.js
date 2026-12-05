/**
 * @fileoverview Unit tests — cosmetic.js (AD-12)
 * Run: npm test
 */

import { buildCosmeticCss } from '../../src/shared/cosmetic.js';

const data = (generic = [], specific = {}, exceptions = {}) => ({ generic, specific, exceptions });

describe('buildCosmeticCss', () => {
  test('generic selectors in one :is() rule', () => {
    expect(buildCosmeticCss(data(['.a', '.b']), 'x.com')).toBe(
      ':is(.a,.b){display:none!important}'
    );
  });
  test('nothing to hide → empty string', () => {
    expect(buildCosmeticCss(data(), 'x.com')).toBe('');
  });
  test('adds selectors of the host and its parent domains only', () => {
    const css = buildCosmeticCss(
      data([], {
        'x.com': ['.p'],
        'sub.x.com': ['.s'],
        'y.com': ['.y'],
        'other.sub.x.com': ['.o'],
      }),
      'sub.x.com'
    );
    expect(css).toBe(':is(.s,.p){display:none!important}');
  });
  test('exceptions of the host and its parents remove selectors', () => {
    const css = buildCosmeticCss(
      data(
        ['.ad', '.banner'],
        { 'x.com': ['.promo'] },
        { 'x.com': ['.ad'], 'sub.x.com': ['.promo'] }
      ),
      'sub.x.com'
    );
    expect(css).toBe(':is(.banner){display:none!important}');
  });
  test('removes duplicates', () => {
    expect(buildCosmeticCss(data(['.a'], { 'x.com': ['.a'] }), 'x.com')).toBe(
      ':is(.a){display:none!important}'
    );
  });
  test('splits into rules of 1000 selectors', () => {
    const generic = Array.from({ length: 2001 }, (_, i) => `.s${i}`);
    const rules = buildCosmeticCss(data(generic), 'x.com').split('\n');
    expect(rules).toHaveLength(3);
    expect(rules[2]).toBe(':is(.s2000){display:none!important}');
  });
  test('ignores prototype keys as domains', () => {
    expect(buildCosmeticCss(data(), 'constructor')).toBe('');
  });
});
