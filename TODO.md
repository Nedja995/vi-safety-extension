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

## v0.8.0 — White-Label Branding 📋 Planned (future — after the first store release)

- [ ] `[DECISION]` AD-15 *White-Label Branding*: per-brand `brands/<id>/` (`brand.json`, icon, locale overrides, `theme.css`) merged by the build into the shared `src/` (user 2026-12-05: discuss after a good extension is published). Design notes and open questions: `docs/white-label.md`.

---

## v0.6.0 — Free & Paid Tiers 📋 Planned (user idea 2026-12-05, "maybe", not scheduled)

- [ ] Open from v0.5.1 (not blocking): licence of the published `lists.json` (assumed: all rights reserved, ViTec); Tempest Solutions' reply about their MIT statement (asked by the user) — record it in `vi-safety-lists` `THIRD_PARTY_NOTICES.md`.
- [ ] `[DECISION]` Tiers: free — ad, tracker and privacy protection, Malware and Phishing; paid — Adult, Gambling, Violence lists and the user's own allow / block lists (user 2026-12-05, tentative). Open: user lists are free today (shipped) — moving them behind payment removes a feature from existing users; payment / licence check (store payments vs. own backend) needs an ADR and must send no browsing data (AD-06); a commercial product changes the source licence checks (AD-14, AD-11 "confirm before a commercial release").

---

## v0.5.0 — Rule Updates, Advanced Blocking & Device Sync 🔄 In Progress (v0.5.2 active since 2026-12-06)

### v0.5.5 — Large Lists & Device Sync (not scheduled)

- [ ] `[DECISION]` Decide when lists outgrow `storage.sync` (~400 domains per list, 8 KB per item): move allowlist/blocklist to `storage.local` (option B, user 2026-12-05) and add device sync on top — chunked mirror across several `storage.sync` keys (≤ 100 KB total) or an own account/backend or export/import file. Needs an AD-04 change and a one-time migration from `sync`.

### v0.5.4 — Advanced Blocking (user goal 2026-12-05, not scheduled)

- [ ] Ads on video-streaming sites (pop-unders, click-hijack overlays, injected players): needs scriptlets (MAIN-world scripts, `scripting.registerContentScripts`), procedural filters (`:has-text` etc. — AD-12 drops them) and extra lists (e.g. uBlock filters, AdGuard) — licence check per list (AD-11).
- [ ] More ad / tracker categories: extra lists within the static-rule budget (AD-11, 30,000 guaranteed rules).
- [ ] Fingerprinting protection (canvas / WebGL / audio / navigator): MAIN-world scripts at `document_start`; needs an ADR (compatibility vs. protection).

### QA — Manual Test Plan (user idea 2026-12-06, not scheduled — after v0.5.2 / Safari)

- [ ] New `docs/qa.md` as the single owner of manual test steps (AGENTS.md §4 row): clean test environment (from `README.md` → *Clean testing*), browser matrix (Chrome, Edge, Firefox, Safari), a regression checklist per feature — remote lists (the 9 checks, `CHANGELOG.md` [0.5.1] *Verification*), popup states (v0.5.2), block page, Options, ad counter baseline. `TODO.md` *Verify* items then link to it instead of copying steps; results stay in `CHANGELOG.md`.

### v0.5.3 — Threat-Only Block Page: Remove the User Blocklist (user decision 2026-12-06, after v0.5.2)

> Decided (user, 2026-12-06, option A): the full block page is for real threats only (remote-list categories, AD-14); ads and trackers are blocked silently with the popup counter; the user blocklist goes — the popup has no Block button since v0.5.2, so the blocklist is only a leftover in Options and the source of the popup's BLOCKED state (which also showed PROTECTED on a category block page — inconsistent). A user site blocker may return with a parental-control product.

- [ ] Plan before code (files, migration of stored `vi_blocklist`, AD-05 / AD-09 / AD-10 changes): blocklist section in `src/options/`, `BLOCK_SITE` and rules 2–3 (`src/shared/dynamic-rules.js`, both backgrounds), BLOCKED state in `src/popup/popup.js`, user-blocklist paths in `src/blockpage/`, `src/content/` overlay, `src/shared/rules.js`, tests.

### v0.5.2 — Popup Redesign: Per-Site Protection Toggle (user design 2026-12-06)

