/**
 * @fileoverview Unit tests — request-counter.js (Firefox page block estimate, AD-05)
 * Run: npm test
 */

import { TabBlockCounter, DNR_BLOCK_ERROR } from '../../src/shared/request-counter.js';

const aborted = (requestId, overrides = {}) => ({
  requestId,
  tabId: 1,
  type: 'script',
  error: DNR_BLOCK_ERROR,
  ...overrides,
});

describe('TabBlockCounter', () => {
  let counter;
  beforeEach(() => (counter = new TabBlockCounter()));

  test('counts a request aborted before it was sent', () => {
    expect(counter.recordError(aborted('a'))).toBe(true);
    expect(counter.count(1)).toBe(1);
  });
  test('counts per tab', () => {
    counter.recordError(aborted('a'));
    counter.recordError(aborted('b', { tabId: 2 }));
    counter.recordError(aborted('c', { tabId: 2 }));
    expect([counter.count(1), counter.count(2)]).toEqual([1, 2]);
  });
  test('does not count a request aborted after sending (navigation away, stop)', () => {
    counter.markSent('a');
    expect(counter.recordError(aborted('a'))).toBe(false);
    expect(counter.count(1)).toBe(0);
  });
  test('a completed request is forgotten, so its id is not treated as sent later', () => {
    counter.markSent('a');
    counter.forget('a');
    expect(counter.recordError(aborted('a'))).toBe(true);
  });
  test('does not count other errors', () => {
    expect(counter.recordError(aborted('a', { error: 'NS_ERROR_NET_RESET' }))).toBe(false);
  });
  test('does not count requests without a tab', () => {
    expect(counter.recordError(aborted('a', { tabId: -1 }))).toBe(false);
  });
  test('does not count top-level pages — they are redirected, not aborted', () => {
    expect(counter.recordError(aborted('a', { type: 'main_frame' }))).toBe(false);
  });
  test('resetTab clears only that tab', () => {
    counter.recordError(aborted('a'));
    counter.recordError(aborted('b', { tabId: 2 }));
    counter.resetTab(1);
    expect([counter.count(1), counter.count(2)]).toEqual([0, 1]);
  });
  test('unknown tab → 0', () => {
    expect(counter.count(99)).toBe(0);
  });
});
