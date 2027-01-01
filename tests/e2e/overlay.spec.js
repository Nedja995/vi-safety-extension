/**
 * @fileoverview Browser tests — block overlay: the fallback for a blocklisted site that loaded
 * because its browser rules are missing (product specification §6).
 * Run: npm run test:e2e
 */

import { STORAGE_KEYS } from '../../src/shared/constants.js';
import { USER_RULE_IDS } from '../../src/shared/dynamic-rules.js';
import { test as base, expect } from './extension-fixture.js';

const BLOCKED_SITE = 'http://example.org/';
const OVERLAY = '#vi-safety-overlay';

const test = base.extend({
  /** `example.org` on the blocklist, but its browser rules removed: the overlay has to step in. */
  missingRules: async ({ cleanState, serviceWorker }, use) => {
    await serviceWorker.evaluate((settings) => chrome.storage.sync.set(settings), {
      [STORAGE_KEYS.BLOCKLIST]: ['example.org'],
    });
    const readUserRuleIds = () =>
      serviceWorker.evaluate(async (ids) => {
        const rules = await chrome.declarativeNetRequest.getDynamicRules();
        return rules.map(({ id }) => id).filter((id) => ids.includes(id));
      }, Object.values(USER_RULE_IDS));
    await expect.poll(async () => (await readUserRuleIds()).length).toBe(2);
    await serviceWorker.evaluate(
      (removeRuleIds) => chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds }),
      Object.values(USER_RULE_IDS)
    );
    await use();
  },
});

test('B-30: no previous page → Close Tab closes it', async ({ page, missingRules }) => {
  await page.goto('http://example.net/');
  const [newTab] = await Promise.all([
    page.context().waitForEvent('page'),
    page.evaluate((url) => window.open(url, '_blank', 'noopener'), BLOCKED_SITE),
  ]);
  const button = newTab.locator(`${OVERLAY} .vi-btn-primary`);
  await expect(button).toHaveText('Close Tab');
  await Promise.all([newTab.waitForEvent('close'), button.click()]);
});

test('B-30: with a previous page → Go Back returns to it', async ({ page, missingRules }) => {
  await page.goto('http://example.net/');
  await page.goto(BLOCKED_SITE);
  await page.locator(OVERLAY).getByRole('button', { name: 'Go Back' }).click();
  await expect(page).toHaveURL('http://example.net/');
});

test('B-31: popup site toggle OFF removes the overlay without F5', async ({
  page,
  missingRules,
  openPopupFor,
}) => {
  await page.goto(BLOCKED_SITE);
  await expect(page.locator(OVERLAY)).toBeVisible();
  const popup = await openPopupFor(page);
  await popup.expectText('#site-label', 'Blocked');
  await popup.click('.site-row .toggle-track');
  await expect(page.locator(OVERLAY)).toHaveCount(0);
  await expect(page.locator('h1')).toHaveText('Local test page');
  await expect(page).toHaveURL(BLOCKED_SITE);
});

test('Allow This Site opens the site', async ({ page, missingRules }) => {
  await page.goto(BLOCKED_SITE);
  await page.locator(OVERLAY).getByRole('button', { name: 'Allow This Site' }).click();
  await expect(page.locator(OVERLAY)).toHaveCount(0);
  await expect(page).toHaveURL(BLOCKED_SITE);
});
