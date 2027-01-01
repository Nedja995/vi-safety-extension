/**
 * @fileoverview Browser tests — popup (check ids: docs/QA/CHECKS.md §1)
 * `action.openPopup()` does not grant `activeTab`: the blocked counter stays a manual check.
 * Run: npm run test:e2e
 */

import { LOCAL_KEYS, STORAGE_KEYS } from '../../src/shared/constants.js';
import { test, expect, picturePath } from './extension-fixture.js';

// The checkboxes are visually hidden; a user clicks the track.
const MASTER_TOGGLE = '.header .toggle-track';
const SITE_TOGGLE = '.site-row .toggle-track';

test('QA-P1: normal site → Active, Protected', async ({ page, openPopupFor }, testInfo) => {
  await page.goto('http://example.org/');
  const popup = await openPopupFor(page);
  await popup.expectText('#site-host', 'example.org');
  await popup.expectText('#master-label', 'Active');
  await popup.expectText('#site-label', 'Protected');
  await popup.screenshotThemes((theme) =>
    picturePath(testInfo, `QA-P1-popup-normal-site-${theme}.png`)
  );
});

test('QA-P7: total blocked grows and survives a reload', async ({
  page,
  openPopupFor,
  serviceWorker,
  listedHosts,
}, testInfo) => {
  const storedTotal = () =>
    serviceWorker.evaluate(
      async (key) => (await chrome.storage.local.get(key))[key] ?? 0,
      LOCAL_KEYS.BLOCKED_TOTAL
    );
  const loadBlockedImages = (count) =>
    page.evaluate(
      ([host, images]) =>
        Promise.all(
          Array.from(
            { length: images },
            (_, index) =>
              new Promise((resolve) => {
                const image = document.createElement('img');
                image.onerror = resolve;
                image.src = `http://${host}/${index}.png`;
              })
          )
        ).then(() => {}),
      [listedHosts.malware, count]
    );

  await page.goto('http://example.org/');
  const before = await storedTotal();
  await loadBlockedImages(3);
  await expect.poll(storedTotal).toBe(before + 3); // written without opening the popup

  await page.reload();
  await loadBlockedImages(2);
  const popup = await openPopupFor(page);
  await popup.expectText('#stat-total', String(before + 5));
  await popup.screenshotThemes((theme) =>
    picturePath(testInfo, `QA-P7-popup-total-blocked-${theme}.png`)
  );
});

test('QA-P2: phishing block page → Blocked · Phishing', async ({
  page,
  openPopupFor,
  listedHosts,
}) => {
  await page.goto(`http://${listedHosts.phishing}/`);
  const popup = await openPopupFor(page);
  await popup.expectText('#site-label', 'Blocked · Phishing');
});

test('QA-P2, QA-P3, QA-P4: site toggle on a malware block page', async ({
  page,
  openPopupFor,
  listedHosts,
}, testInfo) => {
  const siteUrl = `http://${listedHosts.malware}/`;
  await page.goto(siteUrl);
  const popup = await openPopupFor(page);
  await popup.expectText('#site-label', 'Blocked · Malware');
  await popup.screenshotThemes((theme) =>
    picturePath(testInfo, `QA-P2-popup-malware-${theme}.png`)
  );

  await popup.click(SITE_TOGGLE);
  await expect(page).toHaveURL(siteUrl); // leaves the block page without F5
  await popup.expectText('#site-label', 'Unprotected');
  await popup.expectText('#stat-allowed', '1');
  await popup.screenshotThemes((theme) =>
    picturePath(testInfo, `QA-P3-popup-unprotected-${theme}.png`)
  );

  await popup.click(SITE_TOGGLE);
  await popup.expectText('#site-label', 'Protected');
  await page.goto(siteUrl);
  await expect(page.locator('#title')).toHaveText('Malware Site Blocked');
});

