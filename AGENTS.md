# AGENTS.md — Vi-Safety Cross-Browser Extension Guidelines

> **Mandatory Session Start:** Read `docs/session_handoff.md` before writing code or editing files. Check `docs/architecture.md` before changing rule schemas, storage, or manifest permissions.

---

## 1. Project Goals & Core Features

Build a cross-browser content safety extension (**Chrome, Edge, Firefox, Safari**) that performs:

1. **Ad, tracker & harmful content blocking:** Network request blocking (`declarativeNetRequest` on MV3; `webRequest.onBeforeRequest` on Firefox MV2) and `document_start` block overlay injection.
2. **Configurable categories & site overrides:** Toggle categories (*Malware*, *Phishing*, *Adult*, *Gambling*, *Violence*) plus per-site Allowlist and Blocklist persisted in `storage.sync`.
3. **Multi-browser packaging:** Plain source copy (`npm run build:<target>`) and Webpack production bundle (`npm run build:webpack`) outputting to `dist/{chrome,edge,firefox,safari}`.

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
│   ├── utils/               # dom-utils.js (DOM/overlay helpers ONLY)
│   ├── assets/icons/        # icon.svg + generated icon-{16,32,48,128}.png
│   └── _locales/en/         # messages.json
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
* **`src/utils/` (`dom-utils.js`):**
  * DOM helpers for `content/`, `popup/`, and `options/` only. **Never** import `dom-utils.js` inside `background/` or `shared/`.

---

## 3. Browser-Specific Constraints

* **Chrome, Edge & Safari (MV3):** Use `declarativeNetRequest` static rules (`src/rules/block_rules.json`) and `updateDynamicRules` for runtime allow/block overrides.
* **Firefox (MV2):** Route promise-based WebExtensions APIs via `src/shared/browser-polyfill.js`; validate with `web-ext-config.mjs`.

---

## 4. Tooling, Testing & Documentation Standards

* **Stack:** JavaScript (ES2022+ ESM), Webpack (`webpack.config.js`), Jest (`--experimental-vm-modules`), ESLint (`eslint.config.js`), Prettier (`.prettierrc.json`).
* **Response Format:** Always state which module (`src/shared/`, `src/background/`, `src/content/`, etc.) a file belongs to, and include single-line `cmd.exe` verification commands (`npm test`, `npm run lint`, `npm run build:all`).
* **Test-First Fixes:** Add failing Jest unit tests in `tests/unit/` reproducing any bug before fixing it. Mock browser APIs; never make live network calls.
* **Docs Discipline:**
  * Update `docs/session_handoff.md` (max 150 lines; overwrite active state, never append history).
  * Record completed features/fixes in `CHANGELOG.md`; track open work/bugs in `TODO.md`; record permanent architectural/permission decisions in `docs/architecture.md`.
