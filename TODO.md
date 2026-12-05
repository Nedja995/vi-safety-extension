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

- [ ] Verify MV3 `service-worker.js` re-hydrates rules cleanly after idle termination (~45s).
- [ ] Verify large domain list handling respects `storage.sync` quota limits (offload large sets to `storage.local` / `IndexedDB` if needed).
- [ ] Decide the `storage.js` fallback: today a failed `sync` write silently goes to `storage.local`, while reads prefer `sync` — the stores diverge.
- [ ] Add fail-open guards (AD-06) to Firefox `onBeforeRequest`, `popup.js`, `options.js`.
- [ ] B-11: re-test overlay **Allow This Site** on `testsite.studio` after the B-01 fix; if it still fails, check the `storage.js` fallback above.

### v0.2.2 — Repo Hygiene & URL Normalization Audit

- [x] *(Pre-work 2026-12-04)* Root `_locales/` was the build source and a byte-identical duplicate of `src/_locales/` → builds now copy `src/_locales/`, root copy removed.
- [x] Root `icons/icon.png` and root `assets/icons/icon.svg` (identical to `src/assets/icons/icon.svg`) were referenced by nothing → removed (2026-12-04).
- [x] `scripts/build.js` dead plain-copy fallback removed (2026-12-04).
- [x] Unused scaffold `src/utils/dom-utils.js` removed (2026-12-04).
- [x] Verify Settings/Popup input normalization handles pasted URLs (`https://example.com`) vs. bare domains (`example.com`) and subdomains. → manual test 2026-12-04 (user): works, incl. `https://www.testsite.studio/` and `/about` paths; trailing dot (`testsite.studio.`) is **not** blocked (B-03).
  - Manual test round 2 (2026-12-04, user): www/no-www both directions, uppercase, spaces, `:443`, `site.studio` vs `testsite.studio`, remove-entry, in-page navigation → expected. `?q=1#top` once **not** blocked (B-06?). Allowlist + blocklist same host → **blocked** (B-07). Invalid input stored raw: `exa%20mple.com`, `testsite`, `http://`, and a comma-separated line as one entry (B-03). `google.com` blocked; `maps.google.com` → redirect to `www.google.com/maps` **not** blocked (B-05/B-06?). IDN: `münchen.de` stored as `xn--mnchen-3ya.de` (correct punycode) — the site redirects to `muenchen.de`, a different domain, so not blocked is expected.
  - Manual test round 3 (2026-12-04, user, Chrome + Edge): Go Back, master toggle, persistence after browser restart, Reset to Defaults, service-worker stop/wake → work. Overlay **Allow This Site** works on `adblock.turtlecute.org`, **not** on `testsite.studio` (details pending). Static rules ignore the master toggle (B-08). Blocked counter stays 0 (B-09). `npm run fx:run` fails (B-10). Firefox: counter works, blocking unreliable (details pending).
- [x] Refactor without behaviour change: list updates and the overlay decision moved into `src/shared/rules.js` (`blockHost`, `allowHost`, `shouldShowOverlay`) so they can be unit-tested (2026-12-05).
- [x] `test.failing` tests for B-01, B-03, B-07 in `tests/unit/rules.test.js` — all 8 pass today, i.e. the bugs are present (2026-12-05).
- [x] Fix B-01 (incl. Options **Add**: adding to one list removes the host from the other), test switched to `test` (2026-12-05).
- [x] Fix B-03: strip trailing dot; reject invalid input (`''`) and ignore it in popup/Options; render list entries with `textContent` instead of `innerHTML`; switch tests to `test` (2026-12-05). Raw entries stored before the fix stay in the lists (never match) until removed.
- [x] Fix B-07 (`shouldShowOverlay` respects `isAllowed`), test switched to `test` (2026-12-05).
- [x] Fix B-06: attach the overlay to `document.documentElement` (2026-12-05) — **manual check pending** (needs a DOM; Jest runs in Node without one): Google homepage blocked on every refresh.
- [ ] Manual re-test on Chrome/Edge/Firefox: popup Allow → Block (site only in Blocklist, blocked); Options add to Allowlist a blocklisted site (moves over, loads); test round 2 #9; Google homepage (after B-06). Hosts already in both lists from earlier tests stay there until removed or re-added — clean them up first.
- [x] ADR for matching semantics → `docs/architecture.md` AD-09 (2026-12-05; single-label hosts accepted, user decision) (manual results 2026-12-04 in the Verify item above): `www.` stripping, suffix match, allowlist precedence, invalid input, trailing dot, IDN/punycode.

---

## Open Bugs Register

Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07).

