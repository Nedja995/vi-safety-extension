<div align="center">

# ViGuard — Ad, Tracker & Malware Blocker

<img src="src\assets\icons\icon.svg" alt="Description" width="400">

</div>

[![Browser Tests](https://github.com/Nedja995/vi-safety-extension/actions/workflows/browser-tests.yml/badge.svg?event=status)](https://github.com/Nedja995/vi-safety-extension/actions/workflows/browser-tests.yml)

> Cross-platform browser content safety extension — Chrome · Firefox · Edge · Safari (MV3/MV2).
> Generate by Claude in project conversation: [(https://claude.ai/share/f74b0e64-45c6-499e-ba10-4a37ac747d89)](https://claude.ai/share/f74b0e64-45c6-499e-ba10-4a37ac747d89)
> **Project Docs:** AI Rules (`AGENTS.md`) · Architecture Decisions (`.agents/architecture.md`) · Roadmap (`docs/QA/TODO.md`) · Version History (`CHANGELOG.md`)

---

## Table of Contents

- [Overview](#overview)
- [Project Structure](#project-structure)
- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [Development](#development)
- [Building](#building)
- [Testing](#testing)
- [Loading in Browsers](#loading-in-browsers)
- [Safari Packaging](#safari-packaging)
- [Store Submission](#store-submission)
- [VSCode Workflow](#vscode-workflow)
- [Contributing](#contributing)

---

## Overview

ViGuard (repository `vi-safety-extension`) is a production-grade browser extension skeleton implementing:

- **Content filtering** via `declarativeNetRequest` (MV3) and `webRequest` (Firefox MV2)
- **Block overlay** injected by the content script at `document_start`
- **Per-site allowlist/blocklist** persisted in `chrome.storage.sync`
- **Category-based toggles** (malware, phishing, adult, gambling, violence)
- **Popup** (360px) + full **Options page**
- **Cross-browser polyfill** strategy — shim for MV3 targets, real `webextension-polyfill` for Firefox

## Commands

- Jest test reports: `npm run test:coverage && start "" coverage\lcov-report\index.html`
- Chromium test: `npm run test:e2e`
- Selenium test: `npm run test:e2e`

---

## Project Structure

```text
vi-safety-extension/
├── .vscode/
│   ├── settings.json       # Editor, ESLint, Prettier config
│   ├── tasks.json          # Build / filter-list / test / lint / verify / icon tasks
│   └── launch.json         # Chrome, Edge, Firefox, Jest debug configs
├── src/
│   ├── manifest/
│   │   ├── manifest.chrome.json    # MV3
│   │   ├── manifest.edge.json      # MV3 (Chrome-identical)
│   │   ├── manifest.firefox.json   # MV2 + gecko_id
│   │   └── manifest.safari.json    # MV3 + safari key placeholder
│   ├── background/
│   │   ├── service-worker.js       # MV3 SW (Chrome/Edge/Safari)
│   │   └── background.firefox.js   # MV2 persistent background
│   ├── content/
│   │   ├── content.js              # Block overlay fallback; asks the background for element hiding
│   │   └── content.css             # Block overlay styles
│   ├── blockpage/
│   │   ├── blockpage.html / .js / .css # MV3 block page (redirect target for blocklisted pages)
│   ├── popup/
│   │   ├── popup.html / .js / .css # Extension action popup
│   ├── options/
│   │   ├── options.html / .js / .css
│   ├── shared/
│   │   ├── constants.js            # STORAGE_KEYS, DEFAULTS, MSG, ruleset ids
│   │   ├── storage.js              # Cross-browser storage wrapper
│   │   ├── rules.js                # Blocklist/allowlist pure helpers
│   │   ├── dynamic-rules.js        # MV3 user-list rules, block counter
│   │   ├── cosmetic.js             # Element-hiding CSS builder
│   │   └── browser-polyfill.js     # chrome→browser shim (swapped for Firefox)
│   ├── rules/
│   │   ├── block_rules.json        # Own declarativeNetRequest static rules (examples)
│   │   ├── easylist.json           # Generated — EasyList (ads), CC BY-SA 3.0
│   │   ├── easyprivacy.json        # Generated — EasyPrivacy (trackers), CC BY-SA 3.0
│   │   ├── redirect/               # Generated — packaged redirect targets (empty MP4 / script, B-17)
│   │   └── cosmetic.json           # Generated — element-hiding selectors, CC BY-SA 3.0
│   ├── _locales/en/messages.json   # i18n strings (single source, copied to dist)
│   └── assets/icons/
│       ├── icon.svg                # Source icon (edit this)
│       └── icon-{16,32,48,128}.png # Generated via `npm run icons`
├── scripts/
│   ├── build.js                    # Per-target runner — checks rule files, invokes webpack
│   ├── build-rules.js              # Filter lists → src/rules/*.json (`npm run rules:update`)
│   └── generate-icons.js           # SVG→PNG via sharp
├── tests/unit/                     # Jest — logic with mocked browser APIs
├── tests/e2e/                      # Playwright — the real extension in Chromium (AD-16)
├── dist/                           # Gitignored — output of builds
├── webpack.config.js               # The build (bundle, transpile, copy assets)
├── playwright.config.js            # Browser test settings
├── package.json
├── LICENSE                         # MIT — own code
├── THIRD_PARTY_NOTICES.md          # EasyList / EasyPrivacy licence and attribution
└── .gitignore
```

---

## Architecture

### Build Strategy

Every build goes through webpack (AD-01):

| Command                  | What runs                                                         |
| ------------------------ | ----------------------------------------------------------------- |
| `npm run build:<target>` | `scripts/build.js` → `webpack --env target=<target>`              |
| `npm run build:all`      | the same for chrome, firefox, edge, safari                        |
| `npm run build:webpack`  | webpack directly (default target chrome)                          |

webpack bundles the entry scripts (Babel-transpiled, minified), copies the target manifest, HTML/CSS, `src/rules`, `src/assets` and `src/_locales`, and for Firefox injects the real `webextension-polyfill`. `scripts/build.js` only validates the target and runs webpack per target; there is no plain-copy build (content scripts use ESM imports and must be bundled).

### Browser API Strategy

| Target  | Manifest | Background      | `browser` API                           |
| ------- | -------- | --------------- | --------------------------------------- |
| Chrome  | MV3      | Service Worker  | `chrome.*` (native)                     |
| Edge    | MV3      | Service Worker  | `chrome.*` (native)                     |
| Safari  | MV3      | Service Worker  | `browser.*` (native in Safari 14+)      |
| Firefox | MV2      | Persistent page | `browser.*` via `webextension-polyfill` |

Planned: all shared modules import from `shared/browser-polyfill.js` (AD-04). Today `storage.js`, `popup.js` and `options.js` detect `browser`/`chrome` themselves; the Firefox build loads the npm polyfill as a classic script.

### Blocking Strategy

- **All targets:** `declarativeNetRequest` — static rulesets (`rules/block_rules.json`, EasyList, EasyPrivacy) plus dynamic rules for the user's allowlist / blocklist (AD-05). Firefox (MV2, 128+) uses the same DNR rules.
- **Malware / Phishing categories:** signed domain lists from [`vi-safety-lists`](https://github.com/Nedja995/vi-safety-lists), checked every 12 hours and applied as dynamic rules (AD-14). The public key is in `src/shared/constants.js`; to rotate it, generate a new pair in `vi-safety-lists`, release an extension version with the new public key, then replace the `LISTS_SIGNING_KEY` secret.

---

## Prerequisites

| Tool    | Version | Notes                |
| ------- | ------- | -------------------- |
| Node.js | ≥ 22.0  | CI: 22, 24; `.nvmrc`: 24 |
| npm     | ≥ 10.5.1| Bundled with Node    |
| VS Code | ≥ 1.85  | Recommended          |

**Recommended VS Code extensions:**

```text
dbaeumer.vscode-eslint
esbenp.prettier-vscode
firefox-devtools.vscode-firefox-debug   # Firefox debugging
ms-edgedevtools.vscode-edge-devtools    # Edge debugging
```

---

## Setup

```bash
# Clone
git clone https://github.com/Nedja995/vi-safety-extension.git
cd vi-safety-extension

# Install dependencies (exactly package-lock.json) and the browser for the browser tests
npm ci
npm run test:e2e:install

# Generate PNG icons from SVG source
# Edit src/assets/icons/icon.svg first, then:
npm run icons
```

---

## Development

### Everyday workflow

1. After a pull or a dependency change: `npm install`. Once per Playwright version: `npm run test:e2e:install` (downloads the test browser; your own Chrome is not used).
2. Edit `src/`, then `npm test` — logic, a few seconds.
3. Changed the popup, block page, Options, content script, background or rules? Also `npm run test:e2e` — the real extension in a browser, about a minute, needs network for the remote lists. For Firefox: `npm run test:e2e:firefox`.
4. Before a commit: `npm run verify` — lint, format check, unit tests and all four builds. It does not include the browser tests.
5. Before a release: *Actions → Browser Tests → Run workflow* on GitHub, then the checks by hand in [`docs/QA/CHECKS.md`](docs/QA/CHECKS.md) §3 (Safari has no local browser tests).

### npm scripts

| Command | What it does |
| :--- | :--- |
| `npm run verify` | all gates before a commit: lint, format check, unit tests, all four builds (no browser tests) |
| `npm test` · `npm run test:watch` · `npm run test:coverage` | unit tests (Jest) — once, on every change, with coverage |
| `npm run test:all` | everything: `verify` and both browser tests, about 4 minutes |
| `npm run test:e2e` | builds Chrome, then the browser tests in Chromium (Playwright, AD-16); screenshots in `test-results/` |
| `npm run test:e2e:firefox` | builds Firefox, then the smoke tests in Firefox (selenium-webdriver, AD-16) |
| `npm run test:e2e:install` | downloads Playwright's Chromium — once per Playwright version |
| `npm run lint` · `npm run lint:fix` | ESLint — check, or fix what it can |
| `npm run format:check` · `npm run format` | Prettier — check, or rewrite |
| `npm run build:<target>` · `npm run build:all` | one target (`chrome`, `firefox`, `edge`, `safari`) or all four into `dist/` |
| `npm run watch` | Chrome build on every change |
| `npm run fx:run` · `npm run fx:build` · `npm run fx:lint` | Firefox: build and start, package with `web-ext` (`web-ext-artifacts/`), AMO lint |
| `npm run rules:update` | download EasyList / EasyPrivacy and regenerate `src/rules/` (AD-11) |
| `npm run icons` | PNG icons from `src/assets/icons/icon.svg` |
| `npm run clean` | delete `dist/` |

### Build per target

```bash
# Single target — outputs to dist/chrome/
npm run build:chrome
npm run build:firefox
npm run build:edge
npm run build:safari

# All targets at once
npm run build:all
```

### Run a single test by QA ID

`npx playwright test -g "QA-P1"`

### Webpack watch mode (Chrome, with hot-reload via Extension Reloader)

```bash
npm run watch
```

### VSCode task shortcuts

A task is a saved terminal command from `.vscode/tasks.json`: start it with `Ctrl+Shift+P` → *Tasks: Run Task* → pick a name. It does the same as the command next to it.

| Task label                | Same as                              | Shortcut                       |
| ------------------------- | ------------------------------------ | ------------------------------ |
| Build: Chrome             | `npm run build:chrome`               | `Ctrl+Shift+B` (default build) |
| Build: Firefox / Edge / Safari / All Targets | `npm run build:<target>` / `build:all` |           |
| Build: All Targets (update filter lists first) | `npm run rules:update`, then `build:all` |         |
| Watch: Chrome (webpack)   | `npm run watch`                      |                                |
| Run: Firefox (web-ext)    | builds, then starts Firefox with it  |                                |
| Test                      | `npm test`                           | `Ctrl+Shift+P` → Run Test Task |
| Test: All                 | `npm run test:all`                   |                                |
| Test: Browsers            | `npm run test:e2e`                   |                                |
| Test: Firefox             | `npm run test:e2e:firefox`           |                                |
| Test: Install Browser     | `npm run test:e2e:install`           |                                |
| Setup: Install All (npm ci + test browser) | `npm ci && npm run test:e2e:install` | after a clone or a dependency change |
| Lint                      | `npm run lint`                       |                                |
| Format: Check             | `npm run format:check`               |                                |
| Verify: All               | `npm run verify`                     |                                |
| Rules: Update filter lists | `npm run rules:update`              |                                |
| Generate Icons            | `npm run icons`                      |                                |
| Clean dist/               | `npm run clean`                      |                                |

---

## Building

```bash
# Build one target (webpack)
npm run build:chrome

# Webpack production build (minified)
npm run build:webpack -- --env target=chrome

# Clean dist/
npm run clean
```

Output per target lives in `dist/<target>/`. Each directory is a self-contained, loadable extension.

### Updating the filter lists

The ad / tracker rules (`src/rules/easylist.json`, `easyprivacy.json`, `cosmetic.json`) are generated from EasyList / EasyPrivacy and committed — the build does not download anything and fails if one of them is missing.

```bash
# Download the current lists and regenerate the rule files (needs network;
# uses the devDependency @eyeo/webext-ad-filtering-solution from `npm install`)
npm run rules:update

# Then rebuild and commit the changed src/rules/*.json
npm run build:all
```

The script stops if the rules exceed Chrome's 30,000 guaranteed static rules. Licence and attribution: `THIRD_PARTY_NOTICES.md`.

---

## Testing

```bash
# Run all unit tests
npm test

# Watch mode
npm run test:watch

# Debug in VS Code (Run and Debug → pick the config → F5)
# "Debug: Jest Tests"                  — unit tests
# "Debug: Browser Tests (Playwright)"  — builds Chrome, then runs tests/e2e in a visible browser

# Browser tests: the real extension in Chromium (builds dist/chrome first)
npm run test:e2e:install   # once per Playwright version
npm run test:e2e

# Smoke tests in Firefox (builds dist/firefox first)
npm run test:e2e:firefox
```

Browser tests live in `tests/e2e/` (Playwright, AD-16); screenshots go to `test-results/`. On GitHub: *Actions → Browser Tests → Run workflow*. What they cover: [`docs/QA/CHECKS.md`](docs/QA/CHECKS.md) §1.

Unit tests live in `tests/unit/` and use Jest with native ESM (`--experimental-vm-modules`).

Coverage targets:

- `shared/rules.js` — full coverage via `rules.test.js`
- `shared/storage.js` — mocked `chrome.storage` via `storage.test.js`

### Clean testing

A test is only as good as its starting point: an old `dist/`, changed dependencies, another ad blocker or an old allowlist entry can make a working build look broken. Before a manual test round:

**1. Clean build** (`cmd.exe`, from the repository root):

```bat
npm run clean && npm ci && npm run lint && npm run format:check && npm test && npm run build:all
```

This one line is the whole clean build — it runs the steps below in order and stops at the first failure. The table only explains them; nothing to run separately.

| Part of the line | Why |
| :--- | :--- |
| `npm run clean` | deletes `dist/` — no files left from an older build |
| `npm ci` | installs exactly `package-lock.json` (unlike `npm install`, it never changes the lock file) |
| `lint`, `format:check`, `npm test` | the same gates as CI — stop here if one fails |
| `npm run build:all` | builds `dist/{chrome,edge,firefox,safari}` |

Optional, only when needed — then run the build line again:

- `npm run icons` — after changing `src/assets/icons/icon.svg`
- `npm run rules:update` — newer EasyList / EasyPrivacy; changes committed files in `src/rules/` — commit them separately (AD-11)

**2. Clean browser** — checklist:

- [ ] Use a separate, empty browser profile (or disable every other blocker: uBlock Origin, AdGuard, …) — two blockers share the work, so ViGuard's counter shows less
- [ ] Edge: *Settings → Privacy → Tracking prevention* on **Basic** for the test (*Strict* blocks trackers before any extension sees them)
- [ ] Remove the old ViGuard (or VI Safety) and load the new build (`dist/<target>`), or press **Reload** on its extension card
- [ ] ViGuard *Settings*: no leftover test sites in the allowlist / blocklist (an allowlisted site blocks nothing, not even ads)
- [ ] Baseline: open `https://adblock.turtlecute.org/` and compare *Blocked on this page* with the previous run — a large drop means a problem in the environment or the build

**3. Feature checks** — which checks a change needs: `.agents/skills/qa/SKILL.md`; the checks and their expected results: [`docs/QA/CHECKS.md`](docs/QA/CHECKS.md).

---

## Loading in Browsers

### Chrome / Edge

1. Build: `npm run build:chrome` (or `build:edge`)
2. Navigate to `chrome://extensions/` (or `edge://extensions/`)
3. Enable **Developer mode** (top-right toggle)
4. Click **Load unpacked** → select `dist/chrome/` (or `dist/edge/`)

> Reload the extension after every build via the ↺ icon or install **Extensions Reloader** from the Web Store.

### Firefox

1. Build: `npm run build:firefox`
2. Navigate to `about:debugging#/runtime/this-firefox`
3. Click **Load Temporary Add-on…** → select any file inside `dist/firefox/`

> Firefox temporary add-ons are removed on browser restart. Use `web-ext` for persistent dev installs:
>
> ```bash
> npx web-ext run --source-dir=dist/firefox --firefox=firefoxdeveloperedition
> ```

### Safari

Safari requires the extension to be embedded in a macOS/iOS app container. See [Safari Packaging](#safari-packaging).

---

## Safari Packaging

Safari web extensions are distributed as native app bundles. This step requires **macOS + Xcode**.

```bash
# 1. Build source
npm run build:safari

# 2. Convert to Xcode project (one-time)
xcrun safari-web-extension-converter dist/safari \
  --project-location ./safari-app \
  --app-name "ViGuard" \
  --bundle-identifier com.vitec.viguardext \
  --swift

# 3. Open in Xcode, set signing team, run on device/simulator
open safari-app/ViGuard/ViGuard.xcodeproj
```

The Xcode project is gitignored (`*.xcodeproj/`). Regenerate it from `dist/safari/` after any manifest/asset changes.

> **Note:** Safari identifies the extension by the app's bundle identifier (`com.vitec.viguardext`) and your Apple Team ID — the manifest has no `key` field (that field is Chrome-only).

---

## Store Submission

### Chrome Web Store

```bash
npm run build:chrome
# Zip dist/chrome/ — do NOT include the outer dist/chrome folder itself
cd dist/chrome && zip -r ../../viguard-chrome.zip .
```

Upload `viguard-chrome.zip` at [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/).

*Privacy practices* → reason for the `webRequest` permission: "Counts blocked requests on the device. The listener only observes; it does not block, change or send anything." (AD-05, AD-13). The same text fits Edge.

### Firefox Add-ons (AMO)

```bash
npm run build:firefox
cd dist/firefox && zip -r ../../viguard-firefox.zip .
# Also zip source for AMO review requirement:
zip -r viguard-source.zip src/ scripts/ package.json webpack.config.js
```

Upload at [addons.mozilla.org/developers](https://addons.mozilla.org/developers/).

The validator shows one expected warning, `COINMINER_USAGE_DETECTED` in `rules/easyprivacy.json`: an EasyPrivacy rule that **blocks** `coinhive.min.js` (AD-11). Suggested *Notes to Reviewer*: "`rules/easyprivacy.json` is the EasyPrivacy filter list converted to declarativeNetRequest rules. The flagged text is a block rule for `/coinhive.min.js`; the extension runs no miner and makes no network requests."

### Edge Add-ons

Edge accepts the same package as Chrome. Upload the Chrome zip at [Microsoft Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/).

### Safari App Store

Archive and submit the Xcode project via Xcode → Product → Archive → Distribute App → App Store Connect.

---

## VSCode Workflow

### Debug Configurations (`launch.json`)

| Config                       | Notes                                                                      |
| ---------------------------- | -------------------------------------------------------------------------- |
| **Debug: Chrome Extension**  | Builds, then starts Chrome with its own profile. First time: load `dist/chrome` by hand (normal Chrome ignores the load flag) |
| **Debug: Edge Extension**    | Same for Edge                                                              |
| **Debug: Firefox Extension** | Requires `Debugger for Firefox` extension; opens `about:debugging`         |
| **Debug: Jest Tests**        | Node debug with `--experimental-vm-modules`; set breakpoints in test files |
| **Debug: Browser Tests (Playwright)** / **(Playwright UI)** | Browser tests in a visible window / in Playwright's UI mode |
| **Debug: Firefox Tests (Selenium)** | `tests/e2e/firefox/smoke.js` with breakpoints |

### Recommended Workflow

```text
Edit src/ → Ctrl+Shift+B (Build: Chrome) → Reload extension in browser → Debug
```

For continuous iteration use **Watch: Chrome (webpack)** task + browser extension auto-reloader.

### Filter-list Tasks (`tasks.json`)

| Task                                                 | Notes                                                           |
| ---------------------------------------------------- | ------------------------------------------------------------    |
| **Rules: Update filter lists**                       | `npm run rules:update` — regenerates `src/rules/*.json`         |
| **Build: All Targets (update filter lists first)**   | Runs the update task, then `node scripts/build.js --target=all` |

---

## Contributing

1. Branch from `main`: `git checkout -b feat/your-feature`
2. Keep all cross-browser compatibility in mind — test in Chrome **and** Firefox minimum
3. Add/update unit tests for any logic in `shared/`
4. Run `npm run lint:fix`, then `npm run verify` before committing
5. PRs must pass `npm test` and `npm run lint` in CI

---

## License

MIT © 2026 ViTec — see `LICENSE`. The bundled EasyList / EasyPrivacy rule files (`src/rules/easylist.json`, `src/rules/easyprivacy.json`) are © The EasyList authors under CC BY-SA 3.0 — see `THIRD_PARTY_NOTICES.md`.
