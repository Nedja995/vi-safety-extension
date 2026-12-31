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

## v0.6.0 — Free & Paid Tiers 📋 Planned (user idea 2026-12-05, "maybe", not scheduled)

- [ ] Open from v0.5.1 (not blocking): licence of the published `lists.json` (assumed: all rights reserved, ViTec); Tempest Solutions' reply about their MIT statement (asked by the user) — record it in `vi-safety-lists` `THIRD_PARTY_NOTICES.md`.
- [ ] `[DECISION]` Tiers: free — ad, tracker and privacy protection, Malware and Phishing; paid — Adult, Gambling, Violence lists and the user's own allow / block lists (user 2026-12-05, tentative). Open: user lists are free today (shipped) — moving them behind payment removes a feature from existing users; payment / licence check (store payments vs. own backend) needs an ADR and must send no browsing data (AD-06); a commercial product changes the source licence checks (AD-14, AD-11 "confirm before a commercial release").

---

## v0.5.0 — Rule Updates, Advanced Blocking & Device Sync 🔄 In Progress (v0.5.2 released 2026-12-08; v0.5.3 committed 2026-12-31, release: *Publishing*)

### Next version — Small Fixes (version number set at release)

Planned 2026-12-31. One commit per step, in this order; after each step: `npm run verify`, then docs (`AGENTS.md` §4).

- [ ] **Step 1 — `declarativeNetRequestFeedback` removed, popup warning quiet**: code done 2026-12-31, results in `CHANGELOG.md`. Open, by hand in Chrome (after `npm run build:all` and *Reload*; clear the old entries under *Errors* first): toolbar click on `https://adblock.turtlecute.org` → counter > 0, no new *Page block count unavailable* entry.
- [ ] **Step 2 — B-34: IPv6 entries get real browser rules**, blocklist and allowlist.
  - Cause: `toRequestDomains` (`src/shared/dynamic-rules.js`) drops bracketed IPv6. Not needed: Chromium 161 accepts and matches `[2001:db8::1]` in `requestDomains` — block page redirect with port and query, subresources, allowlist wins (measured 2026-12-31); Firefox accepts the same form (source read, `main` and `esr128`; not run). Safari unknown.
  - Test first: `tests/unit/dynamic-rules.test.js` `B-34: …` (`test.failing`) — both lists keep `[::1]`; replaces *drops bracketed IPv6 literals*. New e2e test in `tests/e2e/block-page.spec.js`: `[::1]` → block page; warnings OFF → browser error page.
  - Fix: remove the `[` filter and its comment. No new rule ids. Effect: IPv6 sites show the block page. The overlay stays in the code and appears only when no rule was applied (a failed rule sync).
  - Docs: AD-05 (overlay, `requestDomains` rule; old text to its history file), `docs/product_specification.md` §4 and §6, `docs/QA/CHECKS.md` QA-B11 (expects the block page).
  - Verify: `npm run test:e2e`; Firefox and Safari by hand: QA-B11 **and** an `example.org` entry still blocked — one rejected entry would fail the whole rule update (as in B-18).
- [x] **Step 3 — readable popup colours**, dark and light screenshots, screenshot list in the test log: done 2026-12-31 (`CHANGELOG.md`). Firefox and Safari: with the browser checks below.
- [ ] **Before the release — browser checks** (`qa` skill §1): QA-A, QA-B, QA-P, QA-R on Chrome, Edge, Firefox, Safari; includes the open B-25 checks on Edge, Firefox, Safari.
  - Safari, extra: with `example.org` on the blocklist, another site must still open normally. Current WebKit source seems to ignore `requestDomains` in a rule with `regexSubstitution` (our block page redirect); not confirmed on a released Safari.

Not in this version:

- [ ] B-35 — recommended next: small, pure function (`tabHost`).
- [ ] `[DECISION]` B-32, B-33 — expected behaviour for a subdomain of an allowlisted site; decide both together.
- [ ] B-30, B-31 — low priority: overlay only, hardly reachable after step 2.
- [ ] Clean-up: 11 unused texts in `src/_locales/en/messages.json` (`status*`, `btnAllow`, `btnBlock`, `btnSettings`, `overlay*`); messages `BLOCK_SITE`, `UPDATE_CATEGORIES` have no sender, `SITE_BLOCKED` no use; setting `vi_theme` is stored but unused. Suggestions, not approved: *No entries yet.* and the input hints in Settings are faint in both themes (`src/options/options.css`); long site names are cut off in the popup; overlay always dark, shield emoji instead of the logo (little value after step 2).

### QA tooling (after Small Fixes; user 2026-12-31: no more checking every browser by hand for every change)

- [ ] `[DECISION]` `qa-capture`, an automated UI check with screenshots — scope: which popup states, which check ids (`docs/QA/CHECKS.md`), command name, git-ignored output folder.
  - Goal: one local `npm run` command on Windows (not in CI, not in `npm run verify`, not shipped) that drives popup, block page and Options, compares the shown data (badge, counters, labels) with expected values and saves a screenshot of every popup state.
  - Reuse `tests/e2e/extension-fixture.js` and `popup-driver.js` (real popup, local server — AD-16 safety). `.agents/skills/qa-capture/` holds only an empty `SKILLS.md`.
  - Counter: not readable in the shipped build (`openPopup()` grants no `activeTab`; the badge returns `<<declarativeNetRequestActionCount>>`). With `declarativeNetRequestFeedback` in a **test-only copy** of `dist/chrome` both return the real number (measured 2026-12-31, Chromium 161).
