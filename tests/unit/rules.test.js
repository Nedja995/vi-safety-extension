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
  shouldStayOnBlockPage,
  isSiteBlocked,
  tabHost,
  coveringEntry,
  removeCovering,
  parseBlockedUrl,
  listedCategory,
  blockReason,
  blockPageCategory,
  rulesReleaseSite,
} from '../../src/shared/rules.js';
import { DEFAULTS, RULE_SCOPE, STORAGE_KEYS } from '../../src/shared/constants.js';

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

// AD-09 gap coverage (v0.2.4): rules from .agents/architecture.md AD-09 without a prior test.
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

describe('AD-10: shouldStayOnBlockPage', () => {
  const blocked = { enabled: true, isBlocked: true, isAllowed: false };
  test('full page stays while warnings are ON', () => {
    expect(shouldStayOnBlockPage({ ...blocked, showWarnings: true }, false)).toBe(true);
  });
  test('full page leaves when warnings are OFF', () => {
    expect(shouldStayOnBlockPage({ ...blocked, showWarnings: false }, false)).toBe(false);
  });
  test('B-12: plain page stays while warnings are OFF', () => {
    expect(shouldStayOnBlockPage({ ...blocked, showWarnings: false }, true)).toBe(true);
  });
  test('B-12: plain page leaves when warnings are ON', () => {
    expect(shouldStayOnBlockPage({ ...blocked, showWarnings: true }, true)).toBe(false);
  });
  test('plain page leaves when the site is allowed, unblocked or protection is OFF', () => {
    expect(shouldStayOnBlockPage({ ...blocked, isAllowed: true, showWarnings: false }, true)).toBe(
      false
    );
    expect(shouldStayOnBlockPage({ ...blocked, isBlocked: false, showWarnings: false }, true)).toBe(
      false
    );
    expect(shouldStayOnBlockPage({ ...blocked, enabled: false, showWarnings: false }, true)).toBe(
      false
    );
  });
  test('plain page leaves without a state', () => {
    expect(shouldStayOnBlockPage(undefined, true)).toBe(false);
  });
});

describe('B-16: tabHost', () => {
  const BLOCK_PAGE = 'moz-extension://uuid/blockpage/blockpage.html';
  test('a web page → its host', () => {
    expect(tabHost('https://www.example.com/a', BLOCK_PAGE)).toBe('example.com');
  });
  test('the block page → the blocked site from the fragment', () => {
    expect(tabHost(`${BLOCK_PAGE}#https://www.blocked.example/a`, BLOCK_PAGE)).toBe(
      'blocked.example'
    );
  });
  test('the plain block page → the blocked site', () => {
    expect(tabHost(`${BLOCK_PAGE}?plain#https://blocked.example/`, BLOCK_PAGE)).toBe(
      'blocked.example'
    );
  });
  test('the block page without a valid fragment → no host, never the extension id', () => {
    expect(tabHost(`${BLOCK_PAGE}#javascript:alert(1)`, BLOCK_PAGE)).toBe('');
    expect(tabHost(BLOCK_PAGE, BLOCK_PAGE)).toBe('');
  });
  test.each([
    'chrome://version/',
    'edge://settings/privacy',
    'about:config',
    'moz-extension://uuid/options/options.html',
    'view-source:https://example.com/',
    'file:///C:/page.html',
    '',
  ])('B-35: %s is not a website → no host', (url) => {
    expect(tabHost(url, BLOCK_PAGE)).toBe('');
  });
});

describe('B-02: coveringEntry', () => {
  const list = ['other.example', 'example.com'];
  test('a subdomain → the listed parent', () => {
    expect(coveringEntry('https://sub.example.com/a', list)).toBe('example.com');
  });
  test('the site itself → its own entry', () => {
    expect(coveringEntry('www.example.com', list)).toBe('example.com');
  });
  test('not covered, or not a valid host → null', () => {
    expect(coveringEntry('notexample.com', list)).toBeNull();
    expect(coveringEntry('exa mple.com', list)).toBeNull();
  });
});

// AD-14: a category-blocked site is not on the user blocklist — without this the block page would loop.
describe('AD-14: isSiteBlocked', () => {
  test('a site on the user blocklist is blocked', () => {
    expect(isSiteBlocked('www.b.com', null, ['b.com'], {})).toBe(true);
  });
  test('a category page stays blocked while its category is ON', () => {
    expect(isSiteBlocked('phish.example', 'phishing', [], { phishing: true })).toBe(true);
  });
  test('a category page is no longer blocked when its category is OFF or unknown', () => {
    expect(isSiteBlocked('phish.example', 'phishing', [], { phishing: false })).toBe(false);
    expect(isSiteBlocked('phish.example', 'phishing', [], undefined)).toBe(false);
  });
  test('without a category only the blocklist counts', () => {
    expect(isSiteBlocked('phish.example', null, [], { phishing: true })).toBe(false);
  });
});

// B-22: page check while the browser rejects the category rules (Safari).
describe('B-22: listedCategory', () => {
  const lists = { malware: new Set(['mal.example']), phishing: new Set(['www.phish.example']) };
  const ON = { malware: true, phishing: true };

  test('matches the listed host and its subdomains on a label boundary', () => {
    expect(listedCategory('https://mal.example/a', lists, ON)).toBe('malware');
    expect(listedCategory('http://a.b.mal.example/', lists, ON)).toBe('malware');
    expect(listedCategory('https://notmal.example/', lists, ON)).toBeNull();
    expect(listedCategory('https://example/', lists, ON)).toBeNull();
  });

  test('keeps www. — list entries are exact hosts', () => {
    expect(listedCategory('https://www.phish.example/', lists, ON)).toBe('phishing');
    expect(listedCategory('https://phish.example/', lists, ON)).toBeNull();
  });

  test('ignores categories that are OFF', () => {
    expect(listedCategory('https://mal.example/', lists, { ...ON, malware: false })).toBeNull();
    expect(listedCategory('https://mal.example/', lists, undefined)).toBeNull();
  });

  test('host case and trailing dot are normalised', () => {
    expect(listedCategory('https://MAL.Example./', lists, ON)).toBe('malware');
  });

  test('non-http(s) and invalid URLs never match', () => {
    expect(listedCategory('ftp://mal.example/', lists, ON)).toBeNull();
    expect(listedCategory('not a url', lists, ON)).toBeNull();
  });
});

