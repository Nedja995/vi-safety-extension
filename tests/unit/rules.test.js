/**
 * @fileoverview Unit tests — rules.js
 * Run: npm test
 */

import {
  normaliseHost,
  isInList,
  addToList,
  removeFromList,
  blockHost,
  allowHost,
  shouldShowOverlay,
} from '../../src/shared/rules.js';

describe('normaliseHost', () => {
  test('strips www prefix', () => {
    expect(normaliseHost('www.example.com')).toBe('example.com');
  });
  test('handles full URLs', () => {
    expect(normaliseHost('https://www.example.com/path?q=1')).toBe('example.com');
  });
  test('lowercases', () => {
    expect(normaliseHost('EXAMPLE.COM')).toBe('example.com');
  });
  test('handles bare hostname', () => {
    expect(normaliseHost('sub.example.com')).toBe('sub.example.com');
  });
});

describe('isInList', () => {
  const list = ['example.com', 'blocked.net'];
  test('exact match', () => expect(isInList('example.com', list)).toBe(true));
  test('subdomain match', () => expect(isInList('sub.example.com', list)).toBe(true));
  test('no match', () => expect(isInList('other.com', list)).toBe(false));
  test('www stripped match', () => expect(isInList('www.example.com', list)).toBe(true));
});

describe('addToList', () => {
  test('adds new entry', () => {
    expect(addToList('new.com', ['a.com'])).toEqual(['a.com', 'new.com']);
  });
  test('deduplicates', () => {
    expect(addToList('a.com', ['a.com'])).toEqual(['a.com']);
  });
});

describe('removeFromList', () => {
  test('removes entry', () => {
    expect(removeFromList('a.com', ['a.com', 'b.com'])).toEqual(['b.com']);
  });
  test('no-op if absent', () => {
    expect(removeFromList('c.com', ['a.com', 'b.com'])).toEqual(['a.com', 'b.com']);
  });
});

describe('allowHost', () => {
  test('adds to allowlist and removes from blocklist', () => {
    expect(allowHost('a.com', [], ['a.com', 'b.com'])).toEqual({
      allowlist: ['a.com'],
      blocklist: ['b.com'],
    });
  });
});

describe('blockHost', () => {
  test('adds to blocklist', () => {
    expect(blockHost('a.com', [], []).blocklist).toEqual(['a.com']);
  });

  // B-01 (fixed 2026-12-05): a host must never end up in both lists.
  test('B-01: blocking removes the host from the allowlist', () => {
    expect(blockHost('testsite.studio', ['testsite.studio'], [])).toEqual({
      allowlist: [],
      blocklist: ['testsite.studio'],
    });
  });
});

describe('shouldShowOverlay', () => {
  test('shows for an enabled, blocked host', () => {
    expect(shouldShowOverlay({ enabled: true, isBlocked: true, isAllowed: false })).toBe(true);
  });
  test('hides when protection is disabled', () => {
    expect(shouldShowOverlay({ enabled: false, isBlocked: true, isAllowed: false })).toBe(false);
  });
  test('hides without a state', () => {
    expect(shouldShowOverlay(undefined)).toBe(false);
  });

  // B-07 (fixed 2026-12-05): the allowlist wins over the blocklist.
  test('B-07: allowlisted host shows no overlay even if blocklisted', () => {
    expect(shouldShowOverlay({ enabled: true, isBlocked: true, isAllowed: true })).toBe(false);
  });
});

// Known bug B-03 (TODO.md): invalid input is stored raw; trailing dot kept.
describe('B-03: normaliseHost rejects invalid input', () => {
  test.failing('B-03: trailing dot is stripped', () => {
    expect(normaliseHost('testsite.studio.')).toBe('testsite.studio');
  });
  test.failing('B-03: host with a space is rejected', () => {
    expect(normaliseHost('exa mple.com')).toBe('');
  });
  test.failing('B-03: scheme without host is rejected', () => {
    expect(normaliseHost('http://')).toBe('');
  });
  test.failing('B-03: comma-separated list is rejected', () => {
    expect(normaliseHost('exa mple.com, testsite, http://')).toBe('');
  });
  test.failing('B-03: invalid input is not added to a list', () => {
    expect(addToList('exa mple.com', [])).toEqual([]);
  });
});