> Finding (user, 2026-12-06, Chrome + Edge): the popup had only **Allow** / **Block** — **Allow** after **Block** put the site on the allowlist (nothing blocked, not even ads, AD-05 rule 1) and only Options could undo it. User design (screenshots 2026-12-06): master toggle with **ACTIVE / INACTIVE**, a site row `LOCATION <host> PROTECTED / UNPROTECTED` with its own toggle; blue when on, red when off.

- [x] (2026-12-06) `src/popup/popup.{html,css,js}`: header — title, **ACTIVE / INACTIVE** + master toggle (blue `#2563EB` / red `#DC2626`, label `#60A5FA` / `#F87171`); site row — `LOCATION`, host, **PROTECTED / UNPROTECTED / BLOCKED** + site toggle (OFF → `ALLOW_SITE`, ON → new `PROTECT_SITE`); counters unchanged; status bar and Allow / Block chips removed — no Block button in the popup (user 2026-12-06: blocking whole sites belongs to a possible future parental-control product; the blocklist stays in Options).
- [x] (2026-12-06) New message `PROTECT_SITE` (`src/shared/constants.js` `MSG`): takes the host off the allowlist only; both backgrounds (`service-worker.js`, `background.firefox.js`) answer after the rules are applied, like `ALLOW_SITE`.
- [x] (2026-12-06) Tests: `service-worker.test.js`, `background.firefox.test.js` — `PROTECT_SITE` removes the host (and its `www.` form) from the allowlist, leaves the blocklist, invalid host → `{ ok: false }`.
- [x] Block page unchanged: **Allow This Site** → popup shows UNPROTECTED → the site toggle returns it to normal.
- [ ] Verify — checks 1–6 **passed on Chrome, Edge and Firefox** (user, 2026-12-06); check 7 (Safari) open. Automated done 2026-12-06 (275 tests, lint, format, 4 builds; all 5 popup states rendered in headless Chrome, light + dark). Manual (user, after `npm run build:all`, reload the extension):
  - [x] 1. Normal site → **ACTIVE** + **PROTECTED** (blue), counter > 0 on `adblock.turtlecute.org` (Chrome / Edge / Firefox)
  - [x] 2. Site toggle OFF → **UNPROTECTED** (red), page reload → counter 0, *Allowed* +1
  - [x] 3. Site toggle ON → **PROTECTED**, page reload → counter ~79 again (the old trap is gone)
  - [x] 4. Master toggle OFF → **INACTIVE** + **UNPROTECTED** (red), site toggle locked; ON again → back to ACTIVE
  - [x] 5. Block page → **Allow This Site** → popup shows **UNPROTECTED** → toggle ON → block page again
  - [x] 6. `chrome://extensions` / `about:` page → host `—`, grey locked toggle
  - [ ] 7. Safari (Mac): states 1–4 with the v0.4.1 build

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
- [x] B-22 fix — Safari check **passed** 2026-12-08 (user: `example.org` in the stored phishing list → block page, warnings / Phishing toggles behave as expected; one fallback warning per category sync). Code done 2026-12-08 (286 tests, lint 0 errors, format clean, Safari webpack build in the VM); **Safari manual check open** (Verify below). Option A decided 2026-12-08 (user: keep it minimal and functional; native Safari content blockers later, not now). Plan:
  - `src/shared/constants.js`: `LOCAL_KEYS.CATEGORY_FALLBACK` — `true` while the browser rejects the category rules.
  - `src/shared/rules.js`: pure `listedCategory(pageUrl, lists, categories)` — first category that is ON whose domain `Set` holds the page host or a parent domain (label boundary, like `requestDomains` / AD-09; `www.` not stripped).
  - `src/background/service-worker.js`: `syncCategoryRules` — on rejection log a warning, remove the category rules, store the fallback flag (cleared on success). `GET_STATE` from a content script: while the flag is set and protection is ON, look the page up in `Set`s built once per worker start; a listed, not allowlisted page gets `redirect` = block page (`?category=<id>`, plus `plain` when warnings are OFF) `#<url>`.
  - `src/content/content.js`: `redirect` in the `GET_STATE` answer → `location.replace(redirect)`. Main frame only; no subresource blocking (accepted trade-off).
  - `background.firefox.js` unchanged — Firefox loads the category rules.
  - Tests: `rules.test.js` (`listedCategory`); `service-worker.test.js` `B-22: …` (rejection → flag + warning + no category rules; `GET_STATE` → `redirect`; allowlisted / category OFF → none; success clears the flag) — checked to fail on the pre-fix code.
  - Finding 2026-12-08 (user, Safari): the real category update resolves without error and `getDynamicRules()` returns none → `syncCategoryRules` also reads the rules back; a missing rule counts as rejected. `phishing-test.vi-safety.example` cannot test the fallback — it has no DNS record, so no page loads and the content script never runs; test with a resolving host added to the stored list from the background console (`example.org`, removed afterwards).
  - Safari 2026-12-08 (user): the fallback warning (*category rules were not kept by the browser*) appears and `vi_category_fallback` is `true` — detection confirmed; block page check pending.
  - Verify: `npm test`, `npm run lint`, `npm run format:check`, `npm run build:safari`; manual Safari: background console shows the fallback warning; `https://example.org` (temporarily in the stored phishing list) → block page with `category=phishing`, F5 stays; warnings OFF → plain block page; Phishing OFF → no block; site allowlisted → no block; Chrome / Edge unchanged (category rules load, no fallback warning).