describe('v0.5.3: blockReason', () => {
  test('remote-list categories name the threat', () => {
    expect(blockReason('malware')).toBe('malware');
    expect(blockReason('phishing')).toBe('phishing');
  });

  test('no category is the user blocklist', () => {
    expect(blockReason(null)).toBe('blocklist');
    expect(blockReason('')).toBe('blocklist');
  });

  test('an unknown category gets the generic text', () => {
    expect(blockReason('adult')).toBe('site');
    expect(blockReason('<script>')).toBe('site');
  });
});

describe('v0.5.3: blockPageCategory', () => {
  const PAGE = 'chrome-extension://abc/blockpage/blockpage.html';
  const ON = { malware: true, phishing: true };

  test('the category of a block-page tab while it is ON', () => {
    expect(blockPageCategory(`${PAGE}?category=malware#https://mal.example/`, PAGE, ON)).toBe(
      'malware'
    );
    expect(blockPageCategory(`${PAGE}?plain=&category=phishing#https://p.example/`, PAGE, ON)).toBe(
      'phishing'
    );
  });

  test('null when the category is OFF or missing', () => {
    const url = `${PAGE}?category=malware#https://mal.example/`;
    expect(blockPageCategory(url, PAGE, { ...ON, malware: false })).toBeNull();
    expect(blockPageCategory(url, PAGE, undefined)).toBeNull();
    expect(blockPageCategory(`${PAGE}#https://blocked.example/`, PAGE, ON)).toBeNull();
  });

  test('null for any other page', () => {
    expect(blockPageCategory('https://site.example/?category=malware', PAGE, ON)).toBeNull();
  });
});

describe('B-25: rulesReleaseSite', () => {
  const settings = (changes = {}) => ({ ...DEFAULTS, ...changes });
  const release = (page, scope, changes) =>
    rulesReleaseSite(
      { host: 'site.example', category: null, plain: false, ...page },
      {
        scope,
        settings: settings(changes),
      }
    );
  const malwareOff = { [STORAGE_KEYS.CATEGORIES]: { malware: false, phishing: true } };
  const listed = { [STORAGE_KEYS.BLOCKLIST]: ['site.example'] };
  const allowed = { [STORAGE_KEYS.ALLOWLIST]: ['site.example'] };
  const off = { [STORAGE_KEYS.ENABLED]: false };
  const noWarnings = { [STORAGE_KEYS.SHOW_WARNINGS]: false };
  const MALWARE = { category: 'malware' };

  describe('category page', () => {
    test('stays after a category sync that still had the category ON', () => {
      expect(release(MALWARE, RULE_SCOPE.CATEGORY)).toBe(false);
    });
    test('leaves after the category sync without the category', () => {
      expect(release(MALWARE, RULE_SCOPE.CATEGORY, malwareOff)).toBe(true);
    });
    test('protection OFF: waits for the category sync', () => {
      expect(release(MALWARE, RULE_SCOPE.USER, off)).toBe(false);
      expect(release(MALWARE, RULE_SCOPE.CATEGORY, off)).toBe(true);
    });
    test('category OFF: a user sync removes no category rule', () => {
      expect(release(MALWARE, RULE_SCOPE.USER, malwareOff)).toBe(false);
    });
    test('allowlisted: leaves after the user sync, not the category sync', () => {
      expect(release(MALWARE, RULE_SCOPE.USER, allowed)).toBe(true);
      expect(release(MALWARE, RULE_SCOPE.CATEGORY, allowed)).toBe(false);
    });
    test('warnings switched: leaves for the other page mode after the category sync', () => {
      expect(release(MALWARE, RULE_SCOPE.CATEGORY, noWarnings)).toBe(true);
      expect(release({ ...MALWARE, plain: true }, RULE_SCOPE.CATEGORY, noWarnings)).toBe(false);
    });
  });

  describe('user-blocklist page', () => {
    test('stays while the user sync still had the site on the blocklist', () => {
      expect(release({}, RULE_SCOPE.USER, listed)).toBe(false);
    });
    test('leaves after a user sync without the site, with it allowed, or with protection OFF', () => {
      expect(release({}, RULE_SCOPE.USER)).toBe(true);
      expect(release({}, RULE_SCOPE.USER, { ...listed, ...allowed })).toBe(true);
      expect(release({}, RULE_SCOPE.USER, { ...listed, ...off })).toBe(true);
    });
    test('a category sync removes no user rule', () => {
      expect(release({}, RULE_SCOPE.CATEGORY)).toBe(false);
      expect(release({}, RULE_SCOPE.CATEGORY, off)).toBe(false);
    });
  });
});

describe('B-32: removeCovering', () => {
  test('a subdomain takes every covering entry off, others stay', () => {
    const list = ['www.example.org', 'a.example.org', 'x.b.a.example.org', 'other.example'];
    expect(removeCovering('b.a.example.org', list)).toEqual(['x.b.a.example.org', 'other.example']);
  });
  test('an invalid host changes nothing', () => {
    expect(removeCovering('exa mple.org', ['example.org'])).toEqual(['example.org']);
  });
});
