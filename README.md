# VI Safety Extension

> Cross-platform browser content safety extension — Chrome · Firefox · Edge · Safari (MV3/MV2).
> Generate by Claude in project conversation: [(https://claude.ai/share/f74b0e64-45c6-499e-ba10-4a37ac747d89)](https://claude.ai/share/f74b0e64-45c6-499e-ba10-4a37ac747d89)
> **Project Docs:** AI Rules (`AGENTS.md`) · Architecture Decisions (`docs/architecture.md`) · Roadmap (`TODO.md`) · Version History (`CHANGELOG.md`) · AI Setup (`docs/dev_ai.md`)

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

VI Safety is a production-grade browser extension skeleton implementing:

- **Content filtering** via `declarativeNetRequest` (MV3) and `webRequest` (Firefox MV2)
- **Block overlay** injected by the content script at `document_start`
- **Per-site allowlist/blocklist** persisted in `chrome.storage.sync`
- **Category-based toggles** (malware, phishing, adult, gambling, violence)
- **Popup** (360px) + full **Options page**
- **Cross-browser polyfill** strategy — shim for MV3 targets, real `webextension-polyfill` for Firefox

---

## Project Structure

```text
vi-safety-extension/
├── .vscode/
│   ├── settings.json       # Editor, ESLint, Prettier config
│   ├── tasks.json          # Build / test / lint / icon tasks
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
│   │   ├── content.js              # DOM overlay injection
│   │   └── content.css             # Block overlay styles
│   ├── popup/
│   │   ├── popup.html / .js / .css # Extension action popup
│   ├── options/
│   │   ├── options.html / .js / .css
│   ├── shared/
│   │   ├── constants.js            # STORAGE_KEYS, DEFAULTS, MSG
│   │   ├── storage.js              # Cross-browser storage wrapper
│   │   ├── rules.js                # Blocklist/allowlist pure helpers
│   │   └── browser-polyfill.js     # chrome→browser shim (swapped for Firefox)
│   ├── rules/
│   │   └── block_rules.json        # declarativeNetRequest static rules
│   ├── _locales/en/messages.json   # i18n strings (single source, copied to dist)
│   └── assets/icons/
│       ├── icon.svg                # Source icon (edit this)
│       └── icon-{16,32,48,128}.png # Generated via `npm run icons`
├── scripts/
│   ├── build.js                    # Per-target runner — invokes webpack
│   └── generate-icons.js           # SVG→PNG via sharp
├── tests/unit/
│   ├── rules.test.js
│   └── storage.test.js
├── dist/                           # Gitignored — output of builds
├── webpack.config.js               # The build (bundle, transpile, copy assets)
├── package.json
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

- **Chrome/Edge/Safari (MV3):** `declarativeNetRequest` static rules in `rules/block_rules.json`. User blocklist entries are enforced by the content-script block overlay; network-level user rules via `updateDynamicRules` are planned (AD-05).
- **Firefox (MV2):** `webRequest.onBeforeRequest` with `{ blocking }` — checked against in-memory lists loaded from storage.

---

## Prerequisites

| Tool    | Version | Notes                |
| ------- | ------- | -------------------- |
| Node.js | ≥ 20.0  | 22 LTS recommended (CI: 22, 24) |
| npm     | ≥ 9.0   | Bundled with Node    |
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
git clone https://github.com/yourorg/vi-safety-extension.git
cd vi-safety-extension

# Install dependencies
npm install

# Generate PNG icons from SVG source
# Edit src/assets/icons/icon.svg first, then:
npm run icons
```

---

## Development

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

### Webpack watch mode (Chrome, with hot-reload via Extension Reloader)

```bash
npm run watch
```

### VSCode task shortcuts

| Task label     | Shortcut                           |
| -------------- | ---------------------------------- |
| Build: Chrome  | `Ctrl+Shift+B` (default build)     |
| Watch: Chrome  | Run Task → Watch: Chrome (webpack) |
| Test           | `Ctrl+Shift+P` → Run Test Task     |
| Generate Icons | Run Task → Generate Icons          |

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

---

## Testing

```bash
# Run all unit tests
npm test

# Watch mode
npm run test:watch

# Debug in VS Code
# Launch config: "Debug: Jest Tests" → F5
```

Tests live in `tests/unit/` and use Jest with native ESM (`--experimental-vm-modules`).

Coverage targets:

- `shared/rules.js` — full coverage via `rules.test.js`
- `shared/storage.js` — mocked `chrome.storage` via `storage.test.js`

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
  --app-name "VI Safety" \
  --bundle-identifier com.yourorg.vi-safety \
  --swift

# 3. Open in Xcode, set signing team, run on device/simulator
open safari-app/VI\ Safety/VI\ Safety.xcodeproj
```

The Xcode project is gitignored (`*.xcodeproj/`). Regenerate it from `dist/safari/` after any manifest/asset changes.

> **Note:** The `key` field in `manifest.safari.json` must be replaced with your actual Safari extension public key from the Xcode-generated entitlements.

---

## Store Submission

### Chrome Web Store

```bash
npm run build:chrome
# Zip dist/chrome/ — do NOT include the outer dist/chrome folder itself
cd dist/chrome && zip -r ../../vi-safety-chrome.zip .
```

Upload `vi-safety-chrome.zip` at [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole/).

### Firefox Add-ons (AMO)

```bash
npm run build:firefox
cd dist/firefox && zip -r ../../vi-safety-firefox.zip .
# Also zip source for AMO review requirement:
zip -r vi-safety-source.zip src/ scripts/ package.json webpack.config.js
```

Upload at [addons.mozilla.org/developers](https://addons.mozilla.org/developers/).

### Edge Add-ons

Edge accepts the same package as Chrome. Upload the Chrome zip at [Microsoft Partner Center](https://partner.microsoft.com/dashboard/microsoftedge/).

### Safari App Store

Archive and submit the Xcode project via Xcode → Product → Archive → Distribute App → App Store Connect.

---

## VSCode Workflow

### Debug Configurations (`launch.json`)

| Config                       | Notes                                                                      |
| ---------------------------- | -------------------------------------------------------------------------- |
| **Debug: Chrome Extension**  | Launches Chrome with `dist/chrome/` loaded; triggers `Build: Chrome` first |
| **Debug: Edge Extension**    | Same for Edge                                                              |
| **Debug: Firefox Extension** | Requires `Debugger for Firefox` extension; opens `about:debugging`         |
| **Debug: Jest Tests**        | Node debug with `--experimental-vm-modules`; set breakpoints in test files |

### Recommended Workflow

```text
Edit src/ → Ctrl+Shift+B (Build: Chrome) → Reload extension in browser → Debug
```

For continuous iteration use **Watch: Chrome (webpack)** task + browser extension auto-reloader.

---

## Contributing

1. Branch from `main`: `git checkout -b feat/your-feature`
2. Keep all cross-browser compatibility in mind — test in Chrome **and** Firefox minimum
3. Add/update unit tests for any logic in `shared/`
4. Run `npm run lint:fix` before committing
5. PRs must pass `npm test` and `npm run lint` in CI

---

## License

MIT © 2026 ViTec — see `LICENSE`. The bundled EasyList / EasyPrivacy rule files (`src/rules/easylist.json`, `src/rules/easyprivacy.json`) are © The EasyList authors under CC BY-SA 3.0 — see `THIRD_PARTY_NOTICES.md`.
