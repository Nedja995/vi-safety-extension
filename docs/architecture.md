# Architecture Decision Records (ADR) — Vi-Safety Extension

This document defines permanent architectural boundaries and constraints for **vi-safety-extension**. All contributors and AI assistants must follow these rules.

---

## AD-01: Single-Repo Dual-Build Architecture

* **Decision:** Keep a flat `src/` + `scripts/` layout supporting two build modes:
  1. **Plain copy (`npm run build:<target>`):** Copies `src/` to `dist/<target>/`, swaps the target manifest, and injects `webextension-polyfill` for Firefox.
  2. **Webpack bundle (`npm run build:webpack`):** Minified, Babel-transpiled production build.

---

## AD-02: Strict Execution Context Separation

* **Decision:** Isolate browser execution environments strictly by folder:
  * `src/shared/` — Pure JS domain logic, rule matching (`rules.js`), storage wrapper (`storage.js`), and `browser-polyfill.js`. Zero `window` or `document` references.
  * `src/utils/dom-utils.js` — DOM manipulation and block overlay helpers. Allowed only in `content/`, `popup/`, and `options/`.
  * `src/background/` — `service-worker.js` (MV3) and `background.firefox.js` (MV2).
  * `src/content/` — Isolated-world content scripts (`content.js`, `content.css`) injected at `document_start`. Communicates with background workers exclusively via `runtime.sendMessage`.

---

## AD-03: Stateless Service Worker Lifecycle (MV3)

* **Decision:** Treat `src/background/service-worker.js` (Chrome, Edge, Safari) as completely ephemeral.
* **Rationale:** Manifest V3 service workers terminate after ~30 seconds of inactivity. No critical state may live exclusively in global variables. Active categories, allowlists, and blocklists must hydrate from `src/shared/storage.js` on startup and event wakeups. All listeners must be registered synchronously at the top level.

---

## AD-04: Cross-Browser Storage & Polyfill Strategy

* **Decision:**
  1. All shared modules import browser APIs from `src/shared/browser-polyfill.js` (resolves `chrome` as `browser` in MV3 builds; swapped for the real `webextension-polyfill` package in Firefox builds).
  2. User settings, category toggles, and per-site allowlist/blocklist overrides persist in `storage.sync` via `src/shared/storage.js`. Large static datasets use `storage.local` / `IndexedDB` as needed to respect sync quota limits.

---

## AD-05: Browser-Native Network & Overlay Blocking

* **Decision:** Enforce blocking using each browser generation's native mechanism:
  * **Chrome, Edge & Safari (MV3):** Static `declarativeNetRequest` rules (`src/rules/block_rules.json`) + runtime `updateDynamicRules` for user allowlist/blocklist changes.
  * **Firefox (MV2):** Persistent background page (`src/background/background.firefox.js`) using `webRequest.onBeforeRequest` (`{ blocking }`) evaluated against storage-backed lists.
  * **Block Overlay:** Injected by `src/content/content.js` at `document_start` when *"Show block warning page"* is enabled.

---

## AD-06: Fail-Open Safety & Zero Telemetry

* **Decision:** Extension failures must never break or hang host web pages.
* **Rules:**
  * Wrap all storage reads, rule evaluations, and message handlers in defensive `try/catch` blocks that fail open (allow page load) on unexpected errors.
  * Zero external telemetry or browsing history uploads—all evaluation runs 100% locally.

---

## AD-07: Test-First Quality Gate (Jest ESM)

* **Decision:** Core logic in `src/shared/` must be covered by unit tests in `tests/unit/` (`--experimental-vm-modules`).
* **Rules:** Every confirmed bug requires a failing Jest test reproducing the issue before a fix is merged. Browser APIs must be mocked in tests—no live network requests.
