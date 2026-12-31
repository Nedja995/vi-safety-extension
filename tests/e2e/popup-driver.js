/**
 * @fileoverview Drives the real extension popup over the DevTools protocol (AD-16).
 * Playwright does not list the popup as a page, and `popup.html` opened in a tab is no
 * substitute: the background then answers for that tab (`sender.tab`, B-05).
 */

import { writeFile } from 'node:fs/promises';
import { expect } from '@playwright/test';

/** Colour themes of every screenshot (`prefers-color-scheme`). */
export const THEMES = ['dark', 'light'];

/**
 * Open the popup for the active tab.
 * @param {import('@playwright/test').Page} sitePage - becomes the popup's current site
 * @param {import('@playwright/test').Worker} serviceWorker
 */
export async function openPopup(sitePage, serviceWorker) {
  await sitePage.bringToFront();
  const cdp = await sitePage.context().newCDPSession(sitePage);
  await serviceWorker.evaluate(() => chrome.action.openPopup());

  const popupUrl = new URL('/popup/popup.html', serviceWorker.url()).href;
  let target;
  await expect
    .poll(
      async () => {
        const { targetInfos } = await cdp.send('Target.getTargets');
        target = targetInfos.find(({ url }) => url === popupUrl);
        return Boolean(target);
      },
      { message: 'popup did not open' }
    )
    .toBe(true);
  const { sessionId } = await cdp.send('Target.attachToTarget', {
    targetId: target.targetId,
    flatten: false,
  });

  let lastId = 0;
  const pending = new Map();
  cdp.on('Target.receivedMessageFromTarget', ({ sessionId: from, message }) => {
    if (from !== sessionId) return;
    const { id, result, error } = JSON.parse(message);
    const request = pending.get(id);
    if (!request) return; // an event, not an answer
    pending.delete(id);
    if (error) request.reject(new Error(error.message));
    else request.resolve(result);
  });

  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++lastId;
      pending.set(id, { resolve, reject });
      const message = JSON.stringify({ id, method, params });
      cdp.send('Target.sendMessageToTarget', { sessionId, message }).catch(reject);
    });

  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
    return result.value;
  };
  const element = (selector) => `document.querySelector(${JSON.stringify(selector)})`;

  return {
    /** Wait until the element shows `text`. */
    async expectText(selector, text) {
      await expect
        .poll(() => evaluate(`${element(selector)}.textContent`), { message: `popup ${selector}` })
        .toBe(text);
    },
    isDisabled: (selector) => evaluate(`${element(selector)}.disabled`),
    /** Mouse click in the middle of the element. */
    async click(selector) {
      const { x, y } = await evaluate(
        `(({ x, y, width, height }) => ({ x: x + width / 2, y: y + height / 2 }))(` +
          `${element(selector)}.getBoundingClientRect())`
      );
      const mouse = { x, y, button: 'left', clickCount: 1 };
      await send('Input.dispatchMouseEvent', { ...mouse, type: 'mousePressed' });
      await send('Input.dispatchMouseEvent', { ...mouse, type: 'mouseReleased' });
    },
    /**
     * Save one PNG per theme, each once the toggle animations have finished.
     * @param {(theme: string) => string} pathFor
     */
    async screenshotThemes(pathFor) {
      for (const theme of THEMES) {
        await send('Emulation.setEmulatedMedia', {
          features: [{ name: 'prefers-color-scheme', value: theme }],
        });
        await evaluate(
          'Promise.all(document.getAnimations().map(({ finished }) => finished)).then(() => {})'
        );
        const { data } = await send('Page.captureScreenshot');
        await writeFile(pathFor(theme), Buffer.from(data, 'base64'));
      }
      await send('Emulation.setEmulatedMedia', { features: [] });
    },
  };
}
