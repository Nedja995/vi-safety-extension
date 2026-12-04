# Changelog

All notable changes to **vi-safety-extension** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com),
and this project adheres to [Semantic Versioning](https://semver.org).

## [Unreleased]

---

## - 2026-12-04

Live MVP verification of host blocking, Popup UI, Options/Settings UI, and persistent storage.

### Added

- Standardized project documentation suite (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `docs/architecture.md`, `docs/session_handoff.md`, `docs/dev_ai.md`, `TODO.md`).

### Verified

- Host blocking engine blocks configured domains in live browser builds.
- Popup UI controls (master protection toggle, current-site Allow/Block actions, Blocked/Allowed counters, Settings navigation).
- Options UI controls (General toggles, Filter Categories, Allowlist/Blocklist add and remove, Reset to Defaults).
- Persistent storage (`src/shared/storage.js`) retains allowlist and blocklist changes—including deletions—across extension reloads.

---

## - Initial Project Scaffold

### Added

- Multi-browser plain-copy (`scripts/build.js`) and Webpack (`webpack.config.js`) build pipeline for Chrome, Edge, Firefox, and Safari.
- Target manifests (`src/manifest/manifest.{chrome,edge,firefox,safari}.json`) and localization (`_locales/en/messages.json`).
- Core modules (`src/shared/`, `src/background/`, `src/content/`, `src/popup/`, `src/options/`, `src/utils/dom-utils.js`, `src/rules/block_rules.json`).
- Jest ESM unit test setup (`tests/unit/rules.test.js`, `tests/unit/storage.test.js`), VS Code tasks/launch configs, and CI workflow (`.github/workflows/ci.yml`).
