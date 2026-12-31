/**
 * @fileoverview Counts of requests blocked by `declarativeNetRequest` (AD-05), fed by
 * non-blocking `webRequest` events: the per-tab estimate on Firefox, which has no
 * `getMatchedRules`, and the running total. Pure bookkeeping — no browser API calls.
 *
 * Firefox cancels a DNR-blocked request with `NS_ERROR_ABORT` before it is sent.
 * Requests aborted after sending (navigation away, stop) are not counted; requests
 * cancelled the same way by another blocker are, so the number is an estimate.
 */

import { createSerialQueue } from './serial-queue.js';

/** `webRequest.onErrorOccurred` error of a request cancelled by DNR in Firefox. */
export const DNR_BLOCK_ERROR = 'NS_ERROR_ABORT';

/** `webRequest.onErrorOccurred` error of a request blocked by an extension in Chrome and Edge. */
export const MV3_BLOCK_ERROR = 'net::ERR_BLOCKED_BY_CLIENT';

/**
 * Chrome, Edge: a failed request counts as blocked, except a top-level page.
 * @param {{ type: string, error: string }} details - `webRequest.onErrorOccurred`
 * @returns {boolean}
 */
export function isBlockedSubresource({ type, error }) {
  return error === MV3_BLOCK_ERROR && type !== 'main_frame';
}

export class TabBlockCounter {
  /** @type {Set<string>} requests that reached `onSendHeaders` and are not finished */
  #sentRequestIds = new Set();

  /** @type {Map<number, number>} tabId → blocked requests on the current page */
  #countsByTab = new Map();

  /** `webRequest.onSendHeaders`: the request left the browser, so it was not blocked. */
  markSent(requestId) {
    this.#sentRequestIds.add(requestId);
  }

  /** `webRequest.onCompleted`: the request finished normally. */
  forget(requestId) {
    this.#sentRequestIds.delete(requestId);
  }

  /**
   * `webRequest.onErrorOccurred`: count the request when it was aborted before sending
   * on a tab — a top-level page is redirected to the block page, not aborted.
   * @param {{ requestId: string, tabId: number, type: string, error: string }} details
   * @returns {boolean} the request was counted
   */
  recordError({ requestId, tabId, type, error }) {
    const wasSent = this.#sentRequestIds.delete(requestId);
    if (wasSent || error !== DNR_BLOCK_ERROR || tabId < 0 || type === 'main_frame') return false;
    this.#countsByTab.set(tabId, (this.#countsByTab.get(tabId) ?? 0) + 1);
    return true;
  }

  /** A new top-level page loads in the tab, or the tab closed. */
  resetTab(tabId) {
    this.#countsByTab.delete(tabId);
  }

  /** @returns {number} blocked requests on the tab's current page */
  count(tabId) {
    return this.#countsByTab.get(tabId) ?? 0;
  }
}

/**
 * Running total of blocked requests in a store. Requests are collected for `delayMs` and
 * written together; an MV3 worker can stop at any time (AD-03), so keep the delay short.
 */
export class BlockedTotal {
  #read;
  #write;
  #delayMs;

  /** Requests not written yet. */
  #pending = 0;

  /** @type {ReturnType<typeof setTimeout> | undefined} */
  #timer;

  /** Reads and writes never overlap: two at once would lose requests. */
  #enqueue = createSerialQueue();

  /**
   * @param {object} options
   * @param {() => Promise<number>} options.read - stored total; must reject when unreadable,
   *   a default would overwrite the total
   * @param {(total: number) => Promise<void>} options.write
   * @param {number} options.delayMs
   */
  constructor({ read, write, delayMs }) {
    this.#read = read;
    this.#write = write;
    this.#delayMs = delayMs;
  }

  /** Count one blocked request. */
  add() {
    this.#pending += 1;
    this.#timer ??= setTimeout(() => {
      this.#timer = undefined;
      this.#enqueue(() => this.#save());
    }, this.#delayMs);
  }

  /**
   * Total with every request counted so far.
   * @returns {Promise<number>}
   * @throws when the stored total cannot be read
   */
  async current() {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    let total;
    await this.#enqueue(async () => {
      await this.#save();
      total = (await this.#read()) + this.#pending;
    });
    return total;
  }

  /** Write the collected requests; on failure they stay for the next write. */
  async #save() {
    const count = this.#pending;
    if (count === 0) return;
    try {
      const total = (await this.#read()) + count;
      await this.#write(total);
      this.#pending -= count;
      console.debug(`[ViGuard] Total blocked: ${total} (+${count})`);
    } catch (err) {
      console.warn('[ViGuard] Total of blocked requests not saved:', err);
    }
  }
}
