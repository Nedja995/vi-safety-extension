# TODO — Vi-Safety Extension Roadmap

> **Versioning & Sorting Rule:**
>
> - Group work into parent milestones (`0.2.0`, `0.3.0`) and self-contained sub-versions (`0.2.2`, `0.2.3`).
> - List versions **newest-first** (top to bottom).
> - Once a sub-version is completed, move it to `CHANGELOG.md` and remove it from this file.
> - Maximum **100 lines**: when it grows past that, move finished work to `CHANGELOG.md` first, then the rest that is not current to `docs/archive/todo/` (`AGENTS.md` §4).
> - A task that only checks behaviour says **Verify**; a task for behaviour that does not exist yet says **Implement** (see the ADR **Status** lines in `.agents/architecture.md`).
> - `[DECISION]` = the user decides before coding.
> - Closed bugs (fixed, won't-fix, not reproducible) move to `CHANGELOG.md` → Closed Bugs Register when their sub-version is committed — only open bugs stay here.

---

## Publishing — Store Release 📋 Planned (user 2026-12-31, not scheduled)

- [ ] `[DECISION]` Release v0.5.3 (user: undecided 2026-12-31): now — `package.json` `0.5.2` → `0.5.3` (AD-01) and `CHANGELOG.md` `[Unreleased] — v0.5.3` → `[0.5.3] - <date>`; or together with the next milestone.
- [ ] Before the first store submission: `extensionDescription` (`src/_locales/en/messages.json`) names fingerprinting protection (v0.5.4) and Adult / Gambling / Violence lists (AD-14: Malware and Phishing only), not implemented today — ship them or shorten the text (store policies reject descriptions of missing features). *(Moved 2026-12-31 from the v0.4.1 rename item. Reason: user — publishing tasks in one place.)*
- [ ] Before the first AMO submission: the suggested *Notes to Reviewer* in `README.md` → *Firefox Add-ons (AMO)* says the extension "makes no network requests" — false since AD-14 (`lists.json` download, every 12 hours and on a stale start). Replace that ending with: "the extension runs no miner. Its only network request is a signed domain list from a fixed URL, sent without cookies or browsing data." (AD-06, AD-14).

---

## v0.8.0 — White-Label Branding 📋 Planned (future — after the first store release)

- [ ] `[DECISION]` AD-15 *White-Label Branding*: per-brand `brands/<id>/` (`brand.json`, icon, locale overrides, `theme.css`) merged by the build into the shared `src/` (user 2026-12-05: discuss after a good extension is published). Design notes and open questions: removed 2026-12-31, in git history (`git show 5fbea2d:docs/future/draft_white-label.md`).

---

## v0.6.0 — Free & Paid Tiers 📋 Planned (user idea 2026-12-05, "maybe", not scheduled)

- [ ] Open from v0.5.1 (not blocking): licence of the published `lists.json` (assumed: all rights reserved, ViTec); Tempest Solutions' reply about their MIT statement (asked by the user) — record it in `vi-safety-lists` `THIRD_PARTY_NOTICES.md`.
- [ ] `[DECISION]` Tiers: free — ad, tracker and privacy protection, Malware and Phishing; paid — Adult, Gambling, Violence lists and the user's own allow / block lists (user 2026-12-05, tentative). Open: user lists are free today (shipped) — moving them behind payment removes a feature from existing users; payment / licence check (store payments vs. own backend) needs an ADR and must send no browsing data (AD-06); a commercial product changes the source licence checks (AD-14, AD-11 "confirm before a commercial release").

---

## v0.5.0 — Rule Updates, Advanced Blocking & Device Sync 🔄 In Progress (v0.5.2 released 2026-12-08; v0.5.3 committed 2026-12-31, release: *Publishing*)

### Next version — Small Fixes (user 2026-12-31; version number set at release)

- [ ] Open bugs B-25 (reopened) and B-30 – B-35 (register below): the user picks which to fix in this version.
- [ ] Clean-up, not a bug: 11 unused texts in `src/_locales/en/messages.json` (`status*`, `btnAllow`, `btnBlock`, `btnSettings`, `overlay*`); messages `BLOCK_SITE`, `UPDATE_CATEGORIES` have no sender, `SITE_BLOCKED` no use; setting `vi_theme` is stored but unused.
- [ ] `[DECISION]` `qa-capture` skill (user 2026-12-31): **dev feature, local on Windows** (`cmd.exe`, one `npm run` command; not in CI, not part of `npm run verify`, nothing shipped) — automated UI test system — drives the extension UI (popup, block page, Options) and its interactions, **reads the data it shows** (badge text, popup *Blocked on this page* / *Allowed* counters, state labels) and checks it against the expected values, and saves a screenshot of every popup state as evidence. `.agents/skills/qa-capture/SKILL.md` and `scripts/capture_issue.mjs` are empty today. Plan first: reuse `tests/e2e/extension-fixture.js` and `popup-driver.js` (real popup; hosts mapped to a local server — AD-16 safety); the counter cannot be read from the shipped build — `openPopup()` grants no `activeTab`, so `getMatchedRules` fails and `action.getBadgeText` returns the placeholder `<<declarativeNetRequestActionCount>>`; with `declarativeNetRequestFeedback` added to the manifest of a test-only copy of `dist/chrome` both return the real number (measured 2026-12-31, Chromium 161); which states, which checks (`docs/QA/CHECKS.md` ids), which command, git-ignored output folder. Depends on the *Verify on Windows* item below (Windows run of 2026-12-31 passed, test count to be confirmed).

- [ ] B-25 fix, **reopened 2026-12-31** (incomplete, see the register): the block page leaves only after the background has applied the rules — code done 2026-12-31 (339 unit tests; 15 browser tests in Chromium, twice; the new QA-B10 test failed on the unfixed code with 8 / 2 block-page loads). Committed `558d86c`.
  - `src/shared/serial-queue.js`: `createSerialQueue({ onIdle })` — `onIdle()` runs when the last pending task has settled (also after a rejection).
  - `src/shared/constants.js`: `MSG.RULES_APPLIED`.
  - `src/background/{service-worker,background.firefox}.js`: the rule queue's `onIdle` sends `{ action: MSG.RULES_APPLIED }` with `runtime.sendMessage`; the rejection when no extension page listens is ignored.
  - `src/blockpage/blockpage.js`: re-check on `RULES_APPLIED` instead of on `storage.onChanged`; a settings change only arms a 3 s fallback check, in case the message never arrives.
  - Tests: `serial-queue.test.js` (`onIdle`); `service-worker.test.js`, `background.firefox.test.js` `B-25: …` (message after the last queued sync, not before) — written first, checked to fail before the fix; `tests/e2e/block-page.spec.js` QA-B10 (block-page loads counted after the category / protection goes OFF).
  - Verify: `npm run verify`, `npm run test:e2e`; AD-10 Status, `docs/QA/CHECKS.md` QA-B10 → **Local**.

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

### Ideas (not scheduled)

- [ ] Idea (user 2026-12-08, not scheduled): block statistics per category — user: useful, "the fancy part serious blockers have", lower priority than other tasks. Threat categories: local counter in `storage.local`, never sent (AD-06), counted by the block page once per load (works on all targets). Ad / tracker counts per list need `getMatchedRules` (Safari rejects it, Firefox lacks it → Chrome / Edge only) — own `[DECISION]`. Plan after v0.5.3.
- [ ] Idea (user 2026-12-08, not scheduled): blocklist entries with wildcards (`*virus*`) → a DNR `urlFilter` rule next to today's `requestDomains` rule; needs an AD-09 change (host matching) and Options input validation. `[DECISION]` before planning.

### QA — Browser Tests (user 2026-12-31: no more checking every browser by hand for every change)

- [ ] Verify on Windows: `npm install`, `npm run test:e2e:install`, `npm run test:e2e` → 15 passed; then GitHub → *Actions* → *Browser Tests* → *Run workflow* → green, screenshots attached.
- [ ] Not scheduled: remaining **Hand** checks (QA-O3, QA-P6, QA-R3), QA-B10 with the B-25 fix, live ad sites (QA-A) as their own command, Firefox smoke tests.

---

## Open Bugs Register

Only unresolved bugs. Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07). Closed bugs: `CHANGELOG.md` → Closed Bugs Register; won't-fix also in the handoff Do-Not-Raise list.