| ID   | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-01 | A host can end up in **both** lists: popup **Block** (`BLOCK_SITE`) does not remove it from the allowlist, and Options **Add** to one list never removes it from the other. Then Chrome/Edge block it (overlay ignores the allowlist, B-07) while Firefox allows it (allowlist checked first) — inconsistent results across browsers — **reproduced manually 2026-12-04/05** (popup Allow → Block; Firefox tests) | `src/background/` (both), `src/options/options.js` | ✅ fixed 2026-12-05 | `blockHost` B-01 (`test`); manual re-test **passed** on Chrome/Edge 2026-12-05 |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | — |
| B-03 | `normaliseHost` returns raw input when URL parsing fails (`"exa mple.com"`), trailing dot kept (**reproduced manually 2026-12-04**: `testsite.studio.` not blocked); `options.js` renders entries via unescaped `innerHTML` | `src/shared/rules.js`, `src/options/`, `src/popup/`, `src/background/` (both) | ✅ fixed 2026-12-05 (manual re-test pending: test round 2 #9) | 7 × B-03 in `rules.test.js` (`test`) |
| B-04 | `GET_STATE` treats non-web tabs as sites: on `chrome://extensions` `normaliseHost` returns `extensions`, and the popup offers Allow/Block for it — needs an http/https check in `src/shared/rules.js` | `src/shared/rules.js`, `src/background/` | **Won't fix** (user decision 2026-12-04) — do not re-raise | — |
| B-05 | Content script asks `GET_STATE`, but the background answers for the **active tab** (`tabs.query({active, currentWindow})`), not the tab that sent the message (`sender.tab`) — a page loading in a background tab or another window is checked against the wrong host | `src/background/` (both) | v0.3.1 | to write |
| B-06 | Overlay can silently fail to attach: at `document_start` `document.body` may not exist yet, and `document.body?.prepend(overlay)` then does nothing (page stays visible, scrolling disabled). **Reproduced manually 2026-12-04**: `google.com` homepage blocked only on every 3rd–5th refresh (timing race); also explains test 5 and Google Maps. Fix: attach to `document.documentElement` or wait for `<body>` (`DOMContentLoaded` / `MutationObserver`) | `src/content/content.js` | ✅ fixed 2026-12-05 (manual re-test pending: Google homepage) | manual (no DOM in Jest) |
| B-07 | MV3 overlay ignores the allowlist: `content.js` shows the overlay when `isBlocked`, without checking `isAllowed` — a host in both lists is blocked (Options adds to the allowlist without removing from the blocklist) — **reproduced manually 2026-12-04** (test 7) | `src/content/content.js` | ✅ fixed 2026-12-05 | `shouldShowOverlay` B-07 (`test`); manual re-test **passed** on Chrome/Edge 2026-12-05 |
| B-08 | Master toggle OFF does not disable the static `declarativeNetRequest` ruleset — `adblock-tester.com` stays blocked; `SET_ENABLED` only writes storage (needs `updateEnabledRulesets`) — **reproduced manually 2026-12-04** (Chrome, Edge) | `src/background/service-worker.js` | v0.3.1 | to write |
| B-09 | Popup **Blocked** counter never increases on MV3: only `background.firefox.js` increments `vi_block_count` — **reproduced manually 2026-12-04** (Chrome, Edge; Firefox counts) | `src/background/service-worker.js` | v0.3.1 | to write |
| B-10 | `npm run fx:run` failed: `web-ext-config.mjs` had `artifactsDir` under `build` (web-ext 8.10 accepts it only top-level → "unknown option") and forced Firefox Developer Edition | `web-ext-config.mjs` | ✅ fixed 2026-12-04 (`artifactsDir` top-level, default Firefox) | `npx web-ext build` succeeds |
| B-11 | Overlay **Allow This Site** on `testsite.studio`: page reloads and stays blocked (works on `adblock.turtlecute.org`) — **reproduced manually 2026-12-04**, cause unknown: check Options lists right after the click and the service-worker console. Suspects: storage write going to `storage.local` after a `sync` quota/error (AD-04 gap), B-05 (wrong tab host) | `src/content/`, `src/shared/storage.js` | v0.2.3 (re-test after B-01) | to write |
| B-12 | Firefox: blocking a site and pressing **F5** looks like "nothing happens" — DevTools → Network shows the request **was blocked**, but cancelling a reload leaves the old page on screen. A fresh navigation shows Firefox's error page; after an extension reload the overlay appears instead. **Reproduced manually 2026-12-05** (again after the B-01 fix: DevTools shows `GET / — Blocked By VI Safety` on `adblock.turtlecute.org` while the old page stays visible; also after popup **Block**). Fix direction: redirect the blocked `main_frame` to an extension block page (`redirectUrl`) instead of `cancel` | `src/background/background.firefox.js` | v0.4.1 (user decision 2026-12-05: keep for later) | to write |
