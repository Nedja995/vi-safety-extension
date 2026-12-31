/**
 * @fileoverview Unit tests — request-counter.js (Firefox page block estimate, total, AD-05)
 * Run: npm test
 */

import { jest } from '@jest/globals';
import {
  BlockedTotal,
  TabBlockCounter,
  DNR_BLOCK_ERROR,
  MV3_BLOCK_ERROR,
  isBlockedSubresource,
} from '../../src/shared/request-counter.js';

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

describe('isBlockedSubresource (Chrome, Edge)', () => {
  test('counts a request the browser blocked', () => {
    expect(isBlockedSubresource({ type: 'script', error: MV3_BLOCK_ERROR })).toBe(true);
  });
  test('does not count top-level pages', () => {
    expect(isBlockedSubresource({ type: 'main_frame', error: MV3_BLOCK_ERROR })).toBe(false);
  });
  test('does not count other errors', () => {
    expect(isBlockedSubresource({ type: 'script', error: 'net::ERR_ABORTED' })).toBe(false);
  });
});

describe('BlockedTotal', () => {
  let stored;
  let read;
  let write;
  let total;
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    stored = 10;
    read = jest.fn(async () => stored);
    write = jest.fn(async (value) => {
      stored = value;
    });
    total = new BlockedTotal({ read, write, delayMs: 1000 });
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('adds a burst to the stored total in one write, one delay after its first request', async () => {
    total.add();
    await jest.advanceTimersByTimeAsync(600);
    total.add();
    total.add();
    await jest.advanceTimersByTimeAsync(399);
    expect(write).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1); // later requests do not postpone the write
    expect(write.mock.calls).toEqual([[13]]);
  });
  test('the next burst gets its own write', async () => {
    total.add();
    await jest.advanceTimersByTimeAsync(1000);
    total.add();
    await jest.advanceTimersByTimeAsync(1000);
    expect(write.mock.calls).toEqual([[11], [12]]);
  });
  test('current() includes requests that are not written yet, and writes them once', async () => {
    total.add();
    total.add();
    expect(await total.current()).toBe(12);
    await jest.advanceTimersByTimeAsync(1000);
    expect(write.mock.calls).toEqual([[12]]);
  });
  test('current() without new requests writes nothing', async () => {
    expect(await total.current()).toBe(10);
    expect(write).not.toHaveBeenCalled();
  });
  test('a request during a running write is kept for the next one', async () => {
    write.mockImplementationOnce(async (value) => {
      total.add();
      stored = value;
    });
    total.add();
    await jest.advanceTimersByTimeAsync(2000);
    expect(write.mock.calls).toEqual([[11], [12]]);
  });
  test('a failed read never overwrites the stored total; the requests are written later', async () => {
    read.mockRejectedValueOnce(new Error('broken'));
    total.add();
    await jest.advanceTimersByTimeAsync(1000);
    expect(write).not.toHaveBeenCalled();
    total.add();
    await jest.advanceTimersByTimeAsync(1000);
    expect(write.mock.calls).toEqual([[12]]);
  });
  test('a failed write keeps the requests, also for current()', async () => {
    write.mockRejectedValue(new Error('quota'));
    total.add();
    expect(await total.current()).toBe(11);
    expect(stored).toBe(10);
  });
});