| ID | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | — |
| B-25 | **Reopened 2026-12-31.** Block page reloads 6–11 times before it leaves when the Malware category is turned OFF while an earlier rule sync is still running: QA-B10 failed in 3 of 4 full runs; 7 of 8 when switched at once, 0 of 8 after a 6 s wait. The fix `558d86c` covers only the quiet case. Likely cause: `RULES_APPLIED` of the earlier sync arrives after the new setting is stored but before its own rules are applied, and the page leaves too early | `src/blockpage/blockpage.js`, both backgrounds | Open | e2e QA-B10 (fails intermittently) |
| B-30 | Overlay **Go Back** does nothing in a tab without a previous page (the block page offers **Close Tab**) — measured | `src/content/content.js` | Open | — (needs a real DOM) |
| B-31 | Overlay stays after the popup site toggle OFF, until F5 (the block page leaves by itself) — measured | `src/content/content.js` | Open | — (needs a real DOM) |
| B-32 | Popup site toggle ON does nothing on a subdomain of an allowlisted site (`sub.example.org`, list has `example.org`): stays UNPROTECTED, no message — measured. Expected behaviour is the user's decision | `src/popup/popup.js`, `PROTECT_SITE` | Open | — |
| B-33 | Settings: adding a subdomain of an allowlisted site to the blocklist says *Saved ✓*, but the site still opens (the allowlist wins, AD-09) — measured. Expected behaviour is the user's decision | `src/options/options.js`, `src/shared/rules.js` | Open | — |
| B-34 | An IPv6 blocklist entry is not blocked at all when *Show block warning page* is OFF (no DNR rule, no overlay) — measured with `[::1]` | `src/shared/dynamic-rules.js`, `src/shared/rules.js` | Open | — |
| B-35 | Popup on a browser page (`chrome://version`) shows host *version*, PROTECTED and an active toggle; QA-P6 expects `—` and a locked toggle — measured | `src/shared/rules.js` (`tabHost`) | Open | — |
