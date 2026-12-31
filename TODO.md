# TODO — Vi-Safety Extension Roadmap

> **Versioning & Sorting Rule:**
>
> - Group work into parent milestones (`0.2.0`, `0.3.0`) and self-contained sub-versions (`0.2.2`, `0.2.3`).
> - List versions **newest-first** (top to bottom).
> - Once a sub-version is completed, move it to `CHANGELOG.md` and remove it from this file.
> - A task that only checks behaviour says **Verify**; a task for behaviour that does not exist yet says **Implement** (see the ADR **Status** lines in `docs/architecture.md`).
> - `[DECISION]` = the user decides before coding.
> - Closed bugs (fixed, won't-fix, not reproducible) move to `CHANGELOG.md` → Closed Bugs Register when their sub-version is committed — only open bugs stay here.

---

## Publishing — Store Release 📋 Planned (user 2026-12-31, not scheduled)

- [ ] `[DECISION]` Release v0.5.3 (user: undecided 2026-12-31): now — `package.json` `0.5.2` → `0.5.3` (AD-01) and `CHANGELOG.md` `[Unreleased] — v0.5.3` → `[0.5.3] - <date>`; or together with the next milestone.
- [ ] Before the first store submission: `extensionDescription` (`src/_locales/en/messages.json`) names fingerprinting protection (v0.5.4) and Adult / Gambling / Violence lists (AD-14: Malware and Phishing only), not implemented today — ship them or shorten the text (store policies reject descriptions of missing features). *(Moved 2026-12-31 from the v0.4.1 rename item. Reason: user — publishing tasks in one place.)*

---

## v0.8.0 — White-Label Branding 📋 Planned (future — after the first store release)

- [ ] `[DECISION]` AD-15 *White-Label Branding*: per-brand `brands/<id>/` (`brand.json`, icon, locale overrides, `theme.css`) merged by the build into the shared `src/` (user 2026-12-05: discuss after a good extension is published). Design notes and open questions: `docs/future/white-label.md`.

---

## v0.6.0 — Free & Paid Tiers 📋 Planned (user idea 2026-12-05, "maybe", not scheduled)

- [ ] Open from v0.5.1 (not blocking): licence of the published `lists.json` (assumed: all rights reserved, ViTec); Tempest Solutions' reply about their MIT statement (asked by the user) — record it in `vi-safety-lists` `THIRD_PARTY_NOTICES.md`.
- [ ] `[DECISION]` Tiers: free — ad, tracker and privacy protection, Malware and Phishing; paid — Adult, Gambling, Violence lists and the user's own allow / block lists (user 2026-12-05, tentative). Open: user lists are free today (shipped) — moving them behind payment removes a feature from existing users; payment / licence check (store payments vs. own backend) needs an ADR and must send no browsing data (AD-06); a commercial product changes the source licence checks (AD-14, AD-11 "confirm before a commercial release").

---

## v0.5.0 — Rule Updates, Advanced Blocking & Device Sync 🔄 In Progress (v0.5.2 released 2026-12-08; next: v0.5.3)

### Popup Theme Setting — Auto / Light / Dark (user decision 2026-12-08, not scheduled, no version yet)

- [ ] Options setting *Appearance*: Auto (follow `prefers-color-scheme`, today's behaviour) / Light / Dark, stored in `storage.sync` (AD-04); popup and Options apply it. *(Changed 2026-12-08: reason "Safari's popup always reports light" → none left — the `popup.css` `color-scheme` rule fixed B-21; the setting is an optional preference only.)*

### v0.5.5 — Large Lists & Device Sync (not scheduled)

- [ ] B-22 follow-up (option B, not decided): no category re-attempt while `vi_category_fallback` is set — Safari spends a doomed sync (~1 s) on every category update. Performance only.
- [ ] B-24 follow-up (option B, user 2026-12-08): look up page hosts in IndexedDB keyed by domain instead of loading all remote lists into `Set`s — a cold Safari worker needs ~1 s for the `storage.local` read alone (B-24 probe). Plan first (AD-04 change, migration, tests).
- [ ] `[DECISION]` Decide when lists outgrow `storage.sync` (~400 domains per list, 8 KB per item): move allowlist/blocklist to `storage.local` (option B, user 2026-12-05) and add device sync on top — chunked mirror across several `storage.sync` keys (≤ 100 KB total) or an own account/backend or export/import file. Needs an AD-04 change and a one-time migration from `sync`.

### v0.5.4 — Advanced Blocking (user goal 2026-12-05, not scheduled)

- [ ] Ads on video-streaming sites (pop-unders, click-hijack overlays, injected players): needs scriptlets (MAIN-world scripts, `scripting.registerContentScripts`), procedural filters (`:has-text` etc. — AD-12 drops them) and extra lists (e.g. uBlock filters, AdGuard) — licence check per list (AD-11).
- [ ] More ad / tracker categories: extra lists within the static-rule budget (AD-11, 30,000 guaranteed rules).
- [ ] Fingerprinting protection (canvas / WebGL / audio / navigator): MAIN-world scripts at `document_start`; needs an ADR (compatibility vs. protection).

### QA — Browser Tests (user 2026-12-31: no more checking every browser by hand for every change)

- [x] `docs/qa.md` — single owner of the browser checks (2026-12-31): checks per change, safety rules for malicious hosts, checklists, baseline. New *Verify* items name check IDs (`QA-B1`) instead of copying steps; results stay in `CHANGELOG.md`. The "9 checks" of the remote lists were not in `CHANGELOG.md` [0.5.1]; QA-R is written from AD-14.
- [ ] `[DECISION]` Local browser tests, one command on Windows (Claude, 2026-12-31):
  - **A (recommended):** Playwright for Chrome and Edge, Selenium + geckodriver for Firefox — the combination that ran the **Auto** checks on 2026-12-31 (Linux); Windows not tried yet. Two libraries.
  - **B:** Selenium for all three — one library; loading the extension into Chrome / Edge this way not tried.
  - **C:** no local tests, a Claude session runs them on request — no code, but not in CI.
- [ ] Implement after the decision (plan for A or B):
  - New ADR (AD-16; AD-15 is reserved for white-label) — new dev dependencies; browser tests stay separate from Jest (AD-07: no live network there).
  - `tests/e2e/`: the **Auto** checks QA-B, QA-P, QA-O1, QA-R1, listed hosts mapped to a local server (`docs/qa.md` §3). QA-A (live sites) as its own command: its numbers drift, so it must not fail a build.
  - `package.json`: `test:e2e` (builds first), `test:e2e:ads`, `verify` (lint, format check, unit tests, build, `test:e2e`).
  - `.vscode/tasks.json`: *Verify: All*, *Test: Browsers*, *Format: Check*, *Lint: Firefox (AMO)*. Build, Clean, Test and Lint tasks exist.
  - Then the **Hand** checks except Safari; CI job as a separate step.
  - Verify: `npm run verify` on Windows; a deliberately broken block page must make `test:e2e` fail.

### v0.5.3 — Threat Block Page: Name the Threat (user decision 2026-12-06, changed 2026-12-08)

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
- [ ] Idea (user 2026-12-08, not scheduled): block statistics per category — user: useful, "the fancy part serious blockers have", lower priority than other tasks. Threat categories: local counter in `storage.local`, never sent (AD-06), counted by the block page once per load (works on all targets). Ad / tracker counts per list need `getMatchedRules` (Safari rejects it, Firefox lacks it → Chrome / Edge only) — own `[DECISION]`. Plan after v0.5.3.
- [ ] Idea (user 2026-12-08, not scheduled): blocklist entries with wildcards (`*virus*`) → a DNR `urlFilter` rule next to today's `requestDomains` rule; needs an AD-09 change (host matching) and Options input validation. `[DECISION]` before planning.

### v0.5.2 — Popup Redesign: Per-Site Protection Toggle (user design 2026-12-06) ✅ Released 2026-12-08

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

---

## v0.4.0 — Cross-Browser Packaging & CI (`scripts/`, `.github/`) 📋 Planned

### v0.4.1 — Firefox MV2 & Safari MV3 Target Parity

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
  - Docs: `README.md` (name, converter `--bundle-identifier com.vitec.viguardext`, `--app-name ViGuard`), `AGENTS.md` §1, `docs/future/white-label.md` default brand values; AD-01 unaffected.
  - Verify: `npm test`, `npm run lint`, `npm run format:check`, `npm run build:all`; manual: toolbar / popup / Options / block page show ViGuard and the new icon in Chrome and Safari.
- [x] Larger toolbar icons (user 2026-12-08, before release) — `9ba3851` (16 px: shield 12×14 → 14×16 px; 32 px: 24×28 → 28×32 px; 48 / 128 unchanged); toolbar check **passed** (user 2026-12-08). `icon-16.png` and `icon-32.png` show the shield with the SVG's padding, so it looks small in the toolbar. Plan: `scripts/generate-icons.js` — sizes 16 and 32 trim the transparent border (`sharp` `trim()`) and fit the shield to the full square; 48 and 128 keep the padding (store / extensions-page icons). One source SVG stays. Verify: `npm run icons`, preview of all 4 PNGs, toolbar in Chrome and Safari.
- [x] Decided 2026-12-08 (user): option A — keep the 8 `extensionPath` rules as they are; Safari lets their requests through (accepted, site-specific). Safari ignores subresource redirects (probe 2026-12-08, Verify Safari APIs above): the 8 `extensionPath` list rules (7 EasyList ad videos → empty `.mp4`, 1 EasyPrivacy script on `voici.fr` → empty `.js`) let the request through on Safari. Options: A — keep (8 site-specific rules; small leak); B — Safari build only: turn the 8 `redirect` rules into `block` (webpack copy transform or `scripts/build-rules.js` per target; may break the page the stub protected); C — B for scripts only, keep the video ones. Not scheduled.
- [x] Safari build and Xcode conversion — user 2026-12-08: `xcrun safari-web-extension-converter dist/safari --project-location ./safari-app --app-name "ViGuard" --bundle-identifier com.vitec.viguardext --swift` (`README.md`); converter warns `type` (background `module` — the webpack bundle is a plain script, no effect) and `open_in_tab` (ignored; `openOptionsPage` still opens Options). Converted app built and run from Xcode: ViGuard name and icon, real malware host → block page, user blocklist → block page (DNR redirect), popup follows the macOS appearance live (B-21 fix).

---

## Open Bugs Register

Only unresolved bugs. Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07). Closed bugs: `CHANGELOG.md` → Closed Bugs Register; won't-fix also in the handoff Do-Not-Raise list.

| ID   | Description                                                                                                   | Module                | Target                                                                                                                                                          | Guarding Test |
| :--- | :------------------------------------------------------------------------------------------------------------ | :-------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------ |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | —             |
| B-25 | Block page reloads before it leaves when the Malware category (6–7 navigations, ~1.5 s) or protection (3 navigations) is turned OFF — measured 5 of 5 runs each on Chrome 159 and Edge 159; Firefox reaches the site, navigations not counted. The site toggle is not affected. Likely cause (code reading): the page leaves on `storage.onChanged` before the background has removed the DNR rules. Seen once in the same Chrome run: `Message error: Cannot access contents of url …/blockpage.html`, link to this bug not confirmed | `src/blockpage/blockpage.js` | Open, not scheduled — cosmetic, the page ends on the right site | — (needs a real browser: `docs/qa.md` QA-B10) |
| B-26 | Options saved from the settings read when it was opened → changes made meanwhile in the popup or on a synced device were lost | `src/options/options.js` | v0.5.3 — fixed 2026-12-31 (reproduced with mocked storage and in Chrome), browser check QA-O1 passed | `options.test.js` `B-26: …` |
| B-27 | Install wrote `DEFAULTS` over settings that already existed (sync from another device) | `src/background/` (both) | v0.5.3 — fixed 2026-12-31 (reproduced with mocked storage); two real synced devices not tested | `service-worker.test.js`, `background.firefox.test.js` `B-27: …` |
| B-28 | A failed `storage.sync` read returned the defaults, and the next save wrote them over the user's lists | `src/shared/storage.js` and its writers | v0.5.3 — fixed 2026-12-31 (reproduced with mocked storage); no manual check (cannot be triggered by hand) | `storage.test.js`, `options.test.js`, `service-worker.test.js`, `background.firefox.test.js` `B-28: …` |