- [ ] GitHub → *Actions* → *Browser Tests* → *Run workflow* → green, screenshots attached.
- [ ] Not scheduled: remaining **Hand** checks (QA-O3, QA-P6, QA-R3), live ad sites (QA-A) as their own command, Firefox smoke tests.

### v0.5.5 — Large Lists & Device Sync (not scheduled)

- [ ] B-22 follow-up (option B, not decided): no category re-attempt while `vi_category_fallback` is set — Safari spends a doomed sync (~1 s) on every category update. Performance only.
- [ ] B-24 follow-up (option B, user 2026-12-08): look up page hosts in IndexedDB keyed by domain instead of loading all remote lists into `Set`s — a cold Safari worker needs ~1 s for the `storage.local` read alone (B-24 probe). Plan first (AD-04 change, migration, tests).
- [ ] `[DECISION]` Decide when lists outgrow `storage.sync` (~400 domains per list, 8 KB per item): move allowlist/blocklist to `storage.local` (option B, user 2026-12-05) and add device sync on top — chunked mirror across several `storage.sync` keys (≤ 100 KB total) or an own account/backend or export/import file. Needs an AD-04 change and a one-time migration from `sync`.

### v0.5.4 — Advanced Blocking (user goal 2026-12-05, not scheduled)

- [ ] Ads on video-streaming sites (pop-unders, click-hijack overlays, injected players): needs scriptlets (MAIN-world scripts, `scripting.registerContentScripts`), procedural filters (`:has-text` etc. — AD-12 drops them) and extra lists (e.g. uBlock filters, AdGuard) — licence check per list (AD-11).
- [ ] More ad / tracker categories: extra lists within the static-rule budget (AD-11, 30,000 guaranteed rules).
- [ ] Fingerprinting protection (canvas / WebGL / audio / navigator): MAIN-world scripts at `document_start`; needs an ADR (compatibility vs. protection).

### Ideas (not scheduled)

- [ ] v0.8.0, after the first store release — `[DECISION]` AD-15 *White-Label Branding*: per-brand `brands/<id>/` (`brand.json`, icon, locale overrides, `theme.css`) merged by the build into the shared `src/` (user 2026-12-05: discuss after a good extension is published). Design notes and open questions: removed 2026-12-31, in git history (`git show 5fbea2d:docs/future/draft_white-label.md`).
- [ ] Popup theme setting (user decision 2026-12-08, not scheduled) — Options setting *Appearance*: Auto (follow `prefers-color-scheme`, today's behaviour) / Light / Dark, stored in `storage.sync` (AD-04); popup and Options apply it. *(Changed 2026-12-08: reason "Safari's popup always reports light" → none left — the `popup.css` `color-scheme` rule fixed B-21; the setting is an optional preference only.)*
- [ ] Idea (user 2026-12-08, not scheduled): block statistics per category — user: useful, "the fancy part serious blockers have", lower priority than other tasks. Threat categories: local counter in `storage.local`, never sent (AD-06), counted by the block page once per load (works on all targets). Ad / tracker counts per list need `getMatchedRules` (Safari rejects it, Firefox lacks it → Chrome / Edge only) — own `[DECISION]`. Plan after v0.5.3.
- [ ] Idea (user 2026-12-08, not scheduled): blocklist entries with wildcards (`*virus*`) → a DNR `urlFilter` rule next to today's `requestDomains` rule; needs an AD-09 change (host matching) and Options input validation. `[DECISION]` before planning.

---

## Open Bugs Register

Only unresolved bugs. Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07). Closed bugs: `CHANGELOG.md` → Closed Bugs Register; won't-fix also in the handoff Do-Not-Raise list.

| ID | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | — |
| B-30 | Overlay **Go Back** does nothing in a tab without a previous page (the block page offers **Close Tab**) — measured | `src/content/content.js` | Open | — (needs a real DOM) |
| B-31 | Overlay stays after the popup site toggle OFF, until F5 (the block page leaves by itself) — measured | `src/content/content.js` | Open | — (needs a real DOM) |
| B-32 | Popup site toggle ON does nothing on a subdomain of an allowlisted site (`sub.example.org`, list has `example.org`): stays UNPROTECTED, no message — measured. Expected behaviour is the user's decision | `src/popup/popup.js`, `PROTECT_SITE` | Open | — |
| B-33 | Settings: adding a subdomain of an allowlisted site to the blocklist says *Saved ✓*, but the site still opens (the allowlist wins, AD-09) — measured. Expected behaviour is the user's decision | `src/options/options.js`, `src/shared/rules.js` | Open | — |
| B-34 | An IPv6 blocklist entry is not blocked at all when *Show block warning page* is OFF (no DNR rule, no overlay) — measured with `[::1]` | `src/shared/dynamic-rules.js`, `src/shared/rules.js` | Open | — |
| B-35 | Popup on a browser page (`chrome://version`) shows host *version*, PROTECTED and an active toggle; QA-P6 expects `—` and a locked toggle — measured | `src/shared/rules.js` (`tabHost`) | Open | — |
