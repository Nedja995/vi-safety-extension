/**
 * @fileoverview Unit tests — serial-queue.js (B-19, B-23)
 * Run: npm test
 */

import { jest } from '@jest/globals';
import { createSerialQueue } from '../../src/shared/serial-queue.js';

/** A task that records start / end in `log` and takes `ms` milliseconds. */
const task = (log, name, ms) => async () => {
  log.push(`${name}:start`);
  await new Promise((resolve) => setTimeout(resolve, ms));
  log.push(`${name}:end`);
};

describe('createSerialQueue', () => {
  test('runs tasks strictly one after another, in order', async () => {
    const enqueue = createSerialQueue();
    const log = [];
    await Promise.all([enqueue(task(log, 'a', 10)), enqueue(task(log, 'b', 0))]);
    expect(log).toEqual(['a:start', 'a:end', 'b:start', 'b:end']);
  });

  test('the caller gets its own task rejection', async () => {
    const enqueue = createSerialQueue();
    await expect(
      enqueue(async () => {
        throw new Error('sync failed');
      })
    ).rejects.toThrow('sync failed');
  });

  test('a task after a failed one still runs and resolves', async () => {
    const enqueue = createSerialQueue();
    const log = [];
    const failed = enqueue(async () => {
      throw new Error('sync failed');
    });
    const next = enqueue(task(log, 'b', 0));
    await expect(failed).rejects.toThrow('sync failed');
    await expect(next).resolves.toBeUndefined();
    expect(log).toEqual(['b:start', 'b:end']);
  });

  test('separate queues do not wait for each other', async () => {
    const first = createSerialQueue();
    const second = createSerialQueue();
    const log = [];
    await Promise.all([first(task(log, 'a', 10)), second(task(log, 'b', 0))]);
    expect(log).toEqual(['a:start', 'b:start', 'b:end', 'a:end']);
  });
});

// B-25: the backgrounds tell the block page when every queued rule sync has finished.
describe('createSerialQueue onIdle', () => {
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  test('B-25: runs once, after the last pending task — not after each one', async () => {
    const onIdle = jest.fn();
    const enqueue = createSerialQueue({ onIdle });
    const log = [];
    const first = enqueue(task(log, 'a', 10));
    const last = enqueue(task(log, 'b', 0));
    await first;
    await tick();
    expect(onIdle).not.toHaveBeenCalled();
    await last;
    await tick();
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  test('B-25: runs after a rejected last task too', async () => {
    const onIdle = jest.fn();
    const enqueue = createSerialQueue({ onIdle });
    await expect(enqueue(async () => Promise.reject(new Error('x')))).rejects.toThrow('x');
    await tick();
    expect(onIdle).toHaveBeenCalledTimes(1);
  });

  test('B-25: runs again for a later batch', async () => {
    const onIdle = jest.fn();
    const enqueue = createSerialQueue({ onIdle });
    await enqueue(async () => {});
    await tick();
    await enqueue(async () => {});
    await tick();
    expect(onIdle).toHaveBeenCalledTimes(2);
  });
});
