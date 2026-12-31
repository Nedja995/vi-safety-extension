/**
 * @fileoverview Browser tests — block page and ad blocking (check ids: docs/QA/CHECKS.md §1)
 * Run: npm run test:e2e
 */

import { DEFAULTS, MSG, RULE_SCOPE, STORAGE_KEYS } from '../../src/shared/constants.js';
import { test, expect, screenshotThemes } from './extension-fixture.js';

const NORMAL_SITE = 'http://example.org/';
const BLOCK_PAGE = /\/blockpage\/blockpage\.html/;

test('ad request is blocked, a normal request is not', async ({ page, localServer }) => {
  await page.goto(NORMAL_SITE);
  await page.evaluate(async () => {
    const request = (url) => fetch(url, { mode: 'no-cors' }).catch(() => {});
    await request('http://securepubads.g.doubleclick.net/tag/js/gpt.js');
    await request('http://example.net/script.js');
  });
  expect(localServer.requestedHosts).toContain('example.net');
  expect(localServer.requestedHosts).not.toContain('securepubads.g.doubleclick.net');
});

for (const [id, category, title] of [
  ['QA-B1', 'malware', 'Malware Site Blocked'],
  ['QA-B2', 'phishing', 'Phishing Site Blocked'],
]) {
  test(`${id}, QA-B4, QA-B5: ${category} host → block page, F5 stays, Go Back`, async ({
    page,
    localServer,
    listedHosts,
  }, testInfo) => {
    const host = listedHosts[category];
    await page.goto(NORMAL_SITE);
    await page.goto(`http://${host}/`);
    await expect(page).toHaveURL(BLOCK_PAGE);
    await expect(page.locator('#title')).toHaveText(title);
    await expect(page.locator('#blocked-host')).toHaveText(host);
    await expect(page.getByRole('button')).toHaveText(['Go Back']);
    await screenshotThemes(page, testInfo, `${id}-block-page-${category}`);

    await page.reload();
    await expect(page.locator('#title')).toHaveText(title);

    await page.getByRole('button', { name: 'Go Back' }).click();
    await expect(page).toHaveURL(NORMAL_SITE);
    expect(localServer.requestedHosts).not.toContain(host);
  });
}

test('QA-B3: subdomain of a listed host → block page', async ({ page, listedHosts }) => {
  await page.goto(`http://sub.${listedHosts.malware}/`);
  await expect(page).toHaveURL(BLOCK_PAGE);
});

test('QA-B6: listed link in a new tab → Close Tab closes it', async ({ page, listedHosts }) => {
  await page.goto(NORMAL_SITE);
  const newTab = page.context().waitForEvent('page');
  await page.evaluate((url) => window.open(url, '_blank'), `http://${listedHosts.malware}/`);
  const blockedTab = await newTab;
  const closed = blockedTab.waitForEvent('close');
  await blockedTab.getByRole('button', { name: 'Close Tab' }).click();
  await closed;
});

test('QA-B7, QA-B8: own blocklist host → block page, leaves after removal', async ({
  page,
  openExtensionPage,
}) => {
  const options = await openExtensionPage('options/options.html');
  await options.locator('#blocklist-input').fill('example.org');
  await options.locator('#blocklist-add').click();
  await expect(options.locator('#blocklist-items .domain-name')).toHaveText(['example.org']);

  await expect(async () => {
    await page.goto(NORMAL_SITE);
    await expect(page).toHaveURL(BLOCK_PAGE, { timeout: 500 });
  }).toPass(); // the rules follow the saved setting a moment later
  await expect(page.locator('#title')).toHaveText('Site Blocked');

  await options.getByRole('button', { name: 'Remove example.org' }).click();
  await expect(page).toHaveURL(NORMAL_SITE);
});

test('QA-B9: warnings OFF → browser error page', async ({
  page,
  serviceWorker,
  localServer,
  listedHosts,
}) => {
  await serviceWorker.evaluate(
    (key) => chrome.storage.sync.set({ [key]: false }),
    STORAGE_KEYS.SHOW_WARNINGS
  );
  await expect(async () => {
    await expect(page.goto(`http://${listedHosts.malware}/`)).rejects.toThrow(
      'ERR_BLOCKED_BY_CLIENT'
    );
  }).toPass();
  expect(localServer.requestedHosts).not.toContain(listedHosts.malware);
});

