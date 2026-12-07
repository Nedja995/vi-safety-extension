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
- [ ] `[DECISION]` B-19 parity: `background.firefox.js` `applyRules` has the same unqueued pattern (message handler + `storage.onChanged`). Parked until the Safari bugs are fixed (user 2026-12-07).
- [ ] Safari bugs first (user 2026-12-07; list `docs/bugs_macos/macos_bugs.md`): B-20, B-21 — Open Bugs Register. To confirm: remote Malware / Phishing lists not found on Safari (user 2026-12-07) — diagnostics in the session, register as a bug once confirmed.
- [ ] Verify Safari supports `setExtensionActionOptions` (badge), `getMatchedRules` and `regexSubstitution` redirects (AD-05, AD-10). Research 2026-12-05 (MDN browser-compat-data, to confirm on the Mac): DNR 15, `getMatchedRules` 15.4, `setExtensionActionOptions` 16.4, `updateDynamicRules` / redirect 15.4, `requestDomains` 16.4, `scripting.insertCSS` `origin` 18; `regexSubstitution` / `extensionPath` not listed. Risks: `initiatorDomains` / `excludedInitiatorDomains` need Safari 26 (971 / 161 list rules use them — older Safari could ignore the condition and over-block); the `responseHeaders` condition is unsupported (9 list rules); `manifest.safari.json` has the placeholder `"key": "YOUR_SAFARI_PUBLIC_KEY_HERE"`.
- [ ] Test Safari build (`npm run build:safari`) and Xcode conversion (`xcrun safari-web-extension-converter`). The `README.md` converter example still uses the placeholder `--bundle-identifier com.yourorg.vi-safety` — choose the real bundle ID on the Mac (finding 2026-12-05). Also check the block page redirect: Safari now has `declarativeNetRequest` only (AD-13), and redirects need the site access the user grants in Safari.

---

## Open Bugs Register

Only unresolved bugs. Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07). Closed bugs: `CHANGELOG.md` → Closed Bugs Register; won't-fix also in the handoff Do-Not-Raise list.

| ID | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-20 | Safari: popup *Blocked on this page* stays 0 — `getMatchedRules({ tabId })` throws *The 'activeTab' permission has not been granted by the user for the tab* (warning in the popup console); the toolbar badge counts (79 on `adblock.turtlecute.org`). Found by the user, Safari 26, 2026-12-07 | `src/popup/popup.js`, AD-05 block counter | v0.4.1 | — (Safari API behaviour; manual check) |
| B-21 | Safari: the popup renders light (white) colours where the dark theme is expected (user, Safari 26, 2026-12-06; details to confirm) | `src/popup/popup.css` | v0.4.1 | — (manual check) |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | — |
