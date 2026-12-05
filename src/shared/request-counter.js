/**
 * @fileoverview Approximate per-tab count of requests blocked by `declarativeNetRequest`
 * on Firefox, which has no `getMatchedRules` (AD-05). Pure bookkeeping — no browser
 * API calls; the Firefox background feeds it non-blocking `webRequest` events.
 *
 * Firefox cancels a DNR-blocked request with `NS_ERROR_ABORT` before it is sent.
 * Requests aborted after sending (navigation away, stop) are not counted; requests
 * cancelled the same way by another blocker are, so the number is an estimate.
 */

/** `webRequest.onErrorOccurred` error of a request cancelled by DNR in Firefox. */
export const DNR_BLOCK_ERROR = 'NS_ERROR_ABORT';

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
