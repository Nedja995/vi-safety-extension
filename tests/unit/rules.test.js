/**
 * @fileoverview Unit tests — rules.js
 * Run: npm test
 */

import {
  normaliseHost,
  isInList,
  addToList,
  removeFromList,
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
