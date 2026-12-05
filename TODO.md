# TODO — Vi-Safety Extension Roadmap

> **Versioning & Sorting Rule:**
>
> - Group work into parent milestones (`0.2.0`, `0.3.0`) and self-contained sub-versions (`0.2.2`, `0.2.3`).
> - List versions **newest-first** (top to bottom).
> - Once a sub-version is completed, move it to `CHANGELOG.md` and remove it from this file.
> - A task that only checks behaviour says **Verify**; a task for behaviour that does not exist yet says **Implement** (see `docs/session_handoff.md` → Known Gaps).

---

## v0.5.0 — Remote Rule Updates & Rule-List Protection 📋 Planned (future)

> Facts (checked 2026-12-04): Chrome Web Store and Firefox AMO forbid obfuscated code; minification is allowed (AMO: with source submission). MV3 forbids remotely hosted **code** but allows fetching **data** such as rule lists. `declarativeNetRequest` rules must be plain JSON the browser can read — anything shipped in the package is readable by anyone.

- [ ] Decide what to protect and how (proposal in `docs/session_handoff.md` → Open Decisions): curated list as the product + fast updates; legal protection (`LICENSE`, copyright headers, DMCA); optional hashed domain lists for the overlay / Firefox path (hides casual reading only — domains can be recovered by dictionary).
- [ ] Remote rule updates as data, not code: fetch a signed list from an own endpoint, verify the signature in the extension, store in `storage.local`, apply via `updateDynamicRules` (MV3) / storage-backed lists (Firefox); respect dynamic-rule quotas.
- [ ] No browsing data leaves the device: the update request carries no URLs or history (AD-06); record the endpoint and payload in a new ADR.

---

## v0.4.0 — Cross-Browser Packaging & CI (`scripts/`, `.github/`) 📋 Planned

### v0.4.3 — Release Metadata

- [ ] Single version source: `package.json` `version` injected into all manifests and `EXTENSION_VERSION` at build time (today `1.0.0` everywhere vs. `0.2.x` in docs).
- [ ] Before making the repo public: revoke the GitHub token embedded in the `origin` URL and run `git remote set-url origin https://github.com/Nedja995/vi-safety-extension.git` (user decision 2026-12-05: keep until then).
- [ ] Replace manifest placeholders: `author` (`Your Name`), `homepage_url` (`yourorg`), Firefox gecko id (`vi-safety@yourorg.com`).
- [ ] Permissions policy ADR; remove unused MV3 permissions (`scripting`, `notifications`, `declarativeNetRequestWithHostAccess`) unless a feature needs them.
- [ ] Decide: root `public/` for files copied as-is (`_locales/`, icons, maybe `rules/*.json`) vs. everything under `src/` (today, AD-01). Styles stay colocated with their page in `src/`. If adopted: `webpack.config.js` copy paths, `generate-icons.js` output, README/AGENTS trees, AD-01 changed-decision note.

### Later — Large Lists & Device Sync (not scheduled)

- [ ] Decide when lists outgrow `storage.sync` (~400 domains per list, 8 KB per item): move allowlist/blocklist to `storage.local` (option B, user 2026-12-05) and add device sync on top — chunked mirror across several `storage.sync` keys (≤ 100 KB total) or an own account/backend or export/import file. Needs an AD-04 change and a one-time migration from `sync`.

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
- [ ] Decide the data source for category toggles (malware, phishing, …) — today saved but unused.
- [ ] Fix B-05: `GET_STATE` answers for `sender.tab`, not the active tab.
- [ ] Fix B-08: master toggle also enables/disables the static ruleset (`updateEnabledRulesets`).
- [ ] Fix B-09: count blocked pages on MV3.

---

## v0.2.0 — Core Storage, UI Controls & Host Blocking 🔄 In Progress

### v0.2.4 — Automated Jest Unit Tests (`tests/unit/`)

- [ ] Expand `tests/unit/rules.test.js` for URL normalization, subdomain matching, and allowlist precedence.
- [ ] Expand `tests/unit/storage.test.js` for `storage.sync` persistence, item removal, and fail-open error handling.
- [x] `jest.config.js` coverage threshold met (84 % lines) after removing the untested scaffold `dom-utils.js` (2026-12-04).

### v0.2.3 — MV3 Service Worker Wakeup, Storage & Fail-Open

- [ ] Verify MV3 `service-worker.js` re-hydrates rules cleanly after idle termination (~45s). Manual (Chrome/Edge): block a site, stop the worker (`chrome://serviceworker-internals` → **Stop**, or wait ~45 s idle), open the popup and reload the site → state and overlay still correct.
- [ ] Verify large domain list handling respects `storage.sync` quota limits (B-13: failed writes are now visible; offloading large sets is *Later — Large Lists & Device Sync*). Manual (Chrome): service-worker console → `chrome.storage.sync.set({ vi_blocklist: Array.from({ length: 365 }, (_, i) =>`site${i}.example.com`) })`; in Options add long domains until "Not saved — browser storage limit reached" appears, input keeps its text, reopening Options shows the stored list; clean up with `chrome.storage.sync.set({ vi_blocklist: [] })`.
- [x] Decide the `storage.js` fallback → option A, sync only (user, 2026-12-05; AD-04). Fixed as B-13: a failed write is reported in Options/popup, a failed read falls back to defaults (2026-12-05).
- [x] Add fail-open guards (AD-06) to Firefox `onBeforeRequest`, `popup.js`, `options.js` (2026-12-05) — manual check: popup shows **Unavailable** when the background does not answer.
- [x] B-11: re-test overlay **Allow This Site** on `testsite.studio` after the B-01 fix → **passed** on Chrome/Edge (user, 2026-12-05); not reproducible, closed.