test('QA-B11, B-34: IPv6 blocklist entry → block page, warnings OFF → error page, allowlist → site', async ({
  page,
  serviceWorker,
  localServer,
}) => {
  const siteUrl = 'http://[::1]/';
  const save = (settings) =>
    serviceWorker.evaluate((values) => chrome.storage.sync.set(values), settings);

  await save({ [STORAGE_KEYS.BLOCKLIST]: ['[::1]'] });
  await expect(async () => {
    await page.goto(siteUrl);
    await expect(page).toHaveURL(BLOCK_PAGE, { timeout: 500 });
  }).toPass({ timeout: 10_000 }); // the rules follow the saved setting a moment later
  await expect(page.locator('#title')).toHaveText('Site Blocked');
  await expect(page.locator('#blocked-host')).toHaveText('[::1]');

  await page.goto(NORMAL_SITE);
  await save({ [STORAGE_KEYS.SHOW_WARNINGS]: false });
  await expect(async () => {
    await expect(page.goto(siteUrl)).rejects.toThrow('ERR_BLOCKED_BY_CLIENT');
  }).toPass({ timeout: 10_000 });

  localServer.requestedHosts.length = 0;
  await save({ [STORAGE_KEYS.ALLOWLIST]: ['[::1]'] }); // still on the blocklist: the allowlist wins
  await expect(async () => {
    await page.goto(siteUrl);
    await expect(page).toHaveURL(siteUrl, { timeout: 500 });
  }).toPass({ timeout: 10_000 });
  expect(localServer.requestedHosts).toContain('[::1]');
});

// B-25: the page left on the storage change while the rules were still being removed, and the
// redirect brought it back 3–7 times. It must reach the site without another block-page load.
for (const [what, settings] of [
  [
    'Malware category',
    { [STORAGE_KEYS.CATEGORIES]: { ...DEFAULTS[STORAGE_KEYS.CATEGORIES], malware: false } },
  ],
  ['protection', { [STORAGE_KEYS.ENABLED]: false }],
]) {
  test(`QA-B10, B-25: ${what} OFF on a malware block page → the site in one step`, async ({
    page,
    serviceWorker,
    listedHosts,
  }) => {
    const siteUrl = `http://${listedHosts.malware}/`;
    await expect(async () => {
      await page.goto(siteUrl).catch(() => {}); // an earlier test's rules may still be in place
      await expect(page).toHaveURL(BLOCK_PAGE, { timeout: 500 });
    }).toPass(); // the rules follow the reset settings a moment later

    let blockPageLoads = 0;
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame() && BLOCK_PAGE.test(frame.url())) blockPageLoads += 1;
    });
    await serviceWorker.evaluate((items) => chrome.storage.sync.set(items), settings);
    await expect(page).toHaveURL(siteUrl);
    await page.waitForTimeout(1500); // a late redirect would show up here
    await expect(page).toHaveURL(siteUrl);
    expect(blockPageLoads).toBe(0);
  });
}

// B-25: a sync that was already running reports after the new setting is stored, but the rules
// still match the old one. The page must wait for the sync that applies the new setting.
test('QA-B10, B-25: a late report of an older rule sync does not release the page', async ({
  page,
  serviceWorker,
  listedHosts,
}) => {
  const siteUrl = `http://${listedHosts.malware}/`;
  await expect(async () => {
    await page.goto(siteUrl).catch(() => {}); // an earlier test's rules may still be in place
    await expect(page).toHaveURL(BLOCK_PAGE, { timeout: 500 });
  }).toPass();

  let blockPageLoads = 0;
  page.on('framenavigated', (frame) => {
    if (frame === page.mainFrame() && BLOCK_PAGE.test(frame.url())) blockPageLoads += 1;
  });
  await serviceWorker.evaluate(
    async ({ key, defaults, action, scope }) => {
      await chrome.storage.sync.set({ [key]: { ...defaults[key], malware: false } });
      await chrome.runtime.sendMessage({ action, scope, settings: defaults }).catch(() => {});
    },
    {
      key: STORAGE_KEYS.CATEGORIES,
      defaults: DEFAULTS,
      action: MSG.RULES_APPLIED,
      scope: RULE_SCOPE.CATEGORY,
    }
  );
  await expect(page).toHaveURL(siteUrl);
  await page.waitForTimeout(1500); // a late redirect would show up here
  await expect(page).toHaveURL(siteUrl);
  expect(blockPageLoads).toBe(0);
});
