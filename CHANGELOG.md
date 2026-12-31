# Changelog

All notable changes to **vi-safety-extension** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com),
and this project adheres to [Semantic Versioning](https://semver.org).

> **Structure:** grouped by the same milestones as `TODO.md` (`## v0.2.0 — …`), newest-first. Each sub-version is `### [x.y.z] - YYYY-MM-DD — Title`; work not yet committed sits under `### [Unreleased] — vx.y.z …` in its milestone. Closed bugs keep their ID and full register row in the **Closed Bugs Register** at the end. Not loaded in routine AI chats.

---

## v0.5.0 — Rule Updates, Advanced Blocking & Device Sync 🔄 In Progress

### [Unreleased] — v0.5.3 Threat Block Page: Name the Threat

#### Fixed

- B-26, B-27, B-28 — settings data loss (user 2026-12-31): Options computes every change from freshly read settings (`src/options/options.js` `save(change)`); install fills in missing settings instead of writing `DEFAULTS` over existing ones (`onInstalled` in both backgrounds); a failed `storage.sync` read before a write reports `STORAGE_READ_ERROR` and writes nothing (`getSettingsOrThrow`, `src/shared/storage.js`). Tests: new `options.test.js`; `B-27` / `B-28` cases in `service-worker.test.js`, `background.firefox.test.js`, `storage.test.js` — the 16 behaviour tests failed on the pre-fix code.

#### Changed

- Block page (`src/blockpage/blockpage.{html,css,js}`, scope 1A + 2 + 3 + 4, user 2026-12-17): names the reason — *Malware Site Blocked* / *Phishing Site Blocked* with one line each, *You blocked this site* for the user blocklist (`blockReason`, `src/shared/rules.js`; texts in `src/_locales/en/messages.json`); **Allow This Site** removed — only **Go Back**, or **Close Tab** when the tab has no previous page (`tabs.getCurrent` + `tabs.remove`, no new permission); a hint points to the popup site toggle; the page leaves to the site on any settings change (`storage.onChanged`), not only on load / F5.
- `GET_STATE` (`service-worker.js`, `background.firefox.js`) adds `blockedCategory` (`blockPageCategory`, `src/shared/rules.js`); the popup shows **BLOCKED · MALWARE** / **PHISHING** on a category block page instead of PROTECTED (`src/popup/popup.js`).
- Popup: the site toggle is amber (`--warning`, `#F59E0B`) instead of blue while the site is blocked (user 2026-12-31: blue looked like "site allowed"); label stays red, behaviour unchanged (`src/popup/popup.css`).
- Tests: `rules.test.js` (`blockReason`, `blockPageCategory`), `GET_STATE` `blockedCategory` in `service-worker.test.js` and `background.firefox.test.js`.
- Browser tests (AD-16, user 2026-12-31): `npm run test:e2e` — 13 Playwright tests in Chromium (`tests/e2e/`, `playwright.config.js`), workflow `.github/workflows/browser-tests.yml` (by hand or on a `v*` tag), `npm run test:e2e:install`, `npm run verify` (all gates except the browser tests); VS Code tasks *Test: Browsers*, *Test: Install Browser*, *Format: Check*, *Verify: All*; `README.md` *Everyday workflow*; new devDependency `@playwright/test`.
- Docs: new `docs/qa.md` — browser test manual, owner of all browser checks (`AGENTS.md` §1–§4; AD-07 change note).
- AI token use (user 2026-12-31): quiet unit tests (`jest.config.js` `verbose: false`, `silent: true` — ~9,400 → ~240 tokens per run; the VS Code Jest debugger keeps `console` output); new `.ignore` hides generated rule files, `package-lock.json`, `docs/market/` and `docs/archive/` from ripgrep-based searches; `TODO.md` and `.agents/HANDOFF.md` limited to 100 lines (`AGENTS.md` §4).
- Docs (user 2026-12-31): AI docs moved to `.agents/` — `docs/session_handoff.md` → `.agents/HANDOFF.md`, `docs/architecture.md` → `.agents/architecture.md`; all references updated; `AGENTS.md` rules restored (emptied in `680c8b9`). Older entries keep the old paths.

#### Verification

- 2026-12-31 (Claude, cloud container, Linux), browser tests: 13 passed in three runs in a row; without the B-26 fix QA-O1 fails, with a broken block page QA-B1, QA-B2 and QA-B6 fail. `npm test` 332 passed, lint 0 errors, format clean. Not run yet: Windows, GitHub Actions.
- 2026-12-31 (VM, Node 22), B-26 / B-27 / B-28: 12 suites, 332 passed, threshold met (99.48 % lines); lint 0 errors (2 known warnings); format clean; webpack build of all 4 targets.
- 2026-12-31 (Claude, cloud container, automated), code incl. B-26 / B-27 / B-28: Chrome 159, Edge 159, Firefox 162 — **Auto** checks QA-B, QA-P2 – QA-P5, QA-O1, QA-R1 of `docs/qa.md` passed except QA-B10 (B-25). QA-A (ads) and QA-P1 passed on the v0.5.3 code before those fixes. Safari not tested.
- 2026-12-17 (VM, Node 22): `npm run test:coverage` 11 suites, 314 passed, threshold met (99.47 % lines); `npm run lint` 0 errors (2 known warnings); `format:check` clean; webpack build of all 4 targets; `web-ext lint` 0 errors (1 known AD-11 warning).
- 2026-12-31 (user): manual check of `TODO.md` v0.5.3 Verify **passed** — named threat, Go Back / Close Tab, popup BLOCKED · MALWARE, live leave on the site toggle (no bounce), user-blocklist text, F5 stays.

#### Plan and checks (moved from `TODO.md` 2026-12-31, wording unchanged)

> Decided (user, 2026-12-06, option A): the full block page is for real threats only (remote-list categories, AD-14); ads and trackers are blocked silently with the popup counter. *(Changed 2026-12-08: the user blocklist goes → the user blocklist stays (Options). Reason: user — every other blocker has one, and it has worked reliably in testing.)* Still open from the original finding: the popup shows PROTECTED on a category block page.

- [x] Finding (user, Safari, 2026-12-08): a category block page (`0-105.com`, malware) shows only *This site has been blocked by VI Safety* — `src/blockpage/blockpage.js` reads `?category=` only to decide whether to stay, never displays it; *Allow This Site* is offered as for the user blocklist. Include in the plan: name the threat (Malware / Phishing) and decide the allow action for threats.
- [x] Plan before code: block page names the category (`src/blockpage/`), allow action for threats, popup state on a category block page (`src/popup/popup.js`); AD-10 change note.
- [x] `[DECISION]` Scope proposal — **approved 2026-12-17 (user): 1A + 2 + 3 + 4** (Claude, 2026-12-08; user direction 2026-12-08: show why a site is blocked, no "continue" on the block page — only back; to continue, turn the popup's site toggle OFF). Code facts (read 2026-12-08): `?category=` already reaches the block page on all 4 targets (DNR redirect rules on Chrome / Edge / Firefox, B-22 fallback on Safari — no native app needed for this); `blockpage.js` never displays it; popup `GET_STATE` sets `isBlocked` from the user blocklist only (`service-worker.js` `GET_STATE`) → PROTECTED on a category block page; the allowlist rule outranks the category rules (`dynamic-rules.js` `ALLOW_PRIORITY`), so the site toggle OFF already lets the site through, but the block page re-checks only on load / `hashchange` / F5.
  1. Buttons — **A (recommended):** **Go Back** only, for category blocks and the user blocklist (one way to continue everywhere: the popup site toggle); no history (link opened in a new tab) → **Close Tab** via `tabs.getCurrent` + `tabs.remove` (no new permission, AD-13). **B:** Back only for threats, keep **Allow This Site** for the user blocklist.
  2. Name the threat: title + one line per category (Malware / Phishing) and *You blocked this site* for the user blocklist — text in `src/_locales/en/messages.json`.
  3. Block page leaves live: `blockpage.js` listens to `storage.onChanged` and reuses `shouldStayOnBlockPage` — site toggle OFF in the popup → the page goes to the site without a reload.
  4. Popup on a category block page: `GET_STATE` (both backgrounds) also reports the category → **BLOCKED · Malware** (red, like the blocklist state).
  - Files: `src/blockpage/blockpage.{html,css,js}`, `src/popup/popup.js`, `src/background/{service-worker,background.firefox}.js`, `src/shared/rules.js` (pure helper only if needed), `src/_locales/en/messages.json`; AD-10 change note; tests per changed message / pure helper.
- [x] Implement 1A + 2 + 3 + 4 (plan 2026-12-17) — code done 2026-12-17 (314 tests, coverage threshold met, lint 0 errors, format clean, 4 webpack builds, `web-ext lint` 0 errors); manual check **passed** (user 2026-12-31, all Verify steps, no bounce on the live leave):
  - `src/shared/rules.js` (pure): `blockReason(category)` → `'malware'` / `'phishing'` (remote-list category, AD-14), `'blocklist'` (no category), `'site'` (unknown category — the page is web-accessible, the query can be anything); `blockPageCategory(tabUrl, blockPageUrl, categories)` → the `?category=` of a block-page tab while that category is ON (same rule as `isSiteBlocked`), else `null`.
  - `src/_locales/en/messages.json`: `blockTitle_<reason>`, `blockDesc_<reason>`, `blockHint` (continue via the popup site toggle), `blockBtnBack`, `blockBtnClose`, `categoryName_malware`, `categoryName_phishing`.
  - `src/blockpage/blockpage.{html,css,js}`: **Allow This Site** and its `ALLOW_SITE` call removed; title / text / hint from `i18n.getMessage` by `blockReason`; **Go Back** when `history.length > 1`, else **Close Tab** (`tabs.getCurrent` + `tabs.remove`, no new permission — AD-13; `window.close()` if it fails); `storage.onChanged` → `leaveIfNoLongerBlocked` (live leave, no reload). Plain mode unchanged (no actions, no hint).
  - `src/background/{service-worker,background.firefox}.js`: `GET_STATE` adds `blockedCategory` (`blockPageCategory`).
  - `src/popup/popup.js`: `blockedCategory` → **Blocked · Malware** / **Phishing**, red like the blocklist state.
  - Tests: `rules.test.js` (`blockReason`, `blockPageCategory`); `service-worker.test.js`, `background.firefox.test.js` (`GET_STATE` `blockedCategory`: category ON → id, OFF → `null`, normal page → `null`).
  - Docs: AD-10 change note (actions, texts, live leave, popup); `CHANGELOG.md` [Unreleased].
  - Verify: `npm test`, `npm run lint`, `npm run format:check`, `npm run build:all`. Manual (Chrome + Safari, after reload): malware host (`0-105.com`) → *Malware site blocked* + text + hint, **Go Back** only; same link opened in a new tab → **Close Tab** closes it; popup **BLOCKED · MALWARE** (red); popup site toggle OFF → the block page goes to the site without F5; toggle ON + reload → block page again; user-blocklist host → *You blocked this site*; F5 on the block page stays.
- [x] B-26, B-27, B-28 — settings data loss (user 2026-12-31: one small bug-fix step); code done 2026-12-31; browser check QA-O1 (`docs/qa.md`) **passed** 2026-12-31 (Claude, automated: Chrome 159, Edge 159, Firefox 162; the pre-fix build fails it):
  - `src/shared/storage.js`: `getSettingsOrThrow` — a failed read throws `STORAGE_READ_ERROR` (`src/shared/constants.js`) instead of returning the defaults; `getSettings` stays fail-open for everything that only reads (AD-06).
  - `src/options/options.js`: `save(change)` computes every change from freshly read settings (B-26); the page shows its load error when the settings cannot be read.
  - `src/background/{service-worker,background.firefox}.js`: `onInstalled` merges the stored settings over the defaults on install as on update (B-27); `ALLOW_SITE` / `PROTECT_SITE` / `BLOCK_SITE` use `getSettingsOrThrow` (B-28).
  - Manual (Chrome, after `npm run build:all` and *Reload*): open Options → on another tab turn the popup site toggle OFF → back in Options, without F5, add `example.org` to the blocklist → the site from the popup is still on the allowlist.

Browser tests:

- [x] `docs/qa.md` — single owner of the browser checks (2026-12-31): checks per change, safety rules for malicious hosts, checklists, baseline. New *Verify* items name check IDs (`QA-B1`) instead of copying steps; results stay in `CHANGELOG.md`. The "9 checks" of the remote lists were not in `CHANGELOG.md` [0.5.1]; QA-R is written from AD-14.
- [x] Decided (user 2026-12-31): Playwright only, Chromium first — AD-16. *(Changed 2026-12-31: Playwright + Selenium recommended → Playwright only. Reason: one tool to maintain; Firefox stays a check by hand.)*
- [x] `npm run test:e2e` — 13 tests, workflow *Browser Tests*; `npm run verify` — all other gates; matching VS Code tasks (2026-12-31); covered checks: `docs/qa.md` §4 **Local**.

### [0.5.2] - 2026-12-08 — Popup Redesign: Per-Site Protection Toggle

#### Changed

- Popup (user design 2026-12-06): header **ACTIVE / INACTIVE** + master toggle; site row `LOCATION <host> PROTECTED / UNPROTECTED / BLOCKED` + site toggle (OFF → `ALLOW_SITE`, ON → new `PROTECT_SITE`); blue ON (`#2563EB` / `#60A5FA`), red OFF (`#DC2626` / `#F87171`); status bar and Allow / Block chips removed — no Block button (user: blocking whole sites stays in Options). Fixes the finding that **Allow** after **Block** could only be undone in Options. Files: `src/popup/popup.{html,css,js}`.
- New message `PROTECT_SITE` (`src/shared/constants.js`), handled in `service-worker.js` and `background.firefox.js`: host off the allowlist only, answers after the rules are applied (AD-05).
- Tests: `PROTECT_SITE` in `service-worker.test.js` (3) and `background.firefox.test.js` (2).
- `README.md` → Testing: new *Clean testing* section — clean build line and browser checklist (user, 2026-12-06, after a test with another blocker in Edge).
- `TODO.md`: new v0.5.3 *Threat-Only Block Page: Remove the User Blocklist* (user decision 2026-12-06, option A); Advanced Blocking → v0.5.4, Large Lists & Device Sync → v0.5.5.

#### Verification

- 2026-12-06 (VM, Node 22): `npm test` 9 suites, 275 passed; `npm run lint` 0 errors; `npm run format:check` clean; webpack build of all 4 targets; all 5 popup states rendered from the Chrome build (light + dark).
- 2026-12-06 (user, Windows): clean build (`README.md` → *Clean testing*), popup checks 1–6 of `TODO.md` v0.5.2 passed on Chrome, Edge and Firefox.
- 2026-12-08 (user, Safari 26 on macOS): check 7 — popup states 1–4 passed (light theme, B-21); no `Rule sync failed` during the toggles.

#### Plan and checks (moved from `TODO.md` 2026-12-31, wording unchanged)

> Finding (user, 2026-12-06, Chrome + Edge): the popup had only **Allow** / **Block** — **Allow** after **Block** put the site on the allowlist (nothing blocked, not even ads, AD-05 rule 1) and only Options could undo it. User design (screenshots 2026-12-06): master toggle with **ACTIVE / INACTIVE**, a site row `LOCATION <host> PROTECTED / UNPROTECTED` with its own toggle; blue when on, red when off.

- [x] (2026-12-06) `src/popup/popup.{html,css,js}`: header — title, **ACTIVE / INACTIVE** + master toggle (blue `#2563EB` / red `#DC2626`, label `#60A5FA` / `#F87171`); site row — `LOCATION`, host, **PROTECTED / UNPROTECTED / BLOCKED** + site toggle (OFF → `ALLOW_SITE`, ON → new `PROTECT_SITE`); counters unchanged; status bar and Allow / Block chips removed — no Block button in the popup (user 2026-12-06: blocking whole sites belongs to a possible future parental-control product; the blocklist stays in Options).
- [x] (2026-12-06) New message `PROTECT_SITE` (`src/shared/constants.js` `MSG`): takes the host off the allowlist only; both backgrounds (`service-worker.js`, `background.firefox.js`) answer after the rules are applied, like `ALLOW_SITE`.
- [x] (2026-12-06) Tests: `service-worker.test.js`, `background.firefox.test.js` — `PROTECT_SITE` removes the host (and its `www.` form) from the allowlist, leaves the blocklist, invalid host → `{ ok: false }`.
- [x] Block page unchanged: **Allow This Site** → popup shows UNPROTECTED → the site toggle returns it to normal.
- [ ] Verify — checks 1–6 **passed on Chrome, Edge and Firefox** (user, 2026-12-06); check 7 **passed on Safari** (user, 2026-12-08). Automated done 2026-12-06 (275 tests, lint, format, 4 builds; all 5 popup states rendered in headless Chrome, light + dark). Manual (user, after `npm run build:all`, reload the extension):
  - [x] 1. Normal site → **ACTIVE** + **PROTECTED** (blue), counter > 0 on `adblock.turtlecute.org` (Chrome / Edge / Firefox)
  - [x] 2. Site toggle OFF → **UNPROTECTED** (red), page reload → counter 0, *Allowed* +1
  - [x] 3. Site toggle ON → **PROTECTED**, page reload → counter ~79 again (the old trap is gone)
  - [x] 4. Master toggle OFF → **INACTIVE** + **UNPROTECTED** (red), site toggle locked; ON again → back to ACTIVE
  - [x] 5. Block page → **Allow This Site** → popup shows **UNPROTECTED** → toggle ON → block page again
  - [x] 6. `chrome://extensions` / `about:` page → host `—`, grey locked toggle
  - [x] 7. Safari (Mac): states 1–4 with the v0.4.1 build — **passed** (user 2026-12-08, Safari 26, light theme per B-21; no `Rule sync failed` during the toggles)

### [0.5.1] - 2026-12-06 — Remote Rule Updates & Rule-List Protection

#### Changed

- `[DECISION]` rule-list protection closed (user, option A, 2026-12-05): new AD-14 in `docs/architecture.md` (Not implemented), AD-14 row in the `AGENTS.md` ADR index; `TODO.md` v0.5.1 gained the remote list delivery `[DECISION]`.
- Release: `package.json` / `package-lock.json` `version` `0.4.3` → `0.5.1`; `TODO.md` v0.5.1 section removed, next sub-versions renumbered (v0.5.2 Popup Redesign, v0.5.3 Advanced Blocking, v0.5.4 Large Lists & Device Sync).
- Remote lists implemented (AD-14, 2026-12-06): new `src/shared/remote-lists.js`; `src/shared/dynamic-rules.js` `buildCategoryRules` (rules 10–13, blocklist rule builder shared); `src/shared/storage.js` `localGet` / `localSet`; `src/shared/constants.js` list URL, public key, alarm, `LOCAL_KEYS`, `REMOTE_LIST_CATEGORIES`, `BLOCK_PAGE_CATEGORY_PARAM`; `service-worker.js` / `background.firefox.js` alarm + startup check + serialized category sync; `alarms` permission in all 4 manifests (AD-13). Malware and Phishing toggles now block.
- Tooling (user, 2026-12-06, `6c4dd54`): CI step *Check formatting* (`npm run format:check`); `lint` / `format` / `format:check` also cover `tests/` (`format:check` also `scripts/`); VS Code recommended extensions, Firefox debug configuration, settings; POSIX-safe CR check in `.githooks/pre-commit`. Follow-up: `npm run format` on 17 files that failed the new check — formatting only; `AGENTS.md` lists the format command and adds it to the Definition of Done.
- EasyList / EasyPrivacy rulesets updated (user, 2026-12-06, `aabc96c`): 3,775 + 9,354 rules, 13,131 static rules; 13,635 generic cosmetic selectors (AD-11, AD-12 Status).
- B-18 fixed (2026-12-06, found by the user on Firefox): `isValidDomain` (`src/shared/remote-lists.js`) and `vi-safety-lists` `normaliseDomain` reject a last label of digits or `0x<hex>` (URL standard → IPv4); the live list had 2 such malware entries (`178.17.58.0x31`, `213.111.153.0x28`) and Firefox rejected the whole category update. Test `B-18` in `remote-lists.test.js` (`test.failing` → `test`). Firefox re-check **passed** (user 2026-12-06); B-18 → Closed Bugs Register.
- Block page (AD-10): `?category=<id>` and `isSiteBlocked` (`src/shared/rules.js`) — a reload of a category-blocked page stays instead of looping.
- Tests: new `tests/unit/remote-lists.test.js` (real WebCrypto); AD-14 cases in `service-worker.test.js`, `background.firefox.test.js`, `dynamic-rules.test.js`, `rules.test.js`, `storage.test.js`.
- Docs: AD-04, AD-05, AD-06 (first network request), AD-10, AD-13, AD-14 Status; `README.md` Blocking Strategy (also corrected: Firefox uses DNR, user rules are network-level).
- Remote list delivery decided (user, 1a 2a 3a 4a, 2026-12-05): AD-14 delivery details; `TODO.md` v0.5.1 implementation plan; new v0.6.0 *Free & Paid Tiers* `[DECISION]` (tentative). White-label ADR renumbered AD-14 → AD-15 (`TODO.md` v0.8.0, `docs/white-label.md`) — AD-14 is taken.

---

## v0.4.0 — Cross-Browser Packaging & CI 🔄 In Progress

### [0.4.3] - 2026-12-05 — Release Metadata

#### Changed

- Single version source (AD-01): `package.json` / `package-lock.json` `version` `1.0.0` → `0.4.1`; `webpack.config.js` writes it into every `dist/<target>/manifest.json`; the `version` field removed from `src/manifest/manifest.{chrome,edge,firefox,safari}.json`; `src/popup/popup.js` footer reads `runtime.getManifest().version`; `EXTENSION_VERSION` removed from `src/shared/constants.js`.
- `[DECISION]` root `public/` closed: everything stays under `src/` (AD-01 note, 2026-12-05). White-label branding planned as milestone v0.8.0 (`TODO.md`); design notes in new `docs/white-label.md`.
- `COINMINER_USAGE_DETECTED` (`web-ext lint`, user option A 2026-12-05): documented as a known false positive (AD-11) with an AMO reviewer note in `README.md`; no rule change.
- Permissions (AD-13, new ADR, user option A 2026-12-05): removed `notifications` (all 4 manifests), `declarativeNetRequestWithHostAccess` (chrome, edge, safari), `activeTab` (firefox) — no code uses them.
- Manifest placeholders (user values 2026-12-05): `author` `ViTec` and `homepage_url` `https://github.com/Nedja995/vi-safety-extension` in all 4 manifests (edge / safari gained `homepage_url`); Firefox `gecko.id` `vi-safety@yourorg.com` → `vi-safety@vitec`.
- Removed the unused lifetime counter `vi_block_count` (AD-05): `STORAGE_KEYS.BLOCK_COUNT` and its default (`src/shared/constants.js`), `blockCount` in `GET_STATE` / `GET_STATS` (`service-worker.js`, `background.firefox.js`), the popup fallback (`popup.js`).
- `src/options/options.js`: category rows built with DOM calls (`createCategoryRow()`), list resets with `replaceChildren()` — no `innerHTML` left; clears the `web-ext lint` `UNSAFE_VAR_ASSIGNMENT` warning.
- `src/manifest/manifest.firefox.json`: `gecko.data_collection_permissions` `{ "required": ["none"] }` (AD-06) — required for new AMO submissions; clears the `web-ext lint` `MISSING_DATA_COLLECTION_PERMISSIONS` warning.
- Toolchain (AD-08, user 2026-12-05): `@babel/core` / `@babel/preset-env` `^7.24.0` → `^8.1.5`, `babel-loader` `^9.1.3` → `^10.1.1`; `engines` node `>=20` → `>=22`, npm `>=9` → `>=10.5.1`.

#### Verification

- 2026-12-05 (VM, Node 22): `npm test` 8 suites, 191 passed; `npm run lint` 0 errors, 2 warnings; webpack build of all 4 targets (to `/tmp`) → each `manifest.json` `version` `0.4.1`; `web-ext lint` (Firefox) 0 errors.
- 2026-12-05 (user, Windows): tested after the Babel 8 upgrade — works.
- Manual checks (user, Chrome + Firefox, 2026-12-05) **passed**: popup footer `v0.4.1`; Firefox loads with `data_collection_permissions` and the new ID `vi-safety@vitec`; Options page category toggles and lists; popup page count, blocking and block page after the AD-13 permission cut. Commits `6ca379b`, `83fb409`, `74bd889`, `2f45b85`, `b468a7a`, `c0b871a`.
- Release: `package.json` / `package-lock.json` `version` `0.4.1` → `0.4.3` (user left the choice, 2026-12-05).

### [0.4.2] - 2026-12-05 — CI Pipeline & Automated Linting

#### Changed

- `TODO.md`: the *Later* sections became v0.5.x sub-versions (user 2026-12-05) — v0.5.1 Remote Rule Updates & Rule-List Protection (former v0.5.0 content), v0.5.2 Advanced Blocking, v0.5.3 Large Lists & Device Sync; milestone v0.5.0 renamed *Rule Updates, Advanced Blocking & Device Sync*.

#### Verification

- `.github/workflows/ci.yml` verified on GitHub Actions 2026-12-05 (run 47545060863, `f7aea9a`): Lint & Test (Node 22.x, 24.x), Build (chrome, edge, firefox, safari), Firefox AMO Lint — all green; no workflow change needed.

### [Unreleased] — v0.4.1 Firefox MV2 & Safari MV3 Target Parity

#### Changed

- Rename to **ViGuard** + new icon (user 2026-12-08, `TODO.md` v0.4.1): store name `ViGuard — Ad, Tracker & Malware Blocker`, new `short_name` `ViGuard` (`extensionShortName`, all 4 manifests); description = the user's target store text (lists features not implemented yet — pre-publish check in `TODO.md` v0.4.1); popup, Options, block page, overlay and `EXTENSION_NAME` say ViGuard; log prefix `[ViGuard]`; Firefox `gecko.id` `vi-safety@vitec` → `viguardext@vitec.com`; `package.json` name `viguard-extension`, zips `viguard-<target>-<version>.zip`; new shield-V icon (`src/assets/icons/icon.svg` + PNGs). Kept: repository, `homepage_url`, `vi-safety-lists`, `vi_*` storage keys, `vi-` CSS / IDs. Docs: `README.md` (converter `--app-name ViGuard --bundle-identifier com.vitec.viguardext`), `AGENTS.md` §1, `docs/white-label.md`, `THIRD_PARTY_NOTICES.md`. Verification: VM 298 tests, lint 0 errors, format clean, 4 webpack builds, `web-ext lint` 0 errors.
- Safari converted app (user 2026-12-08): built and run from Xcode (`com.vitec.viguardext`); name, icon, block page (malware list and user blocklist), badge counter and live dark / light popup checked. Safari API check: `TODO.md` v0.4.1.
- Safari subresource redirects (probe 2026-12-08, user): `block` works, `extensionPath` / `regexSubstitution` redirects of scripts are not applied, `redirect.url` to an extension page is rejected; `main_frame` redirects (block page) work. Decided option A (user): the 8 `extensionPath` list rules stay — accepted leak on Safari (`TODO.md` v0.4.1).
- Larger toolbar icons (user 2026-12-08): `scripts/generate-icons.js` trims the transparent padding for 16 and 32 px (`sharp` `trim()` at density 384, then `contain`) — the shield now fills the square (16 px: 12×14 → 14×16 px); 48 and 128 px unchanged. PNGs regenerated.
- `src/manifest/manifest.safari.json`: placeholder `"key": "YOUR_SAFARI_PUBLIC_KEY_HERE"` removed (user 2026-12-08) — `key` is Chrome's unpacked-ID field; Safari identifies the extension by bundle ID + Team ID, Xcode makes no such key. `README.md` Safari note corrected.
- B-23 diagnostics (user 2026-12-08): `src/background/service-worker.js` logs `Rule sync failed`, `Category sync failed` and `Message error` with the error text in the first `console.error` argument (error object second) — Safari's *Errors for "VI Safety"* list showed only `[VI Safety] Rule sync failed:` with no cause. Test: the fail-open rule-sync test in `service-worker.test.js` expects the text. `background.firefox.js` unchanged.

#### Fixed

- B-19 parity (Firefox, user decision 2026-12-08): `background.firefox.js` ran `applyRules` unqueued and category syncs on a separate `categorySync` chain — a click's sync, its `storage.onChanged` re-sync and a category sync could overlap and finish out of order. New pure `src/shared/serial-queue.js` (`createSerialQueue`); both backgrounds create one `enqueueRuleSync` queue for user and category syncs (`service-worker.js` behaviour unchanged). AD-05 Firefox Status change note; `AGENTS.md` §2 lists the file. Tests: `serial-queue.test.js` (4), `background.firefox.test.js` `B-19: …` (2; both fail on the pre-fix code — 2 DNR calls in flight). Verification: VM (Node 22) 304 tests, coverage threshold met, lint 0 errors (2 old warnings), format clean, 4 webpack builds, `web-ext lint` 0 errors (1 known AD-11 warning). Firefox manual check: `TODO.md` v0.4.1.
- B-24 (`6a61083`, option A — user 2026-12-08): on Safari a phishing page could load unprotected — `src/content/content.js` gave up when `GET_STATE` failed while a cold worker was still loading the category lists (~1 s, B-24 probe). The content script now retries `GET_STATE` through the new pure `retryAsync` (`src/shared/retry.js`; 4 attempts, 500 ms apart) and still fails open after the last one (AD-06 Status). `AGENTS.md` §2 lists `retry.js` and the missing `remote-lists.js`. Tests: `tests/unit/retry.test.js` (8). Verification: VM (Node 22) 298 tests, lint 0 errors, format clean, Safari webpack build; Safari cold-worker check **passed** (user 2026-12-08). B-24 → Closed Bugs Register.
- B-21 fixed (user 2026-12-08): `src/popup/popup.css` declares `:root { color-scheme: light dark; }` inside an `@supports` block that only Safari matches — the popup now follows the macOS appearance, live while open (user: Safari temporary extension and converted app, Edge on macOS). *(Changed 2026-12-08: closed as a Safari limitation, no code change → fixed by the `color-scheme` rule. Reason: the user's fix.)*
- B-21 closed as a Safari limitation (option B — user 2026-12-08): the Safari popup renders the light theme because Safari reports `prefers-color-scheme: light` to it with macOS on Dark (probe 2026-12-08); no code change. Re-check in the Xcode-converted app (`TODO.md` v0.4.1); follow-up `TODO.md` *Popup Theme Setting*. B-21 → Closed Bugs Register; handoff Do-Not-Raise.
- B-20 (code 2026-12-08, option A — user): Safari's popup *Blocked on this page* stayed 0 — `getMatchedRules({ tabId })` rejects (*`activeTab` permission has not been granted*) even with site access granted, while the browser fills the badge (probe 2026-12-08: badge text `"78"` on `adblock.turtlecute.org`). `src/popup/popup.js` `renderPageBlockCount` now falls back to `action.getBadgeText({ tabId })`, parsed by the new pure `parseBadgeCount` (`src/shared/dynamic-rules.js`); anything but a plain number keeps the old display and warning. No permission change (AD-13). Tests `dynamic-rules.test.js` `parseBadgeCount (B-20)` (3). Commit `943ae6f`; Safari check **passed** (user 2026-12-08). B-20 → Closed Bugs Register.
- B-23 (code 2026-12-08, option A — user): Safari failed `updateEnabledRulesets` (*Failed to apply rules*) when a click's user-rule sync overlapped a category sync — confirmed by a console probe (together → fail, alone → ok). `service-worker.js`: `enqueueRuleSync` — one queue for `applyRules` and `applyCategoryRules` (replaces `userRuleSync` / `categorySync`); a click can wait for a running category sync (AD-14 change note). Test `service-worker.test.js` `B-23: …` (fails with two queues: 2 calls in flight). Safari manual check **failed** (user 2026-12-08, rare) — not fully fixed, `TODO.md` B-23. Closed 2026-12-08 (option A, user): not reproduced in the converted app — stress test with category toggles, list edits and fast popup clicks left the background console empty; the diagnostics log the cause if it returns. B-23 → Closed Bugs Register.
- B-22 (code 2026-12-08, option A — user): Safari rejects the Malware / Phishing category rules (~40k domains in total across dynamic rules; the lists hold ~305k). `service-worker.js` now falls back to a page check when the update throws **or** the rules are missing when read back (`getDynamicRules` — Safari accepted the real category rules without error and stored none, user 2026-12-08): the failure is logged, rules 10–13 removed, `vi_category_fallback` set in `storage.local` (`src/shared/constants.js` `LOCAL_KEYS.CATEGORY_FALLBACK`); `GET_STATE` answers a content script with `redirect` to the block page for a listed page (`listedCategory`, `src/shared/rules.js`); `content.js` follows it. Tests: `rules.test.js` `B-22: listedCategory` (5), `service-worker.test.js` `B-22: …` (5; 3 of the first 4 fail on the pre-fix worker). Safari manual check **passed** (user 2026-12-08, `example.org` temporarily in the stored phishing list); real host `0-105.com` also passed. B-22 → Closed Bugs Register.
- B-19 (`2b87320`, user 2026-12-07, Safari 26): `service-worker.js` `applyRules` is serialized through a `userRuleSync` promise queue (one sync = `syncUserRules`), the same pattern as `applyCategoryRules` / `categorySync`. A popup site toggle wrote storage and ran `applyRules`, and `storage.onChanged` ran it a second time; Safari executed the overlapping `updateDynamicRules` calls out of order and rejected rule 1 as a duplicate id. Test `Safari regression: overlapping syncs never call updateDynamicRules concurrently` (`service-worker.test.js`) — fails on the pre-fix code (2 calls in flight), passes now. Manual (user 2026-12-07): Safari blocks ads, toolbar badge 79 on `adblock.turtlecute.org`; Edge re-check passed. `background.firefox.js` keeps the unqueued `applyRules` (`TODO.md` v0.4.1). B-19 → Closed Bugs Register.
- B-17 (code): Firefox skipped 8 list rules that redirect to a `data:` URL; `scripts/build-rules.js` (`packageDataRedirects`) now writes the targets to `src/rules/redirect/` (empty MP4, empty script) and the rules use `extensionPath`; `rules/redirect/*` web-accessible in all four manifests. Rulesets regenerated (lists 202612051632). Manual re-check **passed** on Firefox 2026-12-05 (no warnings); B-17 → Closed Bugs Register.
- B-16 (code): on the block page `GET_STATE` returned the extension id as the host, so the popup showed it and **Allow** saved it; both backgrounds now use `tabHost` (`src/shared/rules.js`), which reads the blocked site from the block page fragment. Affected Chrome / Edge too.
- B-15 (code): `scripts/build-rules.js` removes the Chrome-only resource types `webbundle` / `webtransport` (`removeChromeOnlyResourceTypes`); Firefox skipped 124 rules that named them. Rulesets regenerated (lists 202612051557). Guarding test `B-15: no rule names a Chrome-only resource type …` checks the shipped files.
- B-12 (code, superseded the same day by the DNR switch below — the redirect now comes from DNR rule 3): `src/background/background.firefox.js` redirects a blocklisted `main_frame` to the block page (`blockpage.html#<url>`) when *Show block warning page* is ON and to the plain block page (`blockpage.html?plain#<url>`, no actions) when OFF — `cancel` left the old page on screen (`[DECISION]` option B, user 2026-12-05); `shouldStayOnBlockPage` (`src/shared/rules.js`) keeps either page on reload only while the site would still be redirected to that mode; `webpack.config.js` builds the block page for every target; `manifest.firefox.json` lists it in `web_accessible_resources` (AD-10). Guarding tests switched to `test(...)`; manual Firefox re-test **passed** (user 2026-12-05). B-12 → Closed Bugs Register.

#### Changed

- Firefox element hiding (AD-12): `background.firefox.js` answers `INJECT_COSMETIC` with a user-origin `tabs.insertCSS` (same decision as the service worker). Manual check **passed** on Firefox 2026-12-05 (`adblock.turtlecute.org`).
- Firefox uses `declarativeNetRequest` in MV2 (AD-05, user decision 2026-12-05): `manifest.firefox.json` declares the EasyList / EasyPrivacy / `block_rules` static rulesets, `declarativeNetRequestWithHostAccess` instead of `webRequestBlocking`, `strict_min_version` 109 → 128; `background.firefox.js` syncs rulesets and user rules like `service-worker.js` (`webRequest` blocking removed); `buildUserRules` option `plainBlockPageUrl` (warnings OFF → plain block page instead of `block`, B-12).
- Firefox popup: *Blocked on this page (approx.)* from `TabBlockCounter` (`src/shared/request-counter.js`, new) fed by non-blocking `webRequest` listeners — requests aborted with `NS_ERROR_ABORT` before sending; `GET_STATE` → `pageBlockCount` (user decision C1, 2026-12-05); toolbar badge with the same number (`browserAction.setBadgeText`). Manual check 2026-12-05 **passed** (user, Firefox 161 and Chrome): 78 counted vs. 79 reported by `adblock.turtlecute.org`, badge, allowlist, toggle, block page in both modes. B-15 / B-16 → Closed Bugs Register.
- `scripts/build.js`: fails before webpack when a generated rule file (`easylist.json`, `easyprivacy.json`, `cosmetic.json`, `block_rules.json`) is missing, with the hint `npm run rules:update` (AD-11).
- `.vscode/tasks.json`: tasks *Rules: Update filter lists* and *Build: All Targets (update filter lists first)*.
- `README.md`: Project Structure (block page, shared modules, generated rule files, `build-rules.js`, `LICENSE`, `THIRD_PARTY_NOTICES.md`), *Updating the filter lists* under Building, filter-list tasks under VSCode Workflow, clone URL.

#### Plan and checks (moved from `TODO.md` 2026-12-31, wording unchanged)

> The B-19 parity item still says the Firefox check is open; it passed later (user 2026-12-08).

- [x] Fix B-12: Firefox redirects a blocked page to an extension block page instead of cancelling the request (code + unit test 2026-12-05).
- [x] Test Firefox MV2 build (`npm run build:firefox`) with `web-ext` (`webextension-polyfill` swap) — done 2026-12-05: user ran it with `npm run fx:run` (Firefox 161; blocking, block page, counter, badge, element hiding, allow / block all work); `web-ext lint` 0 errors locally and in CI. *(Changed 2026-12-05: "`webRequest.onBeforeRequest` blocking" → DNR — Firefox moved to DNR, AD-05.)*
- [x] Firefox applies no ad / tracker rules — only the user blocklist on `main_frame` (finding 2026-12-05). Checked 2026-12-05 (MDN BCD, Mozilla add-ons blog): `declarativeNetRequest` and the `declarative_net_request` key work in MV2 from Firefox 113 (`updateDynamicRules`, `updateEnabledRulesets`, redirect, header rules); `getMatchedRules` and `setExtensionActionOptions` are **not** supported; a rule with unknown properties is dropped before Firefox 128. Manifest `strict_min_version` is 109.
  - [x] Decided 2026-12-05 (user): option A — DNR static + dynamic rules on Firefox MV2, minimum Firefox 128 (AD-05 change note).
  - [x] Implemented 2026-12-05: DNR on Firefox (AD-05) and the page counter estimate (option C1, user decision 2026-12-05).
  - [x] Decided 2026-12-05 (user): B-17 option A — `rules:update` writes `data:` redirect targets to `src/rules/redirect/`, rules use `extensionPath`, files web-accessible in all manifests.
  - [x] Manual check (Firefox ≥ 128, `npm run fx:run`): extension loads without rule errors (Browser Console); ad / tracker requests blocked on `adblock.turtlecute.org`; popup shows *Blocked on this page (approx.)* > 0 (**passed** 2026-12-05: 78 vs. 79) and it resets on a new page; toolbar badge shows the same number; no `webbundle` warnings on `about:debugging` (B-15); allowlisted site → nothing blocked; toggle OFF → nothing blocked; blocklisted site → block page (warnings ON) / plain block page (OFF). — **passed** 2026-12-05 (user, Firefox 161 and Chrome), 8 redirect rules fixed by B-17 (re-check passed 2026-12-05).
- [x] Firefox element hiding (AD-12): `tabs.insertCSS` with `cssOrigin: 'user'` in `background.firefox.js` (2026-12-05).
  - [x] Manual check (Firefox): ad elements hidden on `adblock.turtlecute.org` / a news site; allowlisted site and toggle OFF (next page load) show them. — **passed** 2026-12-05 (user: ad boxes hidden on `adblock.turtlecute.org`).
- [x] B-19 fixed 2026-12-07 (`2b87320`): Safari rule-sync race — `CHANGELOG.md` v0.4.1.
- [x] B-22 fix — Safari check **passed** 2026-12-08; real host also passed (user 2026-12-08: `0-105.com` from the Tempest malware list → VI Safety block page) (user: `example.org` in the stored phishing list → block page, warnings / Phishing toggles behave as expected; one fallback warning per category sync). Code done 2026-12-08 (286 tests, lint 0 errors, format clean, Safari webpack build in the VM); Safari manual check passed (above). Option A decided 2026-12-08 (user: keep it minimal and functional; native Safari content blockers later, not now). Plan:
  - `src/shared/constants.js`: `LOCAL_KEYS.CATEGORY_FALLBACK` — `true` while the browser rejects the category rules.
  - `src/shared/rules.js`: pure `listedCategory(pageUrl, lists, categories)` — first category that is ON whose domain `Set` holds the page host or a parent domain (label boundary, like `requestDomains` / AD-09; `www.` not stripped).
  - `src/background/service-worker.js`: `syncCategoryRules` — on rejection log a warning, remove the category rules, store the fallback flag (cleared on success). `GET_STATE` from a content script: while the flag is set and protection is ON, look the page up in `Set`s built once per worker start; a listed, not allowlisted page gets `redirect` = block page (`?category=<id>`, plus `plain` when warnings are OFF) `#<url>`.
  - `src/content/content.js`: `redirect` in the `GET_STATE` answer → `location.replace(redirect)`. Main frame only; no subresource blocking (accepted trade-off).
  - `background.firefox.js` unchanged — Firefox loads the category rules.
  - Tests: `rules.test.js` (`listedCategory`); `service-worker.test.js` `B-22: …` (rejection → flag + warning + no category rules; `GET_STATE` → `redirect`; allowlisted / category OFF → none; success clears the flag) — checked to fail on the pre-fix code.
  - Finding 2026-12-08 (user, Safari): the real category update resolves without error and `getDynamicRules()` returns none → `syncCategoryRules` also reads the rules back; a missing rule counts as rejected. `phishing-test.vi-safety.example` cannot test the fallback — it has no DNS record, so no page loads and the content script never runs; test with a resolving host added to the stored list from the background console (`example.org`, removed afterwards).
  - Safari 2026-12-08 (user): the fallback warning (*category rules were not kept by the browser*) appears and `vi_category_fallback` is `true` — detection confirmed; block page check pending.
  - Verify: `npm test`, `npm run lint`, `npm run format:check`, `npm run build:safari`; manual Safari: background console shows the fallback warning; `https://example.org` (temporarily in the stored phishing list) → block page with `category=phishing`, F5 stays; warnings OFF → plain block page; Phishing OFF → no block; site allowlisted → no block; Chrome / Edge unchanged (category rules load, no fallback warning).
- [x] B-23 — closed 2026-12-08 as not reproduced in the converted app (user stress test, option A); shared queue `e6da9c2`, diagnostics `1afc56d` — `CHANGELOG.md` v0.4.1.
- [x] B-24 fix — `6a61083`; Safari cold-worker check **passed** (user 2026-12-08) — `CHANGELOG.md` v0.4.1. Option A decided 2026-12-08 (user): the content script retries `GET_STATE` instead of giving up. Plan: `src/shared/retry.js` (new, pure) — `retryAsync(fn, { attempts, delayMs })`: calls `fn` until it resolves, at most `attempts` times, waiting `delayMs` between tries, rethrows the last error; `src/content/content.js` — `GET_STATE` via `retryAsync` (4 attempts, 500 ms), still fail-open after the last one. `AGENTS.md` §2 tree lists the new file and `remote-lists.js` (done). Tests: `tests/unit/retry.test.js`. Verify: `npm test`, `npm run lint`, `npm run format:check`, `npm run build:safari`; manual Safari: cold worker (wait ≥ 1 min idle) → a host from the stored phishing list → block page after ~1–2 s. Option B (IndexedDB lookup) → v0.5.5.
- [x] B-19 parity — code done 2026-12-08 (304 tests, lint 0 errors, format clean, 4 builds; both `B-19` tests fail on the pre-fix code); **Firefox manual check open** (Verify below). Decided 2026-12-08 (user): one shared queue in `src/shared/`, used by both backgrounds; generic name (any browser may need it). Was: `background.firefox.js` `applyRules` has the same unqueued pattern (message handler + `storage.onChanged`). Parked until the Safari bugs are fixed (user 2026-12-07).
  - Finding (code, 2026-12-08): `background.firefox.js` `applyRules` is unqueued (message handlers + `storage.onChanged`), and `applyCategoryRules` has its own `categorySync` chain → user and category syncs can overlap; AD-14 already states both backgrounds share one queue (doc ahead of code). No failure observed on Firefox.
  - `src/shared/serial-queue.js` (new, pure): `createSerialQueue()` → `enqueue(task)`: runs each task after every earlier one has finished; an earlier rejection does not block the next task; the caller gets its own task's rejection.
  - `src/background/service-worker.js`: local `ruleSync` / `enqueueRuleSync` → `const enqueueRuleSync = createSerialQueue()`; behaviour unchanged (existing overlap and B-23 tests stay green).
  - `src/background/background.firefox.js`: `categorySync` removed; `applyRules` and `applyCategoryRules` both via `enqueueRuleSync = createSerialQueue()`; comment updated (a click can wait for a running category sync, like MV3).
  - Tests: `tests/unit/serial-queue.test.js` (strict order, never two in flight; rejection reaches its caller; a task after a failure still runs); `tests/unit/background.firefox.test.js` `B-19: overlapping user-rule syncs never call updateDynamicRules concurrently`, `B-19: a click during a running category sync never overlaps it` — `test.failing` first, checked to fail after the fix, switched to `test`.
  - Docs: `AGENTS.md` §2 (tree + `src/shared/` file list), AD-05 Firefox Status line (change note), `CHANGELOG.md` [Unreleased] v0.4.1.
  - Verify: `npm test`, `npm run lint`, `npm run format:check`, `npm run build:all`; manual Firefox (`npm run fx:run`): toggle a category in Options (starts a category sync), then at once the site / master toggle in the popup → no `Rule sync failed` in the Browser Console, final rules match the toggles.
- [x] Safari bugs first (user 2026-12-07; `docs/macos_bugs/macos_bugs.md`) — B-20, B-21, B-22, B-24 closed (`CHANGELOG.md` v0.4.1); B-23 has its own item (2026-12-08).
- [x] Verify Safari APIs (AD-05, AD-10) — user, Safari 26 converted app, 2026-12-08: badge (`setExtensionActionOptions`) works (popup *Blocked on this page* 2 = badge 2); `getMatchedRules` rejects (*`activeTab` not granted*) → badge fallback (B-20); `regexSubstitution` redirect works (user blocklist host → block page; Safari's address bar does not show the `blockpage.html#<url>` address); subresource redirects do **not** work — probe 2026-12-08 (user, background console, dynamic test rules 9001–9003 on `example.org` scripts from `example.com`): `block` → blocked (*Content blocker prevented … from loading*); `extensionPath` and `regexSubstitution` → not applied, the original request loads (404 from the server); `redirect.url` to the extension page is rejected (*`redirect` specified a non-HTTP `url`*). `main_frame` `regexSubstitution` (block page) works. Effect: the 8 `extensionPath` list rules (B-17) let their requests through on Safari → `[DECISION]` below. Known limits (MDN BCD research 2026-12-05): `initiatorDomains` / `excludedInitiatorDomains` need Safari 26 (older Safari may over-block 971 / 161 list rules); the `responseHeaders` condition is unsupported (9 list rules).
- [x] Rename to **ViGuard** + new icon (user 2026-12-08, before the Xcode conversion) — `522ee4b`; manual check **passed** (user 2026-12-08, Safari converted app). Store name `ViGuard — Ad, Tracker & Malware Blocker`, short name `ViGuard`; publisher stays ViTec; Safari bundle id `com.vitec.viguardext`. Plan:
  - `src/_locales/en/messages.json`: `extensionName` → store name; new `extensionShortName` `ViGuard`; `popupTitle` and the block text → `ViGuard`; `extensionDescription` → the user's target text (decided 2026-12-08: not published yet). Store-description check before the first submission: *Publishing — Store Release*.
  - `src/manifest/manifest.{chrome,edge,firefox,safari}.json`: add `"short_name": "__MSG_extensionShortName__"`; Firefox `gecko.id` → `viguardext@vitec.com` (user 2026-12-08, option A; not on AMO yet).
  - User-visible text → `ViGuard`: `src/popup/popup.html`, `src/options/options.html`, `src/blockpage/blockpage.html`, `src/content/content.js` (overlay text); `src/shared/constants.js` `EXTENSION_NAME`.
  - Log prefix `[VI Safety]` → `[ViGuard]`: `src/background/{service-worker,background.firefox}.js`, `src/popup/popup.js`, `src/options/options.js`, `src/shared/{storage,browser-polyfill}.js`; tests that assert it (`service-worker.test.js`).
  - `package.json` / `package-lock.json` `name` → `viguard-extension`; `scripts/package.js` zip → `viguard-<target>-<version>.zip`; file-header comments (CSS, configs).
  - Kept (no migration / no repo rename, user 2026-12-08): repository and `homepage_url`, `vi-safety-lists` URL, `vi_*` storage keys, `vi-` CSS / element IDs.
  - Icon: user's SVG (made with Google AI Studio; user 2026-12-08: no attribution needed) → `src/assets/icons/icon.svg` (replaces the SVG Repo shield), PNGs via `npm run icons` (generated in the cloud container 2026-12-08 — `sharp` has no linux-arm64 build in the VM).
  - Docs: `README.md` (name, converter `--bundle-identifier com.vitec.viguardext`, `--app-name ViGuard`), `AGENTS.md` §1, `docs/future/draft_white-label.md` default brand values; AD-01 unaffected.
  - Verify: `npm test`, `npm run lint`, `npm run format:check`, `npm run build:all`; manual: toolbar / popup / Options / block page show ViGuard and the new icon in Chrome and Safari.
- [x] Larger toolbar icons (user 2026-12-08, before release) — `9ba3851` (16 px: shield 12×14 → 14×16 px; 32 px: 24×28 → 28×32 px; 48 / 128 unchanged); toolbar check **passed** (user 2026-12-08). `icon-16.png` and `icon-32.png` show the shield with the SVG's padding, so it looks small in the toolbar. Plan: `scripts/generate-icons.js` — sizes 16 and 32 trim the transparent border (`sharp` `trim()`) and fit the shield to the full square; 48 and 128 keep the padding (store / extensions-page icons). One source SVG stays. Verify: `npm run icons`, preview of all 4 PNGs, toolbar in Chrome and Safari.
- [x] Decided 2026-12-08 (user): option A — keep the 8 `extensionPath` rules as they are; Safari lets their requests through (accepted, site-specific). Safari ignores subresource redirects (probe 2026-12-08, Verify Safari APIs above): the 8 `extensionPath` list rules (7 EasyList ad videos → empty `.mp4`, 1 EasyPrivacy script on `voici.fr` → empty `.js`) let the request through on Safari. Options: A — keep (8 site-specific rules; small leak); B — Safari build only: turn the 8 `redirect` rules into `block` (webpack copy transform or `scripts/build-rules.js` per target; may break the page the stub protected); C — B for scripts only, keep the video ones. Not scheduled.
- [x] Safari build and Xcode conversion — user 2026-12-08: `xcrun safari-web-extension-converter dist/safari --project-location ./safari-app --app-name "ViGuard" --bundle-identifier com.vitec.viguardext --swift` (`README.md`); converter warns `type` (background `module` — the webpack bundle is a plain script, no effect) and `open_in_tab` (ignored; `openOptionsPage` still opens Options). Converted app built and run from Xcode: ViGuard name and icon, real malware host → block page, user blocklist → block page (DNR redirect), popup follows the macOS appearance live (B-21 fix).

---

## v0.3.0 — Block Overlay, Dynamic Rules & Benchmarks ✅ Completed

### [0.3.2] - 2026-12-05 — Cosmetic Hiding & Adblock Benchmark Tuning

#### Verification

- Manual checks (user, Chrome / Edge) **passed**: EasyList / EasyPrivacy blocking (79 blocked on `adblock.turtlecute.org`), element hiding, allowlist, AdBlock Tester and Can You Block It. Headless Chrome: rulesets, priorities, element hiding, overlay. Commits `f7a6fca`, `06ba4d8`, `9ff2940`.

#### Added

- EasyList / EasyPrivacy static rulesets (AD-11): `scripts/build-rules.js` (`npm run rules:update`) converts the lists with `@eyeo/webext-ad-filtering-solution` (devDependency), merges `||domain^` filters into `requestDomains` rules (lists 202612051259: 109,212 → 13,128 rules) and writes `src/rules/easylist.json`, `src/rules/easyprivacy.json`; rulesets in the Chrome / Edge / Safari manifests; master toggle switches all static rulesets (`STATIC_RULESET_IDS`). Tests: `tests/unit/build-rules.test.js`.
- Element hiding (AD-12): `scripts/build-rules.js` writes `src/rules/cosmetic.json` (13,637 generic selectors, 7,774 sites); `content.js` asks the background (`INJECT_COSMETIC`), which inserts a user stylesheet with `buildCosmeticCss` (`src/shared/cosmetic.js`) unless protection is OFF, the site is allowlisted or the page is not http(s). Tests: `tests/unit/cosmetic.test.js`, `parseCosmeticFilters` in `build-rules.test.js`, AD-12 cases in `service-worker.test.js`. The planned `src/utils/dom-utils.js` is not needed (AD-02 change note).
- `TODO.md` Later — Advanced Blocking: streaming-site ads, more lists, fingerprinting protection (user goal 2026-12-05).
- `LICENSE` (MIT © 2026 ViTec), `THIRD_PARTY_NOTICES.md` (EasyList / EasyPrivacy, CC BY-SA 3.0), `.prettierignore` (generated rule files), `package.json` `license` and `rules:update`; `README.md` License section.

#### Changed

- `src/rules/block_rules.json`: example rule 3 (`*adblock-tester.com*`, page + frame) removed by the user — it blocked the benchmark site itself; 2 example rules left.
- `src/content/content.js`: block overlay built with `createElement` / `textContent` instead of `innerHTML` (`escapeHtml` removed); buttons wired by reference, not by id. AdBlock Tester / Can You Block It checks passed (user 2026-12-05).
- AD-05: user rule priorities allowlist 2 → 20,000, blocklist 1 → 10,000 (above EasyList's 1000–2010); `countBlockedRequests` skips non-blocking list rules (ids ≥ `NON_BLOCKING_RULE_ID_MIN`).
- `webpack.config.js`: bundle-size hints ignore `rules/` (static rule files).

### [0.3.1] - 2026-12-05 — Block Warning Overlay & Dynamic Rule Sync

#### Verification

- Manual checks (user, Chrome / Edge): user-list rules, block page, B-08, B-09 **passed**. Warning setting (redirect / block, F5 on the block page): verified end-to-end in headless Chrome; user re-check after the F5 fix not reported. Commits `1f3a261`, `10e304f`, `8eff1fa`, `0db126f`, `f245aa5`.

#### Fixed

- B-05: `GET_STATE` now answers for the tab that sent the message (`sender.tab`); only the popup, which has no `sender.tab`, gets the active tab — `src/background/service-worker.js`, `src/background/background.firefox.js`.

- B-08: the master toggle now also switches the static ruleset (`updateEnabledRulesets`, `STATIC_RULESET_ID` in `src/shared/constants.js`); after an extension update a stored OFF is re-applied, because Chrome resets the enabled rulesets to the manifest — `src/background/service-worker.js`.

- B-09: MV3 block counter (redefined 2026-12-05, user: ads / trackers per page) — toolbar badge via `setExtensionActionOptions` (`service-worker.js`, install / update); popup *Blocked on this page* from `getMatchedRules` for the current tab, counted by `countBlockedRequests` (`src/shared/dynamic-rules.js`, skips allowlist matches). Firefox keeps the stored count.

#### Added

- MV3 user lists at network level (AD-05 rules 1–2): allowlist → `allowAllRequests` above the static ruleset, blocklist domains → `block` for every resource type except `main_frame`. New `src/shared/dynamic-rules.js` (`buildUserRules`, `toRequestDomains`); `service-worker.js` re-applies the rules on every `storage.onChanged` of the toggle or a list and on extension update, so Options edits apply too. Options **Reset** now also re-enables the static ruleset (gap in the first B-08 fix). Tests: `tests/unit/dynamic-rules.test.js`, AD-05 cases in `service-worker.test.js`.
- MV3 block page `src/blockpage/` (AD-10): **Go Back** / **Allow This Site**; the original URL comes from the fragment via `parseBlockedUrl` (`src/shared/rules.js`, http(s) only), re-read on `hashchange` so the page always matches its URL. Built for Chrome / Edge / Safari only (`webpack.config.js`), listed in their `web_accessible_resources`. Not yet a redirect target (AD-05 rule 3).
- *"Show block warning page"* setting (AD-05 rule 3): a blocklisted page is redirected to the block page (ON, original URL in the fragment) or blocked (OFF); the overlay shows only when ON. Rule sync also on a warning-setting change; `ALLOW_SITE` / `BLOCK_SITE` answer after the rules are applied (no redirect loop after **Allow This Site**); rules are replaced by fixed ids in one call (no read, no overlapping-sync conflict). The test mock delivers `storage.onChanged` asynchronously, like the browser.
- Block page: F5 returned to the block page itself after the site was allowed, unblocked, or warnings / protection were turned OFF (user report 2026-12-05) — the page now re-checks the settings on load and returns to the original URL (`src/blockpage/blockpage.js`).
- `tests/unit/service-worker.test.js`, `tests/unit/background.firefox.test.js`: message-router tests with mocked `chrome` / `browser` (`GET_STATE` for the popup, B-05, B-08).

#### Docs

- `docs/architecture.md`: AD-05 records the MV3 user-list rule set (option A) and the ads / trackers block counter; new AD-10 Extension Block Page (not implemented); categories moved to v0.5.0 (user decisions 2026-12-05). `AGENTS.md`: planned `src/blockpage/`, AD-10 in the ADR index. `TODO.md`: v0.3.1 items rewritten, B-09 reworded, findings registered (no real ad / tracker list → v0.3.2; Firefox applies no ad rules, Safari API checks → v0.4.1).

## v0.2.0 — Core Storage, UI Controls & Host Blocking ✅ Completed

### [0.2.4] - 2026-12-05 — Automated Jest Unit Tests

#### Fixed

- B-14 (Edge only): the popup shrank to ~75 % after **Allow**, **Block** or the master toggle — `popup.js` reloaded its own document (`location.reload()`) and Edge re-rendered it at a different scale. The popup now fetches the state again and redraws (`refresh()`); no reload. Manual re-test **passed** on Edge 2026-12-05 (user).

#### Added

- `TODO.md`: B-14 registered.
- `tests/unit/rules.test.js`: AD-09 gap audit — 15 tests for rules that had none: port / fragment dropped, only one leading `www.` stripped, IDN → punycode, IPv4, IPv6 (port dropped, lowercased), single-label hosts, `%20` and empty labels rejected, label-boundary match (`site.studio` ≠ `testsite.studio`), `www.` entry covers the bare domain, IDN entry matches its punycode host.
- `tests/unit/storage.test.js`: multi-key round trip, a shortened list overwrites the stored list, `updateSettings` keeps other keys and reports a failed write. `TODO.md` item reworded from "item removal" to list rewrite — `storage.js` has no remove function (user decision 2026-12-05).

#### Docs

- AI docs restructured to the ai-project-blueprint layout (one fact = one owner): `AGENTS.md` (ADR index, platform constraints, doc ownership table), `docs/session_handoff.md` (pointer, ≤ 120 lines), `docs/dev_ai.md`; Known Gaps → ADR Status lines + `TODO.md`; settled decisions → ADR change notes / `AGENTS.md` / Do-Not-Raise; closed bugs B-01, B-03, B-04, B-06, B-07, B-10, B-11, B-13 → Closed Bugs Register below.
- `docs/architecture.md`: AD-03 Status (wake-up verified in v0.2.3), AD-07 Status (numbers only in the handoff), AD-09 manual-results pointer, AD-01 note for removed root `icons/` / `assets/`.
- New tool pointers and checks: `CLAUDE.md` / `GEMINI.md` `@` imports, `.cursor/rules/core.mdc`, `.github/copilot-instructions.md`, `.githooks/pre-commit` (CRLF guard), `.github/workflows/check-line-endings.yml`, `.github/dependabot.yml`.

### [0.2.3] - 2026-12-05 — MV3 Service Worker Wakeup, Storage & Fail-Open

Manual (user, 2026-12-05, Chrome/Edge): service worker stopped (`chrome://serviceworker-internals` → Stop) → popup state and overlay still correct; blocklist filled to ~365 entries → adding more in Options shows "Not saved — browser storage limit reached", input kept, stored list unchanged. B-11 re-test passed, closed. Verified: `npm test` 31 passed; coverage threshold met (95 % lines); `npm run lint` 0 errors, 2 warnings; `npm run build:all` builds all 4 targets.

#### Fixed

- B-13: a failed `storage.sync` write (e.g. a list over ~400 domains, 8 KB per item) silently went to `storage.local` while reads kept coming from `sync` — the change was lost while Options showed "Saved ✓". `storage.js` now uses `sync` only (user decision, option A): `storageSet` throws `STORAGE_WRITE_ERROR` ("Not saved — browser storage limit reached", original error as `cause`); `storageGet` returns `{}` on error so settings fall back to defaults (fail-open). Both background routers answer `{ ok: false, error }`; Options shows the message, keeps the input and only updates the page after a successful write (also **Reset to Defaults**); the popup shows it and reverts the master toggle. The Firefox block counter write no longer causes an unhandled rejection.

- Fail-open guards (AD-06): Firefox `onBeforeRequest` allows the request and logs when anything throws; the popup's `sendMsg` never rejects (a missing background or `runtime.lastError` resolves to `{ ok: false, error }`) and the popup shows **Unavailable** with controls disabled; the Options page shows "Settings could not be loaded — reopen this page." if loading fails.

#### Added

- `tests/unit/storage.test.js`: 2 × B-13 tests (failed write reported, failed read → defaults without reading `local`).
- `TODO.md`: B-13 registered; B-03 register row notes the passed manual re-test; *Later — Large Lists & Device Sync* (lists in `storage.local` + device sync, not scheduled).

#### Changed

- `docs/architecture.md` AD-04: `storage.sync` is the only store for settings and lists; silent `local` fallback removed.

### [0.2.2] - 2026-12-05 — Repo Hygiene & URL Normalization Audit

Pre-work and first hygiene task (2026-12-04). Manual (user, 3 rounds, Chrome + Edge): URL/bare-domain/path normalization, overlay Go Back, master toggle, persistence, reset and service-worker wake-up work; B-01, B-03, B-06 … B-12 reproduced (B-12 on Firefox); B-01, B-03, B-06, B-07 fixed and re-tested on Chrome/Edge (2026-12-05: invalid input rejected, `testsite.studio.` blocked, Google homepage blocked on every refresh, Options allowlist moves a blocklisted host); B-11 not reproducible after the B-01 fix, closed; Firefox not re-tested (B-12, v0.4.1); B-05 registered; B-10 fixed from the results. Verified: `npm test` 29 passed; coverage threshold met (89 % lines); `npm run lint` 0 errors, 2 warnings; `npm run build:all` builds all 4 targets with `_locales/`, `rules/` and `assets/icons/` in each `dist/<target>/`.

#### Added

- `tests/unit/rules.test.js`: tests for `allowHost`, `blockHost`, `shouldShowOverlay`, and 8 known-bug tests for B-01, B-03, B-07 (all switched to `test` after their fixes), plus 2 B-03 tests for entries stored raw before the fix (29 tests total).

#### Fixed

- B-01: a host could end up in both lists — popup **Block** and Options **Add** now remove it from the other list (`blockHost`, `allowHost`). Before, Chrome/Edge blocked such a host while Firefox allowed it.
- B-07: the MV3 overlay ignored the allowlist — `shouldShowOverlay` now lets the allowlist win, matching Firefox.
- B-03: `normaliseHost` stored invalid input raw and kept a trailing dot — it now strips the trailing dot and returns `''` for anything that is not a valid host (spaces, commas, `%20`, scheme without host). `addToList` and `isInList` ignore `''` and stored invalid entries; `removeFromList` also removes an entry by exact string, so raw entries saved before the fix can be deleted. Both background scripts answer `ALLOW_SITE`/`BLOCK_SITE` with `{ ok: false }` for an invalid host; Options shows "Invalid site — enter one domain, e.g. example.com" instead of "Saved ✓"; the popup shows "Invalid site". Options renders list entries with `textContent` instead of unescaped `innerHTML`.
- B-06: the block overlay sometimes did not appear (e.g. `google.com` homepage blocked only on every 3rd–5th refresh) — at `document_start` `document.body` may not exist yet and `document.body?.prepend` did nothing. `content.js` now appends the overlay to `document.documentElement`.
- `tests/unit/storage.test.js` failed on every run ("No storage API available"): static ESM imports are hoisted, so `storage.js` evaluated before the `chrome` mock existed. The module is now loaded with `await import()` after the mock; `jest` imported from `@jest/globals`.
- B-10: `npm run fx:run` failed with "unknown option artifactsDir" — `web-ext-config.mjs`: `artifactsDir` moved to the top level (web-ext 8.10), Firefox Developer Edition no longer forced (uses the installed Firefox).
- `package.json` `engines` claimed Node ≥ 18, but `cross-env@10` requires Node ≥ 20 → `>=20.0.0` (also in `package-lock.json`).

#### Changed

- `docs/architecture.md`: new AD-09 — host matching semantics for the allowlist/blocklist (normalisation, valid hosts incl. single-label, suffix match, precedence, exclusivity, legacy entries).
- `src/shared/rules.js`: new `blockHost`, `allowHost`, `shouldShowOverlay`; both background scripts and `content.js` call them instead of inline list/overlay logic. No behaviour change — makes B-01 and B-07 unit-testable.
- Build locale source: root `_locales/` → `src/_locales/` (`webpack.config.js`).
- `webpack.config.js`: `_locales` and `src/rules` copied without `noErrorOnMissing` — a missing folder now fails the build instead of producing an extension that does not load.
- `webpack.config.js`: Babel Firefox target `128` → `109`, matching `manifest.firefox.json` `strict_min_version`.
- `scripts/build.js`: now only validates the target manifest and runs webpack per target.
- CI (`.github/workflows/ci.yml`): Node matrix 18.x / 20.x → 22.x / 24.x; build and coverage jobs on 22.x.

#### Removed

- Root `_locales/` — byte-identical duplicate of `src/_locales/`.
- Root `icons/icon.png` and `assets/icons/icon.svg` — referenced by nothing (the SVG was identical to `src/assets/icons/icon.svg`).
- `scripts/build.js` plain-copy fallback — unreachable while `webpack.config.js` exists and not a working build.
- `src/utils/dom-utils.js` — scaffold helpers imported by nothing; it alone failed the coverage threshold. `src/utils/` returns in v0.3.2 with cosmetic-filtering helpers.

#### Docs

- `docs/architecture.md`: Status line on every ADR; AD-01 corrected (webpack build per target — dual build never existed); AD-07 known-bug rule via `test.failing()`; new AD-08 Node toolchain baseline.
- `docs/session_handoff.md`: measured baseline, Known Gaps table, dated decision log, working method; size rule changed (see `AGENTS.md`); task list now points to `TODO.md`.
- `TODO.md`: Verify vs. Implement wording; bug candidates B-01 … B-03 registered; gaps scheduled (v0.2.3, v0.2.4, v0.3.1, v0.4.3); new entries for a `public/` folder decision, rule-list protection and remote rule updates (v0.5.0).
- `AGENTS.md`: every change updates the docs it affects; docs describe only implemented behaviour; scope rule; Definition of Done; ESM mocking rule; new **Pitfalls** section; handoff size rule `max 150 lines` → soft 300 lines + "every line true today".
- `README.md`: build section, project tree (`src/_locales`), Node ≥ 20, polyfill and MV3 blocking statements corrected to match the code.
- `docs/dev_ai.md`: end-of-task checklist follows the docs rule.
- This file: grouped by milestone like `TODO.md`; version numbers on past entries.
- Bug plan: B-01, B-03, B-06, B-07 → v0.2.2; B-11 → v0.2.3; B-05, B-08, B-09 → v0.3.1; B-12 → v0.4.1; B-02 known issue for a later version (user decision). AD-07: decision logic in `src/shared/`, DOM-only code checked manually.
- `AGENTS.md`, AD-02, AD-07, handoff, `TODO.md`: `src/utils/` planned for v0.3.2 cosmetic filtering; coverage met; bug B-04 registered as won't-fix (user decision); Pitfall "no speculative helpers".

### [0.2.1] - 2026-12-04 — MVP Verification & Dev Docs

Live MVP verification of host blocking, Popup UI, Options/Settings UI, and persistent storage.

#### Added

- Standardized project documentation suite (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `docs/architecture.md`, `docs/session_handoff.md`, `docs/dev_ai.md`, `TODO.md`).

#### Fixed

- `_locales/` was never copied to `dist/` — manifests using `__MSG_*__` and `default_locale` could not load (`a454d2e`).
- Firefox build emitted `background/service-worker.js` while `manifest.firefox.json` loads `background/background.firefox.js` (`be27e7e`).

#### Changed

- `scripts/build.js` delegates to webpack per target; plain copy only without `webpack.config.js` (`be27e7e`).

#### Verified

- Host blocking blocks configured domains in live browser builds (MV3: via the content-script overlay; Firefox: `webRequest`).
- Popup UI controls (master protection toggle, current-site Allow/Block actions, Blocked/Allowed counters, Settings navigation).
- Options UI controls (General toggles, Filter Categories, Allowlist/Blocklist add and remove, Reset to Defaults).
- Persistent storage (`src/shared/storage.js`) retains allowlist and blocklist changes—including deletions—across extension reloads.

---

## v0.1.0 — Initial Scaffold ✅ Completed

### [0.1.0] - 2026-04-10 — Initial Project Scaffold

#### Added

- Multi-browser build pipeline (`scripts/build.js`, `webpack.config.js`) for Chrome, Edge, Firefox, and Safari.
- Target manifests (`src/manifest/manifest.{chrome,edge,firefox,safari}.json`) and localization (`_locales/en/messages.json`).
- Core modules (`src/shared/`, `src/background/`, `src/content/`, `src/popup/`, `src/options/`, `src/utils/dom-utils.js`, `src/rules/block_rules.json`).
- Jest ESM unit test setup (`tests/unit/rules.test.js`, `tests/unit/storage.test.js`), VS Code tasks/launch configs, and CI workflow (`.github/workflows/ci.yml`).

#### Fixed

- Lint errors; `test` script runs through `cross-env` (`541bb7e`).

---

## Closed Bugs Register

Rows moved unchanged from `TODO.md` → Open Bugs Register when closed.

| ID | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-21 | Safari: the popup renders light (white) colours where the dark theme is expected (user, Safari 26, 2026-12-06). Probe 2026-12-08 (user, macOS Dark, temporary extension): `prefers-color-scheme: dark` false / `light` true, computed `color-scheme` already `light dark` (set by Safari — nothing in `src/` declares it); forcing `color-scheme` and switching the appearance change nothing → Safari reports light to the popup *(Changed 2026-12-08: Safari limitation → fixed by a `color-scheme: light dark` rule in `src/popup/popup.css`, user.)* | `src/popup/popup.css` | v0.4.1 — **fixed 2026-12-08** (user: `color-scheme` rule; Safari temporary extension, converted app and Edge on macOS follow the system appearance live) | — (manual check) |
| B-20 | Safari: popup *Blocked on this page* stays 0 — `getMatchedRules({ tabId })` throws *The 'activeTab' permission has not been granted by the user for the tab* (warning in the popup console); the toolbar badge counts (79 on `adblock.turtlecute.org`). Found by the user, Safari 26, 2026-12-07 | `src/popup/popup.js`, AD-05 block counter | v0.4.1 — fixed 2026-12-08 (`943ae6f`, option A, badge-text fallback); Safari check **passed** (user 2026-12-08) | `dynamic-rules.test.js` `parseBadgeCount (B-20)` (parser only; popup fallback: manual check) |
| B-18 | Remote lists accept a host whose last label is hex (`178.17.58.0x31`) — the URL standard reads it as IPv4, Firefox rejects the whole `updateDynamicRules` call, so no category rule applies (found by the user, Firefox, 2026-12-06) | `src/shared/remote-lists.js` (`isValidDomain`); `vi-safety-lists` `scripts/lib.mjs` | v0.5.1 — fixed 2026-12-06 (`2c333c1`, `vi-safety-lists` `ecce35f`); Firefox re-check **passed** (user 2026-12-06) | `remote-lists.test.js` `B-18` |
| B-01 | A host can end up in **both** lists: popup **Block** (`BLOCK_SITE`) does not remove it from the allowlist, and Options **Add** to one list never removes it from the other. Then Chrome/Edge block it (overlay ignores the allowlist, B-07) while Firefox allows it (allowlist checked first) — inconsistent results across browsers — **reproduced manually 2026-12-04/05** (popup Allow → Block; Firefox tests) | `src/background/` (both), `src/options/options.js` | ✅ fixed 2026-12-05 | `blockHost` B-01 (`test`); manual re-test **passed** on Chrome/Edge 2026-12-05 |
| B-03 | `normaliseHost` returns raw input when URL parsing fails (`"exa mple.com"`), trailing dot kept (**reproduced manually 2026-12-04**: `testsite.studio.` not blocked); `options.js` renders entries via unescaped `innerHTML` | `src/shared/rules.js`, `src/options/`, `src/popup/`, `src/background/` (both) | ✅ fixed 2026-12-05 | 7 × B-03 in `rules.test.js` (`test`); manual re-test **passed** on Chrome/Edge 2026-12-05 |
| B-04 | `GET_STATE` treats non-web tabs as sites: on `chrome://extensions` `normaliseHost` returns `extensions`, and the popup offers Allow/Block for it — needs an http/https check in `src/shared/rules.js` | `src/shared/rules.js`, `src/background/` | **Won't fix** (user decision 2026-12-04) — do not re-raise | — |
| B-06 | Overlay can silently fail to attach: at `document_start` `document.body` may not exist yet, and `document.body?.prepend(overlay)` then does nothing (page stays visible, scrolling disabled). **Reproduced manually 2026-12-04**: `google.com` homepage blocked only on every 3rd–5th refresh (timing race); also explains test 5 and Google Maps. Fix: attach to `document.documentElement` or wait for `<body>` (`DOMContentLoaded` / `MutationObserver`) | `src/content/content.js` | ✅ fixed 2026-12-05 | manual (no DOM in Jest): Google homepage blocked on every refresh — **passed** on Chrome/Edge 2026-12-05 |
| B-07 | MV3 overlay ignores the allowlist: `content.js` shows the overlay when `isBlocked`, without checking `isAllowed` — a host in both lists is blocked (Options adds to the allowlist without removing from the blocklist) — **reproduced manually 2026-12-04** (test 7) | `src/content/content.js` | ✅ fixed 2026-12-05 | `shouldShowOverlay` B-07 (`test`); manual re-test **passed** on Chrome/Edge 2026-12-05 |
| B-10 | `npm run fx:run` failed: `web-ext-config.mjs` had `artifactsDir` under `build` (web-ext 8.10 accepts it only top-level → "unknown option") and forced Firefox Developer Edition | `web-ext-config.mjs` | ✅ fixed 2026-12-04 (`artifactsDir` top-level, default Firefox) | `npx web-ext build` succeeds |
| B-11 | Overlay **Allow This Site** on `testsite.studio`: page reloads and stays blocked (works on `adblock.turtlecute.org`) — **reproduced manually 2026-12-04**, cause unknown: check Options lists right after the click and the service-worker console. Suspects: storage write going to `storage.local` after a `sync` quota/error (AD-04 gap), B-05 (wrong tab host) | `src/content/`, `src/shared/storage.js` | ✅ closed 2026-12-05 — not reproducible after the B-01 fix (likely cause: host in both lists, overlay ignored the allowlist — B-01/B-07); re-test **passed** on Chrome/Edge | — |
| B-13 | Silent `storage.local` fallback: when a `storage.sync` write throws (e.g. `QUOTA_BYTES_PER_ITEM` 8 KB → a list of ~400+ domains), `storageSet` writes to `storage.local`, but `storageGet` keeps reading `sync` — the change is lost while Options shows "Saved ✓"; the stores diverge | `src/shared/storage.js`, `src/background/` (both), `src/options/`, `src/popup/` | ✅ fixed 2026-12-05 (user decision: option A — sync only, visible error, defaults on read error) | 2 × B-13 in `storage.test.js` (`test`); manual quota check **passed** on Chrome 2026-12-05 |
| B-14 | Edge only: after popup **Allow** / **Block** / master toggle the popup shrinks (~75 %, fonts included) — `popup.js` called `location.reload()` inside the open popup and Edge re-renders it at a different scale; Chrome unaffected. CSS is fixed px — **reproduced manually 2026-12-05** (user) | `src/popup/popup.js` | ✅ fixed 2026-12-05 | manual (no DOM in Jest): popup keeps its size after Allow / Block / toggle — **passed** on Edge 2026-12-05 (user) |
| B-05 | Content script asks `GET_STATE`, but the background answers for the **active tab** (`tabs.query({active, currentWindow})`), not the tab that sent the message (`sender.tab`) — a page loading in a background tab or another window is checked against the wrong host | `src/background/` (both) | ✅ fixed 2026-12-05 (v0.3.1) | `service-worker.test.js`, `background.firefox.test.js` → `B-05: …` (`test`) |
| B-08 | Master toggle OFF does not disable the static `declarativeNetRequest` ruleset — `adblock-tester.com` stays blocked; `SET_ENABLED` only writes storage (needs `updateEnabledRulesets`) — **reproduced manually 2026-12-04** (Chrome, Edge) | `src/background/service-worker.js` | ✅ fixed 2026-12-05 (v0.3.1) | `service-worker.test.js` → `B-08: …`; manual re-check **passed** on Chrome/Edge 2026-12-05 (user) |
| B-09 | Popup **Blocked** counter never increases on MV3: only `background.firefox.js` increments `vi_block_count` — **reproduced manually 2026-12-04** (Chrome, Edge; Firefox counts). Fix redefined 2026-12-05 (user): ads / trackers per page (AD-05) | `src/background/service-worker.js`, `src/popup/popup.js` | ✅ fixed 2026-12-05 (v0.3.1) | `service-worker.test.js` → `B-09: …`; `countBlockedRequests` in `dynamic-rules.test.js` |
| B-12 | Firefox: blocking a site and pressing **F5** looks like "nothing happens" — DevTools → Network shows the request **was blocked**, but cancelling a reload leaves the old page on screen. A fresh navigation shows Firefox's error page; after an extension reload the overlay appears instead. **Reproduced manually 2026-12-05** (again after the B-01 fix: DevTools shows `GET / — Blocked By VI Safety` on `adblock.turtlecute.org` while the old page stays visible; also after popup **Block**). Fix direction: redirect the blocked `main_frame` to an extension block page (`redirectUrl`) instead of `cancel` | `src/background/background.firefox.js` | ✅ fixed 2026-12-05 (v0.4.1) | `dynamic-rules.test.js` → `B-12: warnings OFF with plainBlockPageUrl …`, `background.firefox.test.js` → `B-12: warnings OFF → blocklisted page redirects to the plain block page`, `rules.test.js` → `shouldStayOnBlockPage` B-12 (`test`); manual re-test **passed** on Firefox 2026-12-05 (user, `webRequest` redirect — replaced by DNR the same day, re-check in `TODO.md` v0.4.1) |
| B-15 | Firefox skips 124 list rules (`easylist` 101, `easyprivacy` 23): the converter writes the Chrome-only resource type `webbundle` into `resourceTypes`, and Firefox rejects a rule with an unknown enumeration value (warnings on `about:debugging`, **reproduced manually 2026-12-05**, Firefox 161). Fix: drop Chrome-only types in `scripts/build-rules.js` | `scripts/build-rules.js`, `src/rules/` | ✅ fixed 2026-12-05 (v0.4.1) — manual re-check **passed** on Firefox 2026-12-05 (user: `webbundle` warnings gone) | `tests/unit/build-rules.test.js` → `B-15: no rule names a Chrome-only resource type (webbundle, webtransport)` (`test`) |
| B-16 | On the block page the popup shows the extension id (`moz-extension://<uuid>` / `chrome-extension://<id>`) as the current site: `GET_STATE` takes the host from the tab URL, which is the block page. **Allow** saves the id, the site stays blocked and F5 keeps the block page — with warnings OFF (plain page, no buttons) the site cannot be unblocked from the browser at all. **Reproduced manually 2026-12-05** (user, Firefox). Fix: take the host from the block page fragment (`parseBlockedUrl`) | `src/background/` (both), `src/shared/rules.js` | ✅ fixed 2026-12-05 (v0.4.1) — manual re-check **passed** on Firefox and Chrome 2026-12-05 (user) | `B-16: on the block page …` in `service-worker.test.js` and `background.firefox.test.js` (`test`), `B-16: tabHost` in `rules.test.js` |
| B-17 | Firefox skips 8 list rules (`easylist` 7, `easyprivacy` 1): EasyList `$redirect` filters convert to DNR `redirect` with a `data:` URL (empty MP4 / empty script), and Firefox refuses `data:` redirect targets (`Access denied for URL data:…` on `about:debugging`, **reproduced manually 2026-12-05**, Firefox 161). Chrome / Edge load them | `scripts/build-rules.js`, `src/rules/` | ✅ fixed 2026-12-05 (v0.4.1, option A) — manual re-check **passed** on Firefox 2026-12-05 (user: no warnings on `about:debugging`) | `tests/unit/build-rules.test.js` → `B-17: no rule redirects to a data: URL` (`test`), `packageDataRedirects (B-17)` |
| B-19 | Safari: toggling the popup site switch logs `Rule sync failed` / `Message error` — `updateDynamicRules` rejects *Rule 1 does not have a unique ID*: the message handler and `storage.onChanged` ran `applyRules` concurrently and Safari does not serialize overlapping calls (found by the user, Safari 26, 2026-12-06) | `src/background/service-worker.js` | v0.4.1 — fixed 2026-12-07 (`2b87320`); Safari and Edge re-check **passed** (user 2026-12-07) | `service-worker.test.js` → `Safari regression: overlapping syncs never call updateDynamicRules concurrently` (`test`; no `B-19` name, no `test.failing` step — fix and test landed together) |
| B-24 | Safari phishing page loaded unprotected (user 2026-12-08 ~03:30; extension enabled, *Allow unsigned extensions* on, Safari not quit — user). With the B-22 fallback the page check is the only phishing protection on Safari, and it needs the background worker: `src/content/content.js` gives up silently when `GET_STATE` fails (`catch { return; }` — e.g. the worker is still starting), and a cold worker first reads all lists from `storage.local` and builds the `Set`s (`loadCategorySets`) before it can answer; the page renders meanwhile. Probe 2026-12-08 (user, Safari 26, background console, warm worker): `storage.local` read **960 ms** + `Set` build **101 ms**, 305,582 domains, fallback `true` → a cold worker answers a page after ≥ ~1 s plus its wake-up; the page is visible meanwhile. Same session: two background consoles at first, later the console reset while copying (worker restarted; cause unknown). Fix: option A — `content.js` retries `GET_STATE` (`retryAsync`, `src/shared/retry.js`). Noted alternative (user 2026-12-08): Safari's native content blocker for full protection — not planned; priority is publishing | `src/content/content.js`, `src/background/service-worker.js` (B-22 fallback), AD-06 | v0.4.1 — fixed 2026-12-08 (`6a61083`, option A); Safari cold-worker check **passed** (user 2026-12-08) | `retry.test.js` (retry logic only; content script: manual check) |
| B-22 | Safari: Malware / Phishing do not block — `storage.local` holds the verified lists (malware 67,312, phishing 238,270 domains, checked 2026-12-07T17:42Z) but `getDynamicRules()` returns no category rules (10–13); `http://phishing-test.vi-safety.example/` shows the browser's "page not found" instead of the block page. No error in the background console at the time of the check. Confirmed 2026-12-07 (user, console probe, one `block` rule): `requestDomains` of 1,000 and 10,000 load; 50,000 and more → `updateDynamicRules` rejects *Unable to load declarativeNetRequest rules.* Settings were correct (enabled, malware + phishing ON). Second probe (user 2026-12-07): one rule loads up to ~40,000 domains; 2 × 10k and 3 × 10k load, 5 × 10k fail → Safari caps the **total** domains across dynamic rules at ~40k (one category = 2 rules with the same domains → ~20k domains per category). 305k domains cannot be DNR rules on Safari. `requestDomains` itself works on Safari 26 (user 2026-12-07): allowlist rule 1 exempts a site (badge → 0, back to ~79); a test `block` rule (`requestDomains: ['example.com']`, `main_frame`) shows Safari's *blocked by a content blocker* page and the page opens again after removal. List entries are hostnames only (`isValidDomain` in `src/shared/remote-lists.js`). Fix: `[DECISION]` in `TODO.md` v0.4.1. Found by the user, Safari 26, 2026-12-07 | `src/background/service-worker.js`, `src/shared/dynamic-rules.js`, AD-14 | v0.4.1 — fixed 2026-12-08 (`e6da9c2`, option A, page check fallback); Safari check **passed** (user 2026-12-08) | `rules.test.js` `B-22: listedCategory`, `service-worker.test.js` `B-22: …` |
| B-23 | Safari: `[VI Safety] Rule sync failed` / `Message error` — `updateEnabledRulesets()` *Failed to apply rules* when a user-rule sync (click, toggle) overlaps a category sync; `userRuleSync` and `categorySync` are separate queues, and Safari does not serialize DNR calls (B-19). Confirmed 2026-12-08 (user, console probe): together with a large `updateDynamicRules` → FAIL, alone → ok | `src/background/service-worker.js` | v0.4.1 — **closed 2026-12-08: not reproduced** in the converted app (user stress test, Safari 26: category toggles, list edits, fast popup clicks — background console empty; option A, user). Reopen with the logged error text (B-23 diagnostics) if it returns | `service-worker.test.js` → `B-23: a click during a running category sync never overlaps it` |
| B-26 | Options saved from the settings read when it was opened → changes made meanwhile in the popup or on a synced device were lost | `src/options/options.js` | v0.5.3 — fixed 2026-12-31 (reproduced with mocked storage and in Chrome), browser check QA-O1 passed | `options.test.js` `B-26: …` |
| B-27 | Install wrote `DEFAULTS` over settings that already existed (sync from another device) | `src/background/` (both) | v0.5.3 — fixed 2026-12-31 (reproduced with mocked storage); two real synced devices not tested | `service-worker.test.js`, `background.firefox.test.js` `B-27: …` |
| B-28 | A failed `storage.sync` read returned the defaults, and the next save wrote them over the user's lists | `src/shared/storage.js` and its writers | v0.5.3 — fixed 2026-12-31 (reproduced with mocked storage); no manual check (cannot be triggered by hand) | `storage.test.js`, `options.test.js`, `service-worker.test.js`, `background.firefox.test.js` `B-28: …` |
