/**
 * @fileoverview Playwright fixtures: one Chromium with `dist/chrome` loaded for the whole run,
 * default settings before each test. Every host resolves to a local server, so a listed host
 * never reaches the real site; only the signed-list host stays real (AD-14, AD-16).
 */

import { mkdirSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test as base, chromium, expect } from '@playwright/test';
import {
  DEFAULTS,
  LOCAL_KEYS,
  REMOTE_LISTS_URL,
  STATIC_RULESET_IDS,
} from '../../src/shared/constants.js';
import { ALL_CATEGORY_RULE_IDS } from '../../src/shared/dynamic-rules.js';
import { THEMES, openPopup } from './popup-driver.js';

const EXTENSION_DIR = fileURLToPath(new URL('../../dist/chrome', import.meta.url));
const LISTS_TIMEOUT = 45_000;

/**
 * Path of a screenshot directly in `test-results/`, not in a folder per test.
 * @param {import('@playwright/test').TestInfo} testInfo
 * @param {string} name - file name, starting with the check id (`QA-B1-…`)
 * @returns {string}
 */
export function picturePath({ project }, name) {
  mkdirSync(project.outputDir, { recursive: true });
  return path.join(project.outputDir, name);
}

/**
 * Save one full-page screenshot per theme: `<name>-dark.png`, `<name>-light.png`.
 * @param {import('@playwright/test').Page} page
 * @param {import('@playwright/test').TestInfo} testInfo
 * @param {string} name - starting with the check id (`QA-B1-…`)
 */
export async function screenshotThemes(page, testInfo, name) {
  for (const theme of THEMES) {
    await page.emulateMedia({ colorScheme: theme });
    await page.screenshot({
      path: picturePath(testInfo, `${name}-${theme}.png`),
      fullPage: true,
      animations: 'disabled',
    });
  }
  await page.emulateMedia({ colorScheme: null });
}

/** Ids of the active dynamic rules and static rulesets. */
const readActiveRules = (serviceWorker) =>
  serviceWorker.evaluate(async () => ({
    dynamic: (await chrome.declarativeNetRequest.getDynamicRules()).map(({ id }) => id).sort(),
    rulesets: (await chrome.declarativeNetRequest.getEnabledRulesets()).sort(),
  }));

const DEFAULT_RULES = {
  dynamic: [...ALL_CATEGORY_RULE_IDS].sort(),
  rulesets: [...STATIC_RULESET_IDS].sort(),
};

export const test = base.extend({
  /** Local web server; `requestedHosts` lists every host whose request got past the extension. */
  localServer: [
    async ({}, use) => {
      const requestedHosts = [];
      const server = http.createServer((request, response) => {
        requestedHosts.push(request.headers.host);
        response.setHeader('Content-Type', 'text/html');
        response.end('<!doctype html><title>Local test page</title><h1>Local test page</h1>');
      });
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      await use({ port: server.address().port, requestedHosts });
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
    { scope: 'worker' },
  ],

  extensionContext: [
    async ({ localServer, headless }, use) => {
      const listHost = new URL(REMOTE_LISTS_URL).hostname;
      const context = await chromium.launchPersistentContext('', {
        channel: 'chromium', // branded Chrome and Edge cannot side-load an extension
        headless,
        args: [
          `--disable-extensions-except=${EXTENSION_DIR}`,
          `--load-extension=${EXTENSION_DIR}`,
          `--host-resolver-rules=MAP * 127.0.0.1:${localServer.port}, EXCLUDE ${listHost}`,
          '--no-proxy-server', // a proxy would resolve hosts itself and reach the real site
        ],
      });
      await use(context);
      await context.close();
    },
    { scope: 'worker' },
  ],

  /** The background worker, once the remote lists are downloaded and their rules are active. */
  serviceWorker: [
    async ({ extensionContext }, use) => {
      const serviceWorker =
        extensionContext.serviceWorkers()[0] ??
        (await extensionContext.waitForEvent('serviceworker'));
      await expect
        .poll(async () => (await readActiveRules(serviceWorker)).dynamic, {
          message: 'remote lists not loaded — download failed?',
          timeout: LISTS_TIMEOUT,
        })
        .toEqual(DEFAULT_RULES.dynamic);
      await use(serviceWorker);
    },
    { scope: 'worker', timeout: LISTS_TIMEOUT + 30_000 },
  ],

  /** One current host per category — list entries come and go, so none is hardcoded. */
  listedHosts: [
    async ({ serviceWorker }, use) => {
      await use(
        await serviceWorker.evaluate(async (key) => {
          const { categories } = (await chrome.storage.local.get(key))[key];
          return { malware: categories.malware[0], phishing: categories.phishing[0] };
        }, LOCAL_KEYS.REMOTE_LISTS)
      );
    },
    { scope: 'worker' },
  ],

  /** Default settings and rules before every test. */
  cleanState: [
    async ({ serviceWorker, localServer }, use) => {
      await serviceWorker.evaluate((defaults) => chrome.storage.sync.set(defaults), DEFAULTS);
      await expect.poll(() => readActiveRules(serviceWorker)).toEqual(DEFAULT_RULES);
      localServer.requestedHosts.length = 0;
      await use();
    },
    { auto: true },
  ],

  page: async ({ extensionContext, cleanState }, use) => {
    const page = await extensionContext.newPage();
    await use(page);
    // Keep the browser's first tab: closing the last one would end the browser.
    await Promise.all(
      extensionContext
        .pages()
        .slice(1)
        .map((openPage) => openPage.close())
    );
  },

  /** Open an extension page, e.g. `openExtensionPage('options/options.html')`. */
  openExtensionPage: async ({ extensionContext, serviceWorker }, use) => {
    await use(async (path) => {
      const extensionPage = await extensionContext.newPage();
      await extensionPage.goto(new URL(`/${path}`, serviceWorker.url()).href);
      return extensionPage;
    });
  },

  /** Open the real popup for a site tab — see `popup-driver.js`. */
  openPopupFor: async ({ serviceWorker }, use) => {
    await use((sitePage) => openPopup(sitePage, serviceWorker));
  },
});

export { expect };
