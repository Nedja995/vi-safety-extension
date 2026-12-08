/**
 * @fileoverview Retry an async call a fixed number of times (B-24). Pure — no browser
 * API or DOM calls; `setTimeout` exists in every execution context (AD-02).
 */

/**
 * Call `fn` until it resolves, at most `attempts` times, waiting `delayMs` between tries.
 * @template T
 * @param {() => Promise<T>} fn
 * @param {{ attempts: number, delayMs: number }} options
 * @returns {Promise<T>} the first resolved value
 * @throws the last error when every attempt fails
 */
export async function retryAsync(fn, { attempts, delayMs }) {
  if (!Number.isInteger(attempts) || attempts < 1) {
    throw new RangeError(`attempts must be a positive integer, got ${attempts}`);
  }
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < attempts) await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}
