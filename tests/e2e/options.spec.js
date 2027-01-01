/**
 * @fileoverview Browser tests — Options (check ids: docs/QA/CHECKS.md §1)
 * Run: npm run test:e2e
 */

import { CATEGORIES, STORAGE_KEYS } from '../../src/shared/constants.js';
import { ALL_CATEGORY_RULE_IDS } from '../../src/shared/dynamic-rules.js';
import { test, expect, screenshotThemes } from './extension-fixture.js';

test('QA-O1: Options keeps a site allowed in the popup meanwhile (B-26)', async ({
  page,
  openPopupFor,
  openExtensionPage,
}, testInfo) => {
  const options = await openExtensionPage('options/options.html');
  await expect(options.locator('#allowlist-items')).toHaveText('No entries yet.');
  await screenshotThemes(options, testInfo, 'QA-O1-settings');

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

test('QA-O3: every toggle survives a reload', async ({
  page,
  openExtensionPage,
  serviceWorker,
}) => {
  const options = await openExtensionPage('options/options.html');
  const toggles = options.locator('.toggle input');
  await expect(toggles).toHaveCount(2 + Object.keys(CATEGORIES).length);

  const readToggles = () => toggles.evaluateAll((inputs) => inputs.map(({ checked }) => checked));
  const readStored = () =>
    serviceWorker.evaluate(async ({ ENABLED, SHOW_WARNINGS, CATEGORIES: categoriesKey }) => {
      const stored = await chrome.storage.sync.get([ENABLED, SHOW_WARNINGS, categoriesKey]);
      const { malware, phishing, adult, gambling, violence } = stored[categoriesKey];
      const categories = [malware, phishing, adult, gambling, violence];
      return [stored[ENABLED], stored[SHOW_WARNINGS], ...categories];
    }, STORAGE_KEYS);

  const expected = await readToggles();
  for (let index = 0; index < expected.length; index++) {
    // The checkboxes are visually hidden; a user clicks the track.
    await options.locator('.toggle .toggle-track').nth(index).click();
    expected[index] = !expected[index];
    await expect.poll(readStored).toEqual(expected);
  }
  await options.reload();
  await expect.poll(readToggles).toEqual(expected);
});

test('QA-R3: Phishing OFF removes its rules, ON brings them back', async ({
  page,
  openExtensionPage,
  serviceWorker,
}) => {
  const options = await openExtensionPage('options/options.html');
  const phishingToggle = options.locator('.category-row', { hasText: 'Phishing' });
  const readRuleIds = () =>
    serviceWorker.evaluate(async () =>
      (await chrome.declarativeNetRequest.getDynamicRules()).map(({ id }) => id).sort()
    );

  await phishingToggle.locator('.toggle-track').click();
  await expect.poll(readRuleIds).toEqual([10, 11]);
  await phishingToggle.locator('.toggle-track').click();
  await expect.poll(readRuleIds).toEqual([...ALL_CATEGORY_RULE_IDS].sort());
});

test('B-02: a site the list already covers is named, not "Saved"', async ({
  page,
  openExtensionPage,
}) => {
  const options = await openExtensionPage('options/options.html');
  const add = async (host) => {
    await options.locator('#blocklist-input').fill(host);
    await options.locator('#blocklist-add').click();
  };
  const status = options.locator('#save-status');
  await add('example.com');
  await expect(status).toHaveText('Saved ✓');
  await add('sub.example.com');
  await expect(status).toHaveText('Already covered by example.com');
  await add('example.com');
  await expect(status).toHaveText('Already on the list');
  await expect(options.locator('#blocklist-items .domain-name')).toHaveText(['example.com']);
});

test('B-33: blocking a subdomain of an allowlisted site says that the allowlist wins', async ({
  page,
  openExtensionPage,
}) => {
  const options = await openExtensionPage('options/options.html');
  await options.locator('#allowlist-input').fill('example.org');
  await options.locator('#allowlist-add').click();
  await expect(options.locator('#allowlist-items .domain-name')).toHaveText(['example.org']);
  await options.locator('#blocklist-input').fill('sub.example.org');
  await options.locator('#blocklist-add').click();
  await expect(options.locator('#save-status')).toHaveText(
    'Still opens — example.org is on the allowlist'
  );
  await page.goto('http://sub.example.org/');
  await expect(page.locator('h1')).toHaveText('Local test page');
});
