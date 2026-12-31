/**
 * @fileoverview Browser tests — Options (check ids: docs/QA/CHECKS.md §1)
 * Run: npm run test:e2e
 */

import { test, expect, picturePath } from './extension-fixture.js';

test('QA-O1: Options keeps a site allowed in the popup meanwhile (B-26)', async ({
  page,
  openPopupFor,
  openExtensionPage,
}, testInfo) => {
  const options = await openExtensionPage('options/options.html');
  await expect(options.locator('#allowlist-items')).toHaveText('No entries yet.');
  await options.screenshot({
    path: picturePath(testInfo, 'QA-O1-settings.png'),
    fullPage: true,
    animations: 'disabled',
  });

  await page.goto('http://example.net/');
  const popup = await openPopupFor(page);
  await popup.expectText('#site-label', 'Protected'); // state loaded, the toggle works
  await popup.click('.site-row .toggle-track');
  await popup.expectText('#site-label', 'Unprotected');

  await options.locator('#blocklist-input').fill('example.org');
  await options.locator('#blocklist-add').click();
  await expect(options.locator('#blocklist-items .domain-name')).toHaveText(['example.org']);
  await expect(options.locator('#allowlist-items .domain-name')).toHaveText(['example.net']);
});

test('QA-O2: added and removed hosts survive a reload', async ({ page, openExtensionPage }) => {
  const options = await openExtensionPage('options/options.html');
  for (const type of ['allowlist', 'blocklist']) {
    const hosts = options.locator(`#${type}-items .domain-name`);
    for (const host of [`keep.${type}.example`, `remove.${type}.example`]) {
      await options.locator(`#${type}-input`).fill(host);
      await options.locator(`#${type}-add`).click();
      await expect(hosts.filter({ hasText: host })).toBeVisible();
    }
    await options.getByRole('button', { name: `Remove remove.${type}.example` }).click();
    await expect(hosts).toHaveText([`keep.${type}.example`]);
  }
  await options.reload();
  await expect(options.locator('.domain-name')).toHaveText([
    'keep.allowlist.example',
    'keep.blocklist.example',
  ]);
});
