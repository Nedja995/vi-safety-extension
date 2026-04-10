# Changelog

All notable changes to this project will be documented in this file.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)
Versioning: [Semantic Versioning](https://semver.org/spec/v2.0.0.html)

---

## [Unreleased]

### Planned
- Dynamic `declarativeNetRequest` rule updates from background SW
- Remote blocklist sync (fetch on install/update)
- Per-category block counters in Options stats panel
- Export/import settings as JSON
- Safari iOS support via Xcode multiplatform target

---

## [1.0.0] - Unreleased

### Added
- Cross-platform scaffold: Chrome (MV3), Edge (MV3), Firefox (MV2), Safari (MV3)
- Service worker background for MV3 targets; persistent background page for Firefox MV2
- Content script block overlay injected at `document_start`
- Popup (360px): master toggle, current-site status, allow/block chips, block counter
- Options page: general settings, per-category toggles, allowlist/blocklist CRUD
- `declarativeNetRequest` static rule support (`src/rules/block_rules.json`)
- `webRequest` blocking for Firefox MV2 as fallback
- `chrome.storage.sync` with local fallback wrapper (`src/shared/storage.js`)
- Cross-browser polyfill strategy (`src/shared/browser-polyfill.js`)
- Node build script with per-target manifest injection (`scripts/build.js`)
- Webpack production build with Babel transpilation (`webpack.config.js`)
- SVG → PNG icon generator via `sharp` (`scripts/generate-icons.js`)
- i18n skeleton (`src/_locales/en/messages.json`)
- Unit tests for `rules.js` and `storage.js` (Jest + native ESM)
- VS Code settings, tasks, and launch configs for all four browsers + Jest
- GitHub Actions CI workflow
