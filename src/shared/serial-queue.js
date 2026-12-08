/**
 * @fileoverview Serial task queue — every DNR rule sync runs through one, because
 * Safari fails overlapping `updateDynamicRules` / `updateEnabledRulesets` calls
 * (B-19, B-23). Pure — no browser API or DOM calls (AD-02).
 */

/**
 * Create a queue that runs each task only after every earlier task has settled.
 * An earlier rejection does not block later tasks; each caller gets its own task's result.
 * @returns {(task: () => Promise<void>) => Promise<void>} enqueue — the promise of that task
 */
export function createSerialQueue() {
  let tail = Promise.resolve();
  return (task) => {
    tail = tail.catch(() => {}).then(task);
    return tail;
  };
}
