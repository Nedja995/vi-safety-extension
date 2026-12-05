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
  parseBlockedUrl,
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
    expect(
      shouldShowOverlay({ enabled: true, isBlocked: true, isAllowed: false, showWarnings: true })
    ).toBe(true);
  });
  test('hides when protection is disabled', () => {
    expect(
      shouldShowOverlay({ enabled: false, isBlocked: true, isAllowed: false, showWarnings: true })
    ).toBe(false);
  });
  test('hides when the warning setting is OFF (AD-05)', () => {
    expect(
      shouldShowOverlay({ enabled: true, isBlocked: true, isAllowed: false, showWarnings: false })
    ).toBe(false);
  });
  test('hides without a state', () => {
    expect(shouldShowOverlay(undefined)).toBe(false);
  });

  // B-07 (fixed 2026-12-05): the allowlist wins over the blocklist.
  test('B-07: allowlisted host shows no overlay even if blocklisted', () => {
    expect(
      shouldShowOverlay({ enabled: true, isBlocked: true, isAllowed: true, showWarnings: true })
    ).toBe(false);
  });
});

// B-03 (fixed 2026-12-05): invalid input rejected (''), trailing dot stripped.
describe('B-03: normaliseHost rejects invalid input', () => {
  test('B-03: trailing dot is stripped', () => {
    expect(normaliseHost('testsite.studio.')).toBe('testsite.studio');
  });
  test('B-03: host with a space is rejected', () => {
    expect(normaliseHost('exa mple.com')).toBe('');
  });
  test('B-03: scheme without host is rejected', () => {
    expect(normaliseHost('http://')).toBe('');
  });
  test('B-03: comma-separated list is rejected', () => {
    expect(normaliseHost('exa mple.com, testsite, http://')).toBe('');
  });
  test('B-03: invalid input is not added to a list', () => {
    expect(addToList('exa mple.com', [])).toEqual([]);
  });
  test('B-03: stored invalid entries never match', () => {
    expect(isInList('example.com', ['http://', 'exa mple.com'])).toBe(false);
  });
  test('B-03: a raw entry stored before the fix can be removed', () => {
    expect(removeFromList('exa mple.com', ['exa mple.com', 'http://', 'a.com'])).toEqual([
      'http://',
      'a.com',
    ]);
  });
});

// AD-09 gap coverage (v0.2.4): rules from docs/architecture.md AD-09 without a prior test.
describe('AD-09: normaliseHost input and normalisation', () => {
  test('drops scheme, port, path, query and fragment', () => {
    expect(normaliseHost('https://www.Example.com:443/a?q=1#x')).toBe('example.com');
  });
  test('drops the port of a bare host', () => {
    expect(normaliseHost('example.com:8080')).toBe('example.com');
  });
  test('strips only one leading www.', () => {
    expect(normaliseHost('www.www.example.com')).toBe('www.example.com');
  });
  test('stores IDN as punycode', () => {
    expect(normaliseHost('münchen.de')).toBe('xn--mnchen-3ya.de');
  });
});

describe('AD-09: normaliseHost valid hosts', () => {
  test('accepts an IPv4 address', () => {
    expect(normaliseHost('https://192.168.0.1/x')).toBe('192.168.0.1');
  });
  test('accepts a bracketed IPv6 literal and drops its port', () => {
    expect(normaliseHost('http://[::1]:8080/')).toBe('[::1]');
  });
  test('lowercases a bracketed IPv6 literal', () => {
    expect(normaliseHost('[2001:DB8::1]')).toBe('[2001:db8::1]');
  });
  test.each(['testsite', 'localhost'])('accepts single-label host %s', (host) => {
    expect(normaliseHost(host)).toBe(host);
  });
});

describe('AD-09: normaliseHost invalid input', () => {
  test('rejects an encoded space (%20)', () => {
    expect(normaliseHost('exa%20mple.com')).toBe('');
  });
  test.each(['a..com', '.example.com'])('rejects empty label in %s', (host) => {
    expect(normaliseHost(host)).toBe('');
  });
});

describe('AD-09: isInList match semantics', () => {
  test('matches subdomains only on a label boundary', () => {
    expect(isInList('testsite.studio', ['site.studio'])).toBe(false);
  });
  test('a www. entry covers the bare domain and its subdomains', () => {
    expect(isInList('example.com', ['www.example.com'])).toBe(true);
    expect(isInList('sub.example.com', ['www.example.com'])).toBe(true);
  });
  test('an IDN entry matches its punycode host', () => {
    expect(isInList('xn--mnchen-3ya.de', ['münchen.de'])).toBe(true);
  });
});

describe('AD-10: parseBlockedUrl', () => {
  test('reads the original URL and its host from the fragment', () => {
    expect(parseBlockedUrl('#https://www.Example.com/a?q=1#x')).toEqual({
      url: 'https://www.example.com/a?q=1#x',
      host: 'example.com',
    });
  });
  test('accepts http', () => {
    expect(parseBlockedUrl('#http://b.com/')?.host).toBe('b.com');
  });
  test.each(['#javascript:alert(1)', '#data:text/html,x', '#chrome://settings', '#file:///c:/x'])(
    'rejects non-web URL %s',
    (hash) => {
      expect(parseBlockedUrl(hash)).toBeNull();
    }
  );
  test.each(['', '#', '#not a url', '#https://exa mple.com/'])(
    'rejects invalid input %p',
    (hash) => {
      expect(parseBlockedUrl(hash)).toBeNull();
    }
  );
});
