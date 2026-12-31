/**
 * @fileoverview Serial task queue — every DNR rule sync runs through one, because
 * Safari fails overlapping `updateDynamicRules` / `updateEnabledRulesets` calls
 * (B-19, B-23). Pure — no browser API or DOM calls (AD-02).
 */

/**
 * Create a queue that runs each task only after every earlier task has settled.
 * An earlier rejection does not block later tasks; each caller gets its own task's result.
 * @param {{ onIdle?: () => void }} [options] - `onIdle` runs each time the last pending task
 *   has settled, resolved or rejected (B-25: the rules now match the settings)
 * @returns {(task: () => Promise<void>) => Promise<void>} enqueue — the promise of that task
 */
export function createSerialQueue({ onIdle } = {}) {
  let tail = Promise.resolve();
  let pending = 0;
  return (task) => {
    pending += 1;
    tail = tail.catch(() => {}).then(task);
    tail
      .catch(() => {})
      .finally(() => {
        pending -= 1;
        if (pending === 0) onIdle?.();
      });
    return tail;
  };
}
