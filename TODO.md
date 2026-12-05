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

## v0.5.0 — Remote Rule Updates & Rule-List Protection 📋 Planned (future)

> Facts (checked 2026-12-04): Chrome Web Store and Firefox AMO forbid obfuscated code; minification is allowed (AMO: with source submission). MV3 forbids remotely hosted **code** but allows fetching **data** such as rule lists. `declarativeNetRequest` rules must be plain JSON the browser can read — anything shipped in the package is readable by anyone.

- [ ] `[DECISION]` Rule-list protection — proposal 2026-12-04: anything shipped in the package (incl. `block_rules.json`) is readable and obfuscation would get the extension rejected; protect the *value* instead — a curated list delivered as signed remote data updates (allowed under MV3), legal protection (`LICENSE`, copyright, DMCA), optionally hashed domain lists for the overlay / Firefox path. Not scheduled before v0.5.0. Decide what to protect and how: curated list as the product + fast updates; legal protection (`LICENSE`, copyright headers, DMCA); optional hashed domain lists for the overlay / Firefox path (hides casual reading only — domains can be recovered by dictionary).
- [ ] Remote rule updates as data, not code: fetch a signed list from an own endpoint, verify the signature in the extension, store in `storage.local`, apply via `updateDynamicRules` (MV3) / storage-backed lists (Firefox); respect dynamic-rule quotas.
- [ ] Category toggles (malware, phishing, …) get their domain lists as remote signed data with the rule updates above — today saved but unused (moved from v0.3.1, user decision 2026-12-05).
- [ ] No browsing data leaves the device: the update request carries no URLs or history (AD-06); record the endpoint and payload in a new ADR.

---

## v0.4.0 — Cross-Browser Packaging & CI (`scripts/`, `.github/`) 📋 Planned

### v0.4.3 — Release Metadata

- [ ] Single version source: `package.json` `version` injected into all manifests and `EXTENSION_VERSION` at build time (today `1.0.0` everywhere vs. `0.2.x` in docs).
- [ ] Before making the repo public: revoke the GitHub token embedded in the `origin` URL and run `git remote set-url origin https://github.com/Nedja995/vi-safety-extension.git` (user decision 2026-12-05: keep until then).
- [ ] Replace manifest placeholders: `author` (`Your Name`), `homepage_url` (`yourorg`), Firefox gecko id (`vi-safety@yourorg.com`).
- [ ] Permissions policy ADR; remove unused MV3 permissions (`scripting`, `notifications`, `declarativeNetRequestWithHostAccess`) unless a feature needs them.
- [ ] `[DECISION]` Root `public/` for files copied as-is (`_locales/`, icons, maybe `rules/*.json`) vs. everything under `src/` (today, AD-01). Styles stay colocated with their page in `src/`. If adopted: `webpack.config.js` copy paths, `generate-icons.js` output, README/AGENTS trees, AD-01 changed-decision note.

### Later — Large Lists & Device Sync (not scheduled)

- [ ] `[DECISION]` Decide when lists outgrow `storage.sync` (~400 domains per list, 8 KB per item): move allowlist/blocklist to `storage.local` (option B, user 2026-12-05) and add device sync on top — chunked mirror across several `storage.sync` keys (≤ 100 KB total) or an own account/backend or export/import file. Needs an AD-04 change and a one-time migration from `sync`.

### v0.4.2 — CI Pipeline & Automated Linting

- [ ] Verify `.github/workflows/ci.yml` runs `npm test`, `npm run lint`, and `npm run build:all` on every push (Node 22.x / 24.x since 2026-12-04).

### v0.4.1 — Firefox MV2 & Safari MV3 Target Parity

- [ ] Fix B-12: Firefox redirects a blocked page to an extension block page instead of cancelling the request.
- [ ] Test Firefox MV2 build (`npm run build:firefox`) with `web-ext` (`webRequest.onBeforeRequest` blocking + `webextension-polyfill` swap).
- [ ] Firefox applies no ad / tracker rules — only the user blocklist on `main_frame` (finding 2026-12-05): verify Firefox `declarativeNetRequest` support in MV2 or apply the same list via `webRequest`.
- [ ] Verify Safari supports `setExtensionActionOptions` (badge), `getMatchedRules` and `regexSubstitution` redirects (AD-05, AD-10).
- [ ] Test Safari build (`npm run build:safari`) and Xcode conversion (`xcrun safari-web-extension-converter`).

---

## v0.3.0 — Block Overlay, Dynamic Rules & Benchmarks 🔄 In Progress

### v0.3.2 — Cosmetic Hiding & Adblock Benchmark Tuning

- [ ] Create `src/utils/dom-utils.js` with tested helpers for cosmetic filtering: hide-selector stylesheet injection (`display: none !important`), debounced `MutationObserver` for late-inserted ads, collapsing empty frames/images. Selector lists live in `src/rules/` or storage, not in utils.
- [ ] Add a real ad / tracker list as a static ruleset from a license-compatible source — `block_rules.json` holds only 3 example rules (finding 2026-12-05; needed for meaningful B-09 counts).
- [ ] Test against *AdBlock Tester* and *Can You Block It*; refine `src/content/content.js` (zero `innerHTML`, prefixed CSS classes).

