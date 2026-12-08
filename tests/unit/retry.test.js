/**
 * @fileoverview Unit tests — retry.js (B-24)
 * Run: npm test
 */

import { jest } from '@jest/globals';
import { retryAsync } from '../../src/shared/retry.js';

afterEach(() => jest.useRealTimers());

describe('retryAsync', () => {
  test('resolves with the first successful value without retrying', async () => {
    const fn = jest.fn().mockResolvedValue('state');
    await expect(retryAsync(fn, { attempts: 4, delayMs: 0 })).resolves.toBe('state');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  test('retries after a rejection and resolves with the later value', async () => {
    const fn = jest
      .fn()
      .mockRejectedValueOnce(new Error('not ready'))
      .mockRejectedValueOnce(new Error('not ready'))
      .mockResolvedValue('state');
    await expect(retryAsync(fn, { attempts: 4, delayMs: 0 })).resolves.toBe('state');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  test('rethrows the last error after all attempts fail', async () => {
    const fn = jest
      .fn()
      .mockRejectedValueOnce(new Error('first'))
      .mockRejectedValueOnce(new Error('second'))
      .mockRejectedValueOnce(new Error('last'));
    await expect(retryAsync(fn, { attempts: 3, delayMs: 0 })).rejects.toThrow('last');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  test('waits delayMs between attempts and not after the last one', async () => {
    jest.useFakeTimers();
    const fn = jest.fn().mockRejectedValue(new Error('not ready'));
    const result = retryAsync(fn, { attempts: 2, delayMs: 500 });
    const settled = expect(result).rejects.toThrow('not ready');

    await jest.advanceTimersByTimeAsync(0);
    expect(fn).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(499);
    expect(fn).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(1);
    expect(fn).toHaveBeenCalledTimes(2);
    await settled;
    expect(jest.getTimerCount()).toBe(0);
  });

  test.each([0, -1, 1.5, Number.NaN])(
    'rejects attempts = %p without calling fn',
    async (attempts) => {
      const fn = jest.fn();
      await expect(retryAsync(fn, { attempts, delayMs: 0 })).rejects.toThrow(RangeError);
      expect(fn).not.toHaveBeenCalled();
    }
  );
});
