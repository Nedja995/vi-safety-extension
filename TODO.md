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
- [ ] Test Safari build (`npm run build:safari`) and Xcode conversion (`xcrun safari-web-extension-converter`).

---

## v0.3.0 — Block Overlay, Dynamic Rules & Benchmarks 📋 Planned

### v0.3.2 — Cosmetic Hiding & Adblock Benchmark Tuning

- [ ] Create `src/utils/dom-utils.js` with tested helpers for cosmetic filtering: hide-selector stylesheet injection (`display: none !important`), debounced `MutationObserver` for late-inserted ads, collapsing empty frames/images. Selector lists live in `src/rules/` or storage, not in utils.
- [ ] Test against *AdBlock Tester* and *Can You Block It*; refine `src/content/content.js` (zero `innerHTML`, prefixed CSS classes).

### v0.3.1 — Block Warning Overlay & Dynamic Rule Sync

- [ ] **Implement** the *"Show block warning page"* setting: `content.js` reads `vi_show_warnings` — overlay when ON, silent block when OFF (today the setting is never read).
- [ ] **Implement** MV3 network-level user rules: sync allowlist/blocklist to `declarativeNetRequest.updateDynamicRules` (today never called); stay within MV3 dynamic-rule quotas.
- [ ] `[DECISION]` Decide the data source for category toggles (malware, phishing, …) — today saved but unused.
- [ ] Fix B-05: `GET_STATE` answers for `sender.tab`, not the active tab.
- [ ] Fix B-08: master toggle also enables/disables the static ruleset (`updateEnabledRulesets`).
- [ ] Fix B-09: count blocked pages on MV3.

---

## v0.2.0 — Core Storage, UI Controls & Host Blocking 🔄 In Progress

### v0.2.4 — Automated Jest Unit Tests (`tests/unit/`)

- [x] Expand `tests/unit/rules.test.js` for URL normalization, subdomain matching, and allowlist precedence.
- [x] Expand `tests/unit/storage.test.js` for `storage.sync` persistence (multi-key round trip), list rewrite (a shortened list overwrites the stored one — `storage.js` has no remove function, user decision 2026-12-05), `updateSettings`, and fail-open error handling.
- [x] Fix B-14 (user request 2026-12-05, outside the test scope of this sub-version): popup redraws via `refresh()` instead of `location.reload()` — **manual check** on Edge: popup keeps its size after Allow / Block / toggle.
- [x] `jest.config.js` coverage threshold met (84 % lines) after removing the untested scaffold `dom-utils.js` (2026-12-04).

---

## Open Bugs Register

Only unresolved bugs. Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07). Closed bugs: `CHANGELOG.md` → Closed Bugs Register; won't-fix also in the handoff Do-Not-Raise list.

| ID | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | — |
| B-05 | Content script asks `GET_STATE`, but the background answers for the **active tab** (`tabs.query({active, currentWindow})`), not the tab that sent the message (`sender.tab`) — a page loading in a background tab or another window is checked against the wrong host | `src/background/` (both) | v0.3.1 | to write |
| B-08 | Master toggle OFF does not disable the static `declarativeNetRequest` ruleset — `adblock-tester.com` stays blocked; `SET_ENABLED` only writes storage (needs `updateEnabledRulesets`) — **reproduced manually 2026-12-04** (Chrome, Edge) | `src/background/service-worker.js` | v0.3.1 | to write |
| B-09 | Popup **Blocked** counter never increases on MV3: only `background.firefox.js` increments `vi_block_count` — **reproduced manually 2026-12-04** (Chrome, Edge; Firefox counts) | `src/background/service-worker.js` | v0.3.1 | to write |
| B-12 | Firefox: blocking a site and pressing **F5** looks like "nothing happens" — DevTools → Network shows the request **was blocked**, but cancelling a reload leaves the old page on screen. A fresh navigation shows Firefox's error page; after an extension reload the overlay appears instead. **Reproduced manually 2026-12-05** (again after the B-01 fix: DevTools shows `GET / — Blocked By VI Safety` on `adblock.turtlecute.org` while the old page stays visible; also after popup **Block**). Fix direction: redirect the blocked `main_frame` to an extension block page (`redirectUrl`) instead of `cancel` | `src/background/background.firefox.js` | v0.4.1 (user decision 2026-12-05: keep for later) | to write |
| B-14 | Edge only: after popup **Allow** / **Block** / master toggle the popup shrinks (~75 %, fonts included) — `popup.js` called `location.reload()` inside the open popup and Edge re-renders it at a different scale; Chrome unaffected. CSS is fixed px — **reproduced manually 2026-12-05** (user) | `src/popup/popup.js` | ✅ fixed 2026-12-05 (manual re-test pending on Edge) | manual (no DOM in Jest) |