### v0.3.1 — Block Warning Overlay & Dynamic Rule Sync

- [x] **Implement** the MV3 user-list rule set (AD-05, option A, user 2026-12-05): rules 1–2 synced to `declarativeNetRequest.updateDynamicRules` on every `storage.onChanged` and on update; removed when the master toggle is OFF. Rule 3 (`main_frame`) arrives with the warning-setting item below.
- [x] **Manual check** (Chrome / Edge) — **passed** 2026-12-05 (user; an overlay shown before an Options change clears on reload): allowlisted site → static rules no longer block on it; blocklisted domain → its scripts / frames blocked on other sites (DevTools → Network `ERR_BLOCKED_BY_CLIENT`); Options add / remove applies without a popup action; toggle OFF → nothing blocked.
- [x] **Implement** the MV3 block page `src/blockpage/` (AD-10): webpack entry, `web_accessible_resources` in the Chrome / Edge / Safari manifests, **Go Back** / **Allow This Site**.
- [x] **Manual check** (Chrome / Edge) of the block page: `chrome-extension://<id>/blockpage/blockpage.html#https://example.com/a` → shows `example.com`, **Allow This Site** adds it and opens the URL — **passed** (user 2026-12-05). Invalid fragments (`data:`, `javascript:`, non-URL) → *Unknown site*, Allow disabled — covered by unit tests and verified in headless Chrome 2026-12-05 (no manual step; typed URLs may be refused by Chrome itself).
- [x] **Implement** the *"Show block warning page"* setting: MV3 redirect to the block page when ON, `block` when OFF (AD-05 rule 3); `content.js` overlay reads `vi_show_warnings`.
- [ ] **Manual check** (Chrome / Edge): block a site in the popup and open it → block page with the host; **Allow This Site** → the original page loads; Options → *Show block warning page* OFF, then F5 on the block page → Chrome's `ERR_BLOCKED_BY_CLIENT` page; F5 on the block page after **Allow** in the popup / Options or master toggle OFF → the site loads. Verified in headless Chrome 2026-12-05.
- [x] Fix B-05: `GET_STATE` answers for `sender.tab`, not the active tab.
- [x] Fix B-08: master toggle also enables/disables the static ruleset (`updateEnabledRulesets`).
- [x] Fix B-09 (reworded 2026-12-05, user): MV3 counts ads / trackers per page — toolbar badge (`setExtensionActionOptions`) + popup *Blocked on this page* (`getMatchedRules({ tabId })`) (AD-05).
- [x] **Manual check** (Chrome / Edge) of B-09 — **passed** 2026-12-05 (user): badge and popup *Blocked on this page* count the ads blocked on the current page load; F5 recounts the same page (same number), protection OFF + F5 → 0. Per-load count, not a running total (AD-05).

---

## Open Bugs Register

Only unresolved bugs. Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07). Closed bugs: `CHANGELOG.md` → Closed Bugs Register; won't-fix also in the handoff Do-Not-Raise list.

| ID | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | — |
| B-05 | Content script asks `GET_STATE`, but the background answers for the **active tab** (`tabs.query({active, currentWindow})`), not the tab that sent the message (`sender.tab`) — a page loading in a background tab or another window is checked against the wrong host | `src/background/` (both) | ✅ fixed 2026-12-05 (v0.3.1, uncommitted) | `service-worker.test.js`, `background.firefox.test.js` → `B-05: …` |
| B-08 | Master toggle OFF does not disable the static `declarativeNetRequest` ruleset — `adblock-tester.com` stays blocked; `SET_ENABLED` only writes storage (needs `updateEnabledRulesets`) — **reproduced manually 2026-12-04** (Chrome, Edge) | `src/background/service-worker.js` | ✅ fixed 2026-12-05 (v0.3.1, uncommitted) | `service-worker.test.js` → `B-08: …`; manual re-check **passed** on Chrome/Edge 2026-12-05 (user) |
| B-09 | Popup **Blocked** counter never increases on MV3: only `background.firefox.js` increments `vi_block_count` — **reproduced manually 2026-12-04** (Chrome, Edge; Firefox counts). Fix redefined 2026-12-05 (user): ads / trackers per page (AD-05) | `src/background/service-worker.js`, `src/popup/popup.js` | ✅ fixed 2026-12-05 (v0.3.1, uncommitted) | `service-worker.test.js` → `B-09: …`; `countBlockedRequests` in `dynamic-rules.test.js` |
| B-12 | Firefox: blocking a site and pressing **F5** looks like "nothing happens" — DevTools → Network shows the request **was blocked**, but cancelling a reload leaves the old page on screen. A fresh navigation shows Firefox's error page; after an extension reload the overlay appears instead. **Reproduced manually 2026-12-05** (again after the B-01 fix: DevTools shows `GET / — Blocked By VI Safety` on `adblock.turtlecute.org` while the old page stays visible; also after popup **Block**). Fix direction: redirect the blocked `main_frame` to an extension block page (`redirectUrl`) instead of `cancel` | `src/background/background.firefox.js` | v0.4.1 (user decision 2026-12-05: keep for later) | to write |
