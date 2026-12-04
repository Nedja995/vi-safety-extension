# AGENTS.md — Vi-Safety Cross-Browser Extension Guidelines

> **Mandatory Session Start:** Read `docs/session_handoff.md` before writing code or editing files. Check `docs/architecture.md` before changing rule schemas, storage, or manifest permissions.

---

## 1. Project Goals & Core Features

Build a cross-browser content safety extension (**Chrome, Edge, Firefox, Safari**) that performs:

1. **Ad, tracker & harmful content blocking:** Network request blocking (`declarativeNetRequest` on MV3; `webRequest.onBeforeRequest` on Firefox MV2) and `document_start` block overlay injection.
2. **Configurable categories & site overrides:** Toggle categories (*Malware*, *Phishing*, *Adult*, *Gambling*, *Violence*) plus per-site Allowlist and Blocklist persisted in `storage.sync`.
3. **Multi-browser packaging:** Webpack build per target (`npm run build:<target>`, `npm run build:all`) outputting to `dist/{chrome,edge,firefox,safari}`.

> These are the project goals, not the current state. What is implemented vs. planned: ADR **Status** lines in `docs/architecture.md` and **Known Gaps** in `docs/session_handoff.md`.

---

## 2. Exact Project Structure & Context Boundaries

Never invent new top-level architectures—strictly respect these existing module boundaries:

```text
vi-safety-extension/
├── scripts/                 # build.js, generate-icons.js, package.js
├── src/
│   ├── background/          # service-worker.js (MV3) + background.firefox.js (MV2)
│   ├── content/             # content.js, content.css (document_start block overlay)
│   ├── manifest/            # manifest.{chrome,edge,firefox,safari}.json
│   ├── options/             # options.{html,css,js}
│   ├── popup/               # popup.{html,css,js} (360px)
│   ├── rules/               # block_rules.json (MV3 declarativeNetRequest rules)
│   ├── shared/              # browser-polyfill.js, constants.js, rules.js, storage.js
│   ├── utils/               # planned (v0.3.2): dom-utils.js — DOM helpers for cosmetic filtering
│   ├── assets/icons/        # icon.svg + generated icon-{16,32,48,128}.png
│   └── _locales/en/         # messages.json (single i18n source, copied to dist by webpack)
├── tests/unit/              # Jest ESM unit tests (rules.test.js, storage.test.js)
└── docs/                    # architecture.md, session_handoff.md, dev_ai.md
```

* **`src/background/` (`service-worker.js` & `background.firefox.js`):**
  * **Stateless MV3 lifecycle (`service-worker.js`):** Terminates after ~30s. Never rely on in-memory globals—hydrate from `src/shared/storage.js` on startup/events. Register all `runtime.onMessage` and `declarativeNetRequest` listeners synchronously at the top level.
  * **Firefox MV2 (`background.firefox.js`):** Persistent background page using `webRequest.onBeforeRequest` (`{ blocking }`) checked against lists loaded from storage.
* **`src/content/` (`content.js`, `content.css`):**
  * Isolated world DOM access at `document_start`. Never call `tabs`, `scripting`, or `declarativeNetRequest` directly—message the background worker instead. Prefix all injected CSS/IDs.
* **`src/shared/` (`browser-polyfill.js`, `constants.js`, `rules.js`, `storage.js`):**
  * Core business logic, normalized rule helpers, storage wrapper, and cross-browser API shim (`chrome`→`browser` on MV3; replaced by `webextension-polyfill` in Firefox builds). Must remain 100% free of `window`/`document` DOM calls.
* **`src/utils/` (`dom-utils.js`, planned v0.3.2):**
  * DOM helpers (cosmetic filtering: hide-selector stylesheet injection, debounced `MutationObserver`, collapsing removed elements) for `content/`, `popup/`, and `options/` only. **Never** import it inside `background/` or `shared/`. Pure, non-DOM helpers (URL checks, list logic) belong in `src/shared/`.

---

## 3. Browser-Specific Constraints