---

## Open Bugs Register

Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07).

| ID | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-01 | A host can end up in **both** lists: popup **Block** (`BLOCK_SITE`) does not remove it from the allowlist, and Options **Add** to one list never removes it from the other. Then Chrome/Edge block it (overlay ignores the allowlist, B-07) while Firefox allows it (allowlist checked first) — inconsistent results across browsers — **reproduced manually 2026-12-04/05** (popup Allow → Block; Firefox tests) | `src/background/` (both), `src/options/options.js` | ✅ fixed 2026-12-05 | `blockHost` B-01 (`test`); manual re-test **passed** on Chrome/Edge 2026-12-05 |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | — |
| B-03 | `normaliseHost` returns raw input when URL parsing fails (`"exa mple.com"`), trailing dot kept (**reproduced manually 2026-12-04**: `testsite.studio.` not blocked); `options.js` renders entries via unescaped `innerHTML` | `src/shared/rules.js`, `src/options/`, `src/popup/`, `src/background/` (both) | ✅ fixed 2026-12-05 | 7 × B-03 in `rules.test.js` (`test`); manual re-test **passed** on Chrome/Edge 2026-12-05 |
| B-04 | `GET_STATE` treats non-web tabs as sites: on `chrome://extensions` `normaliseHost` returns `extensions`, and the popup offers Allow/Block for it — needs an http/https check in `src/shared/rules.js` | `src/shared/rules.js`, `src/background/` | **Won't fix** (user decision 2026-12-04) — do not re-raise | — |
| B-05 | Content script asks `GET_STATE`, but the background answers for the **active tab** (`tabs.query({active, currentWindow})`), not the tab that sent the message (`sender.tab`) — a page loading in a background tab or another window is checked against the wrong host | `src/background/` (both) | v0.3.1 | to write |
| B-06 | Overlay can silently fail to attach: at `document_start` `document.body` may not exist yet, and `document.body?.prepend(overlay)` then does nothing (page stays visible, scrolling disabled). **Reproduced manually 2026-12-04**: `google.com` homepage blocked only on every 3rd–5th refresh (timing race); also explains test 5 and Google Maps. Fix: attach to `document.documentElement` or wait for `<body>` (`DOMContentLoaded` / `MutationObserver`) | `src/content/content.js` | ✅ fixed 2026-12-05 | manual (no DOM in Jest): Google homepage blocked on every refresh — **passed** on Chrome/Edge 2026-12-05 |
| B-07 | MV3 overlay ignores the allowlist: `content.js` shows the overlay when `isBlocked`, without checking `isAllowed` — a host in both lists is blocked (Options adds to the allowlist without removing from the blocklist) — **reproduced manually 2026-12-04** (test 7) | `src/content/content.js` | ✅ fixed 2026-12-05 | `shouldShowOverlay` B-07 (`test`); manual re-test **passed** on Chrome/Edge 2026-12-05 |
| B-08 | Master toggle OFF does not disable the static `declarativeNetRequest` ruleset — `adblock-tester.com` stays blocked; `SET_ENABLED` only writes storage (needs `updateEnabledRulesets`) — **reproduced manually 2026-12-04** (Chrome, Edge) | `src/background/service-worker.js` | v0.3.1 | to write |
| B-09 | Popup **Blocked** counter never increases on MV3: only `background.firefox.js` increments `vi_block_count` — **reproduced manually 2026-12-04** (Chrome, Edge; Firefox counts) | `src/background/service-worker.js` | v0.3.1 | to write |
| B-10 | `npm run fx:run` failed: `web-ext-config.mjs` had `artifactsDir` under `build` (web-ext 8.10 accepts it only top-level → "unknown option") and forced Firefox Developer Edition | `web-ext-config.mjs` | ✅ fixed 2026-12-04 (`artifactsDir` top-level, default Firefox) | `npx web-ext build` succeeds |
| B-11 | Overlay **Allow This Site** on `testsite.studio`: page reloads and stays blocked (works on `adblock.turtlecute.org`) — **reproduced manually 2026-12-04**, cause unknown: check Options lists right after the click and the service-worker console. Suspects: storage write going to `storage.local` after a `sync` quota/error (AD-04 gap), B-05 (wrong tab host) | `src/content/`, `src/shared/storage.js` | ✅ closed 2026-12-05 — not reproducible after the B-01 fix (likely cause: host in both lists, overlay ignored the allowlist — B-01/B-07); re-test **passed** on Chrome/Edge | — |
| B-12 | Firefox: blocking a site and pressing **F5** looks like "nothing happens" — DevTools → Network shows the request **was blocked**, but cancelling a reload leaves the old page on screen. A fresh navigation shows Firefox's error page; after an extension reload the overlay appears instead. **Reproduced manually 2026-12-05** (again after the B-01 fix: DevTools shows `GET / — Blocked By VI Safety` on `adblock.turtlecute.org` while the old page stays visible; also after popup **Block**). Fix direction: redirect the blocked `main_frame` to an extension block page (`redirectUrl`) instead of `cancel` | `src/background/background.firefox.js` | v0.4.1 (user decision 2026-12-05: keep for later) | to write |
| B-13 | Silent `storage.local` fallback: when a `storage.sync` write throws (e.g. `QUOTA_BYTES_PER_ITEM` 8 KB → a list of ~400+ domains), `storageSet` writes to `storage.local`, but `storageGet` keeps reading `sync` — the change is lost while Options shows "Saved ✓"; the stores diverge | `src/shared/storage.js`, `src/background/` (both), `src/options/`, `src/popup/` | ✅ fixed 2026-12-05 (user decision: option A — sync only, visible error, defaults on read error) | 2 × B-13 in `storage.test.js` (`test`) |
