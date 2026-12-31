/**
 * playwright.config.js — browser tests (AD-16), run with `npm run test:e2e`.
 * Jest runs `*.test.js`; browser tests are `*.spec.js`.
 */
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.js',
  outputDir: './test-results', // screenshots — git-ignored, cleared on every run
  workers: 1, // one browser, one download of the remote lists
  timeout: 30_000,
  maxFailures: 3, // a failed list download would otherwise time out once per test
  reporter: 'list',
  globalTeardown: './tests/e2e/list-screenshots.js',
});