- [ ] B-23 fix — code done 2026-12-08 (`e6da9c2`, 287 tests); Safari check **failed** (user 2026-12-08: `Rule sync failed` still appears, rarely, after fast clicks in the popup and Settings). Every DNR write in `service-worker.js` is already queued — suspect: Safari keeps compiling the dropped category rules after `updateDynamicRules` resolves, so the next queued call still overlaps it; probe 2026-12-08 (user, 1 run): the category-sized update resolves after **8.2 s** with 0 rules kept; `updateEnabledRulesets` right after and 5 s later → ok, so that suspicion is not confirmed. Parked (user 2026-12-08). Still a candidate: option B (no category re-attempt while the fallback is active) — it removes the 8 s compile per sync. Option A decided 2026-12-08 (user): one shared queue. Plan: `src/background/service-worker.js` — `enqueueRuleSync` (one `ruleSync` promise chain) replaces `userRuleSync` and `categorySync`; `applyRules` and `applyCategoryRules` both go through it. Test `service-worker.test.js` `B-23: …` — a click during a running category sync never overlaps it (max one DNR call in flight). AD-05 / AD-14 change note (a click can wait for a running category sync). Verify: `npm test`, lint, format, build; manual Safari: fast clicks right after a category toggle → no `Rule sync failed` / `Message error`. Option B (no category re-upload while the fallback is active) stays a possible follow-up.
- [ ] B-20 fix — code done 2026-12-08 (290 tests); Safari check pending. Option A decided 2026-12-08 (user). Probe 2026-12-08 (user, Safari 26, `adblock.turtlecute.org`, popup console): `action.getBadgeText({ tabId })` → `"78"`, site access granted, `getMatchedRules({ tabId })` still rejects (*`activeTab` permission has not been granted*). Plan: `src/shared/dynamic-rules.js` — pure `parseBadgeCount(text)` (plain non-negative integer → number, anything else → `null`); `src/popup/popup.js` `renderPageBlockCount` — when `getMatchedRules` throws, read `action.getBadgeText({ tabId })`; a number → *Blocked on this page*; otherwise keep the current display and the warning (fail-open, AD-06). No permission change (AD-13). AD-05 Status note. Tests: `dynamic-rules.test.js` `parseBadgeCount (B-20)`. Verify: `npm test`, `npm run lint`, `npm run format:check`, `npm run build:safari`; manual Safari: popup on `adblock.turtlecute.org` shows the badge number as *Blocked on this page*; Chrome / Edge unchanged (`getMatchedRules` path).
- [ ] `[DECISION]` B-19 parity: `background.firefox.js` `applyRules` has the same unqueued pattern (message handler + `storage.onChanged`). Parked until the Safari bugs are fixed (user 2026-12-07).
- [ ] Safari bugs first (user 2026-12-07; list `docs/bugs_macos/macos_bugs.md`): B-20, B-21 — Open Bugs Register. B-22 (remote lists stored, no category rules).
- [ ] Verify Safari supports `setExtensionActionOptions` (badge), `getMatchedRules` and `regexSubstitution` redirects (AD-05, AD-10). Research 2026-12-05 (MDN browser-compat-data, to confirm on the Mac): DNR 15, `getMatchedRules` 15.4, `setExtensionActionOptions` 16.4, `updateDynamicRules` / redirect 15.4, `requestDomains` 16.4, `scripting.insertCSS` `origin` 18; `regexSubstitution` / `extensionPath` not listed. Risks: `initiatorDomains` / `excludedInitiatorDomains` need Safari 26 (971 / 161 list rules use them — older Safari could ignore the condition and over-block); the `responseHeaders` condition is unsupported (9 list rules); `manifest.safari.json` has the placeholder `"key": "YOUR_SAFARI_PUBLIC_KEY_HERE"`.
- [ ] Test Safari build (`npm run build:safari`) and Xcode conversion (`xcrun safari-web-extension-converter`). The `README.md` converter example still uses the placeholder `--bundle-identifier com.yourorg.vi-safety` — choose the real bundle ID on the Mac (finding 2026-12-05). Also check the block page redirect: Safari now has `declarativeNetRequest` only (AD-13), and redirects need the site access the user grants in Safari.