test('QA-P5: master toggle OFF → nothing blocked, ON → blocks again', async ({
  page,
  openPopupFor,
  listedHosts,
}, testInfo) => {
  const siteUrl = `http://${listedHosts.malware}/`;
  await page.goto('http://example.org/');
  const popup = await openPopupFor(page);
  await popup.expectText('#master-label', 'Active'); // locked until the state is shown (B-38)

  await popup.click(MASTER_TOGGLE);
  await popup.expectText('#master-label', 'Inactive');
  await popup.expectText('#site-label', 'Unprotected');
  expect(await popup.isDisabled('#toggle-site')).toBe(true);
  await popup.screenshotThemes((theme) =>
    picturePath(testInfo, `QA-P5-popup-inactive-${theme}.png`)
  );
  await expect(async () => {
    await page.goto(siteUrl);
    await expect(page).toHaveURL(siteUrl, { timeout: 500 });
  }).toPass(); // the rules follow the saved setting a moment later

  await popup.click(MASTER_TOGGLE);
  await popup.expectText('#master-label', 'Active');
  await expect(async () => {
    await page.goto(siteUrl);
    await expect(page.locator('#title')).toHaveText('Malware Site Blocked', { timeout: 500 });
  }).toPass();
});

// Firefox has no `getMatchedRules`: the popup shows the background's estimate. Chromium runs the
// same popup code with a stubbed `browser` API.
test('B-37: Firefox popup shows the page count and the total', async ({ page, serviceWorker }) => {
  await page.addInitScript(() => {
    const answers = {
      GET_STATE: { enabled: true, host: 'example.org', pageBlockCount: 7 },
      GET_STATS: { allowlist: [], blocklist: [] },
      GET_BLOCKED_TOTAL: { blockedTotal: 1234 },
    };
    globalThis.browser = {
      runtime: {
        getManifest: () => ({ version: '0.0.0' }),
        sendMessage: ({ action }, respond) => respond(answers[action]),
      },
      declarativeNetRequest: {},
    };
  });
  await page.goto(new URL('/popup/popup.html', serviceWorker.url()).href);
  await expect(page.locator('#stat-total')).toHaveText('1,234');
  await expect(page.locator('#stat-blocked')).toHaveText('7');
  await expect(page.locator('#stat-blocked-label')).toHaveText('Blocked on this page (approx.)');
});

test('QA-P6, B-35: browser page → no host, site toggle locked', async ({ page, openPopupFor }) => {
  await page.goto('chrome://version/');
  const popup = await openPopupFor(page);
  await popup.expectText('#master-label', 'Active');
  await popup.expectText('#site-host', '—');
  await popup.expectText('#site-label', '');
  expect(await popup.isDisabled('#toggle-site')).toBe(true);
});

test('B-38: both toggles are locked until the state is shown', async ({ page, serviceWorker }) => {
  await page.addInitScript(() => {
    const answers = {
      GET_STATE: { enabled: true, host: 'example.org' },
      GET_STATS: { allowlist: [], blocklist: [] },
      GET_BLOCKED_TOTAL: {},
    };
    globalThis.browser = {
      runtime: {
        getManifest: () => ({ version: '0.0.0' }),
        sendMessage: async ({ action }, respond) => {
          if (action === 'GET_STATE') await new Promise((done) => (globalThis.answerState = done));
          respond(answers[action]);
        },
      },
      declarativeNetRequest: {},
    };
  });
  await page.goto(new URL('/popup/popup.html', serviceWorker.url()).href);
  await expect(page.locator('#toggle-enabled')).toBeDisabled();
  await expect(page.locator('#toggle-site')).toBeDisabled();
  await page.evaluate(() => globalThis.answerState());
  await expect(page.locator('#toggle-enabled')).toBeEnabled();
  await expect(page.locator('#toggle-enabled')).toBeChecked();
  await expect(page.locator('#toggle-site')).toBeEnabled();
});

test('B-32: toggle ON on a subdomain protects the whole allowlisted site again', async ({
  page,
  openPopupFor,
  serviceWorker,
}) => {
  await serviceWorker.evaluate((settings) => chrome.storage.sync.set(settings), {
    [STORAGE_KEYS.ALLOWLIST]: ['example.org'],
  });
  await page.goto('http://sub.example.org/');
  const popup = await openPopupFor(page);
  await popup.expectText('#site-label', 'Unprotected');
  await popup.click(SITE_TOGGLE);
  await popup.expectText('#site-label', 'Protected');
  await popup.expectText('#stat-allowed', '0');
});
