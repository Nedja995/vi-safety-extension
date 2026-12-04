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
- [ ] Replace manifest placeholders: `author` (`Your Name`), `homepage_url` (`yourorg`), Firefox gecko id (`vi-safety@yourorg.com`).
- [ ] Permissions policy ADR; remove unused MV3 permissions (`scripting`, `notifications`, `declarativeNetRequestWithHostAccess`) unless a feature needs them.
- [ ] Decide: root `public/` for files copied as-is (`_locales/`, icons, maybe `rules/*.json`) vs. everything under `src/` (today, AD-01). Styles stay colocated with their page in `src/`. If adopted: `webpack.config.js` copy paths, `generate-icons.js` output, README/AGENTS trees, AD-01 changed-decision note.

### v0.4.2 — CI Pipeline & Automated Linting

- [ ] Verify `.github/workflows/ci.yml` runs `npm test`, `npm run lint`, and `npm run build:all` on every push (Node 22.x / 24.x since 2026-12-04).

### v0.4.1 — Firefox MV2 & Safari MV3 Target Parity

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

### v0.2.2 — Repo Hygiene & URL Normalization Audit

- [x] *(Pre-work 2026-12-04)* Root `_locales/` was the build source and a byte-identical duplicate of `src/_locales/` → builds now copy `src/_locales/`, root copy removed.
- [x] Root `icons/icon.png` and root `assets/icons/icon.svg` (identical to `src/assets/icons/icon.svg`) were referenced by nothing → removed (2026-12-04).
- [x] `scripts/build.js` dead plain-copy fallback removed (2026-12-04).
- [x] Unused scaffold `src/utils/dom-utils.js` removed (2026-12-04).
- [ ] Verify Settings/Popup input normalization handles pasted URLs (`https://example.com`) vs. bare domains (`example.com`) and subdomains.
- [ ] `test.failing` tests, then fixes, for B-01 … B-03 (register below; B-04 is won't-fix).
- [ ] ADR for matching semantics: `www.` stripping, suffix match, allowlist precedence, invalid input, trailing dot, IDN/punycode.

---

## Open Bugs Register

Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07).

| ID   | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-01 | `BLOCK_SITE` does not remove the host from the allowlist; allowlist wins → **Block** on an allowed site does nothing | `src/background/` (both) | v0.2.2 | to write |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | v0.2.2 | to write |
| B-03 | `normaliseHost` returns raw input when URL parsing fails (`"exa mple.com"`), trailing dot kept; `options.js` renders entries via unescaped `innerHTML` | `src/shared/rules.js`, `src/options/` | v0.2.2 | to write |
| B-04 | `GET_STATE` treats non-web tabs as sites: on `chrome://extensions` `normaliseHost` returns `extensions`, and the popup offers Allow/Block for it — needs an http/https check in `src/shared/rules.js` | `src/shared/rules.js`, `src/background/` | **Won't fix** (user decision 2026-12-04) — do not re-raise | — |
