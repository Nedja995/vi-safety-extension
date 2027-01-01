/* global Services */
/**
 * @fileoverview Firefox smoke tests: the real `dist/firefox` as a temporary add-on, driven by
 * selenium-webdriver (AD-16 — Playwright cannot load an extension in Firefox). The popup is
 * opened with a WebDriver click on the real toolbar button. Test hosts resolve to a local
 * server, so no real ad or blocked site is contacted.
 * Run: npm run test:e2e:firefox
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import { Builder, By, until } from 'selenium-webdriver';
import { Context, Options, ServiceBuilder } from 'selenium-webdriver/firefox.js';

const EXTENSION_DIR = fileURLToPath(new URL('../../../dist/firefox', import.meta.url));
const ADDON_ID = 'viguardext@vitec.com';
const TOOLBAR_WIDGET = 'viguardext_vitec_com-browser-action';
const POPUP_BROWSER = '.webextension-popup-browser';
const ALLOWED_HOST = 'example.com';
const BLOCKED_HOST = 'example.org';
const AD_HOSTS = ['adnxs.com', 'taboola.com'];
const TIMEOUT = 15_000;

process.env.SE_AVOID_STATS = 'true'; // Selenium Manager: no usage statistics

let server;
let driver;
/** Hosts of the ad scripts that got past the extension. */
const loadedAdHosts = new Set();

const siteUrl = (host, path = '/') => `http://${host}:${server.address().port}${path}`;

/** Run `action` with access to the Firefox window itself, then return to the web page. */
async function inBrowserWindow(action) {
  await driver.setContext(Context.CHROME);
  try {
    return await action();
  } finally {
    await driver.setContext(Context.CONTENT);
  }
}

/** Text of popup elements by id; `null` while the popup is still loading. */
const readPopup = () =>
  driver.executeAsyncScript((selector, done) => {
    const { messageManager } = document.querySelector(selector);
    const frameScript = `
        const text = (id) => content.document.getElementById(id)?.textContent ?? null;
        sendAsyncMessage('smoke:popup', {
          host: text('site-host'), page: text('stat-blocked'), total: text('stat-total'),
        });`;
    const onAnswer = ({ data }) => {
      messageManager.removeMessageListener('smoke:popup', onAnswer);
      done(data);
    };
    messageManager.addMessageListener('smoke:popup', onAnswer);
    messageManager.loadFrameScript(`data:,${encodeURIComponent(frameScript)}`, false);
  }, POPUP_BROWSER);

/**
 * Click the toolbar button, wait until the popup shows `expected`, close it again.
 * @param {(popup: { host: string, page: string, total: string }, badge: string) => boolean} expected
 * @returns {Promise<{ page: number, total: number, badge: number }>}
 */
const checkPopup = (expected) =>
  inBrowserWindow(async () => {
    const button = await driver.findElement(
      By.css(`#${TOOLBAR_WIDGET} [badge], #${TOOLBAR_WIDGET} .toolbarbutton-1`)
    );
    await button.click();
    await driver.wait(until.elementLocated(By.css(POPUP_BROWSER)), TIMEOUT);
    let popup;
    let badge;
    try {
      await driver.wait(async () => {
        popup = await readPopup();
        badge = (await button.getAttribute('badge')) ?? '';
        return expected(popup, badge);
      }, TIMEOUT);
    } catch {
      assert.fail(`popup ${JSON.stringify(popup)}, badge "${badge}"`);
    }
    await driver.executeScript((selector) => {
      document.querySelector(selector).closest('panel').hidePopup();
    }, POPUP_BROWSER);
    await driver.wait(
      async () => (await driver.findElements(By.css(POPUP_BROWSER))).length === 0,
      TIMEOUT
    );
    const toNumber = (text) => Number(text.replaceAll(/\D/g, ''));
    return { page: toNumber(popup.page), total: toNumber(popup.total), badge: toNumber(badge) };
  });

/** Add a host in Options, the way a user does. */
async function addToList(type, host) {
  await driver.findElement(By.id(`${type}-input`)).sendKeys(host);
  await driver.findElement(By.id(`${type}-add`)).click();
  const items = await driver.findElement(By.id(`${type}-items`));
  await driver.wait(until.elementTextContains(items, host), TIMEOUT);
}

before(async () => {
  server = http.createServer(({ url, headers }, response) => {
    if (url === '/ad.js') loadedAdHosts.add(headers.host.split(':')[0]);
    const ads = url.startsWith('/ads')
      ? AD_HOSTS.map((host) => `<script src="${siteUrl(host, '/ad.js')}"></script>`).join('')
      : '';
    response.setHeader('Content-Type', 'text/html');
    response.end(`<!doctype html><title>Local test page</title><h1>Local test page</h1>${ads}`);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  const options = new Options()
    .addArguments('-headless')
    .setPreference('network.proxy.type', 0) // a proxy would resolve the test hosts itself
    .setPreference('network.dns.localDomains', [ALLOWED_HOST, BLOCKED_HOST, ...AD_HOSTS].join(','))
    .setPreference('dom.security.https_first', false); // the local server speaks HTTP only
  driver = await new Builder()
    .forBrowser('firefox')
    .setFirefoxOptions(options)
    .setFirefoxService(new ServiceBuilder().addArguments('--allow-system-access'))
    .build();
  await driver.installAddon(EXTENSION_DIR, true);
  await inBrowserWindow(() =>
    driver.executeScript(
      (id) => window.CustomizableUI.addWidgetToArea(id, 'nav-bar'),
      TOOLBAR_WIDGET
    )
  );
});

after(async () => {
  await driver?.quit();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

test('B-37: toolbar click → popup count = badge, total blocked grows', async () => {
  const showsBlockedAds = ({ host, page }, badge) =>
    host === ALLOWED_HOST && Number(badge) >= AD_HOSTS.length && page === badge;

  await driver.get(siteUrl(ALLOWED_HOST, '/ads'));
  const first = await checkPopup(showsBlockedAds);
  await driver.get(siteUrl(ALLOWED_HOST, '/ads?again'));
  const second = await checkPopup(
    (popup, badge) =>
      showsBlockedAds(popup, badge) && Number(popup.total.replaceAll(/\D/g, '')) > first.total
  );
  assert.ok(second.total >= second.page);
});

test('QA-B12, B-36: blocked site opened from an allowlisted page → block page', async () => {
  const uuid = await inBrowserWindow(() =>
    driver.executeScript(
      (id) => JSON.parse(Services.prefs.getStringPref('extensions.webextensions.uuids'))[id],
      ADDON_ID
    )
  );
  await driver.get(`moz-extension://${uuid}/options/options.html`);
  await addToList('blocklist', BLOCKED_HOST);
  await addToList('allowlist', ALLOWED_HOST);

  // Without an active allowlist rule the check would prove nothing: wait until ads load there.
  await driver.wait(async () => {
    await driver.get(siteUrl(ALLOWED_HOST, '/ads'));
    return loadedAdHosts.size === AD_HOSTS.length;
  }, TIMEOUT);
  await driver.get(siteUrl(BLOCKED_HOST));
  await driver.wait(until.urlContains(`moz-extension://${uuid}/blockpage/`), TIMEOUT);
  assert.equal(await driver.findElement(By.id('title')).getText(), 'Site Blocked');
});