* **Chrome, Edge & Safari (MV3):** Use `declarativeNetRequest` static rules (`src/rules/block_rules.json`). Runtime allow/block overrides via `updateDynamicRules` are the target design (AD-05, not implemented yet).
* **Firefox (MV2):** Route promise-based WebExtensions APIs via `src/shared/browser-polyfill.js`; validate with `web-ext-config.mjs`.

---

## 4. Tooling, Testing & Documentation Standards

* **Stack:** Node.js ≥ 20 (22 LTS recommended), JavaScript (ES2022+ ESM), Webpack (`webpack.config.js`), Jest (`--experimental-vm-modules`), ESLint (`eslint.config.js`), Prettier (`.prettierrc.json`).
* **Response Format:** Always state which module (`src/shared/`, `src/background/`, `src/content/`, etc.) a file belongs to, and include single-line `cmd.exe` verification commands (`npm test`, `npm run lint`, `npm run build:all`).
* **Test-First Fixes (AD-07):** A confirmed bug gets a test with the **correct** expectation marked `test.failing(...)` (Jest ≥ 28), named after its bug ID (`B-01: ...`). It passes while the bug exists; the fix makes it fail, forcing the switch to `test(...)` in the fixing commit. Register the bug in `TODO.md` → Open Bugs Register. Mock browser APIs; never make live network calls.
* **ESM Mocking:** Static `import`s are hoisted. A module that reads a global at load time (e.g. `storage.js` → `chrome.storage`) must be loaded with `await import(...)` after the mock is set up.
* **Docs Discipline — every change updates the docs it affects, in the same change:**
  * `CHANGELOG.md` — every code, config, build or docs change (under `[Unreleased]` until the sub-version is committed).
  * `TODO.md` — tick done tasks, add found work, register bugs.
  * `docs/architecture.md` — any new or changed decision, permission, schema or build behaviour; keep each ADR's **Status** truthful.
  * `docs/session_handoff.md` — overwrite active state; **every line must be true today** (never append history or keep superseded briefs). Soft limit 300 lines; past ~400 move the decision log to `docs/decisions.md`. Keep **Known Gaps** and the verification baseline current.
  * `README.md` / `AGENTS.md` — when commands, structure, requirements or rules change.
  * A changed decision is stated explicitly: `old → new, date, reason` — never silently overwritten.
* **Docs Describe Code:** Docs state only behaviour present in the code. Goals and designs are marked *Planned* or *Status: Not implemented*. When docs and code disagree, code is the truth — report the divergence, fix the doc, never "verify" a feature without locating its implementation.
* **Scope:** Work only on the active sub-version in `TODO.md`. Findings outside it are reported and registered in `TODO.md`, not fixed.
* **Definition of Done (per sub-version):** `npm test` green, `npm run lint` without errors, `npm run build:all` succeeds, docs updated per Docs Discipline, one commit per sub-version.

---

## 5. Pitfalls (lessons learned — do not repeat)

One line each: rule — reason (date). Add a line whenever a mistake costs time; never delete one without the user's OK.

* Load a module that reads globals at load time with `await import()` after the mock — static ESM imports are hoisted; `storage.test.js` failed on every run because of this (2026-12-04).
* There is no plain-copy build — content scripts use ESM `import` and must be bundled by webpack; the old plain copy was always wiped by webpack `clean: true` (2026-12-04).
* Never mark a documented feature "verified" without locating its code — `updateDynamicRules` and the warning-page toggle were documented but never implemented (2026-12-04).
* Required build folders (`_locales`, `rules`) must fail the build when missing — `noErrorOnMissing` produced a dist that did not load (2026-12-04).
* No obfuscation of shipped code — Chrome Web Store and Firefox AMO reject it; minification only (2026-12-04).
* No credentials in the git remote URL (`https://<token>@github.com/...`) — a token was exposed this way (2026-12-04).
* No speculative helpers — write a helper together with the feature and test that use it; the scaffold's `dom-utils.js` held 4 unused functions and alone failed the coverage gate (2026-12-04).