---

## Open Bugs Register

Only unresolved bugs. Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07). Closed bugs: `CHANGELOG.md` → Closed Bugs Register; won't-fix also in the handoff Do-Not-Raise list.

| ID | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-22 | Safari: Malware / Phishing do not block — `storage.local` holds the verified lists (malware 67,312, phishing 238,270 domains, checked 2026-12-07T17:42Z) but `getDynamicRules()` returns no category rules (10–13); `http://phishing-test.vi-safety.example/` shows the browser's "page not found" instead of the block page. No error in the background console at the time of the check. Confirmed 2026-12-07 (user, console probe, one `block` rule): `requestDomains` of 1,000 and 10,000 load; 50,000 and more → `updateDynamicRules` rejects *Unable to load declarativeNetRequest rules.* Settings were correct (enabled, malware + phishing ON). Second probe (user 2026-12-07): one rule loads up to ~40,000 domains; 2 × 10k and 3 × 10k load, 5 × 10k fail → Safari caps the **total** domains across dynamic rules at ~40k (one category = 2 rules with the same domains → ~20k domains per category). 305k domains cannot be DNR rules on Safari. `requestDomains` itself works on Safari 26 (user 2026-12-07): allowlist rule 1 exempts a site (badge → 0, back to ~79); a test `block` rule (`requestDomains: ['example.com']`, `main_frame`) shows Safari's *blocked by a content blocker* page and the page opens again after removal. List entries are hostnames only (`isValidDomain` in `src/shared/remote-lists.js`). Fix: `[DECISION]` in `TODO.md` v0.4.1. Found by the user, Safari 26, 2026-12-07 | `src/background/service-worker.js`, `src/shared/dynamic-rules.js`, AD-14 | v0.4.1 — fixed 2026-12-08 (option A, page check fallback); Safari check **passed** (user 2026-12-08) | `rules.test.js` `B-22: listedCategory`, `service-worker.test.js` `B-22: …` |
| B-23 | Safari: `[VI Safety] Rule sync failed` / `Message error` — `updateEnabledRulesets()` *Failed to apply rules* when a user-rule sync (click, toggle) overlaps a category sync; `userRuleSync` and `categorySync` are separate queues, and Safari does not serialize DNR calls (B-19). Confirmed 2026-12-08 (user, console probe): together with a large `updateDynamicRules` → FAIL, alone → ok | `src/background/service-worker.js` | v0.4.1 — code 2026-12-08 (option A, one shared queue, `e6da9c2`); Safari check **failed** (rare) — reopened | `service-worker.test.js` → `B-23: a click during a running category sync never overlaps it` |
| B-20 | Safari: popup *Blocked on this page* stays 0 — `getMatchedRules({ tabId })` throws *The 'activeTab' permission has not been granted by the user for the tab* (warning in the popup console); the toolbar badge counts (79 on `adblock.turtlecute.org`). Found by the user, Safari 26, 2026-12-07 | `src/popup/popup.js`, AD-05 block counter | v0.4.1 — code 2026-12-08 (option A, badge-text fallback); Safari check pending | `dynamic-rules.test.js` `parseBadgeCount (B-20)` (parser only; popup fallback: manual check) |
| B-21 | Safari: the popup renders light (white) colours where the dark theme is expected (user, Safari 26, 2026-12-06; details to confirm) | `src/popup/popup.css` | v0.4.1 | — (manual check) |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | — |
