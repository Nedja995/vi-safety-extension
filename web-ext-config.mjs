/**
 * web-ext-config.mjs
 *
 * Configuration for the `web-ext` CLI tool used for Firefox development.
 * Docs: https://extensionworkshop.com/documentation/develop/web-ext-configuration-file/
 *
 * Usage:
 *   npx web-ext run                        # uses this config automatically
 *   npx web-ext run --firefox=firefoxdeveloperedition   # optional: Developer Edition
 *   npx web-ext build                      # produces .xpi in web-ext-artifacts/
 *   npx web-ext lint                       # AMO linter
 */

export default {
  // ── Source ────────────────────────────────────────────────────────────────
  sourceDir: './dist/firefox',
  artifactsDir: './web-ext-artifacts',

  // ── Run ───────────────────────────────────────────────────────────────────
  run: {
    startUrl: ['about:debugging#/runtime/this-firefox', 'https://example.com'],
    keepProfileChanges: false,
    watchFile: [],
  },

  // ── Build ─────────────────────────────────────────────────────────────────
  build: {
    overwriteDest: true,
  },

  // ── Lint ──────────────────────────────────────────────────────────────────
  lint: {
    boring: false,
    warningsAsErrors: false,
  },

  // ── Ignore patterns (applied during build) ────────────────────────────────
  ignoreFiles: [
    '**/*.map',
    '**/*.test.js',
    '**/node_modules',
  ],
};
