# TODO — Vi-Safety Extension Roadmap

> **Versioning & Sorting Rule:**
>
> - Group work into parent milestones (`0.2.0`, `0.3.0`) and self-contained sub-versions (`0.2.2`, `0.2.3`).
> - List versions **newest-first** (top to bottom).
> - Once a sub-version is completed, move it to `CHANGELOG.md` and remove it from this file.

---

## v0.4.0 — Cross-Browser Packaging & CI (`scripts/`, `.github/`) 📋 Planned

### v0.4.2 — CI Pipeline & Automated Linting

- [ ] Verify `.github/workflows/ci.yml` runs `npm test`, `npm run lint`, and `npm run build:all` on every push.

### v0.4.1 — Firefox MV2 & Safari MV3 Target Parity

- [ ] Test Firefox MV2 build (`npm run build:firefox`) with `web-ext` (`webRequest.onBeforeRequest` blocking + `webextension-polyfill` swap).
- [ ] Test Safari build (`npm run build:safari`) and Xcode conversion (`xcrun safari-web-extension-converter`).

---

## v0.3.0 — Block Overlay, Dynamic Rules & Benchmarks 📋 Planned

### v0.3.2 — Cosmetic Hiding & Adblock Benchmark Tuning

- [ ] Test against *AdBlock Tester* and *Can You Block It*; refine `src/content/content.js` and `src/utils/dom-utils.js` (zero `innerHTML`, prefixed CSS classes).

### v0.3.1 — Block Warning Overlay & Dynamic Rule Sync

- [ ] Verify `document_start` block overlay in `src/content/content.js` when *"Show block warning page"* is ON vs. silent block when OFF.
- [ ] Verify `updateDynamicRules` sync stays within MV3 rule quotas.

---

## v0.2.0 — Core Storage, UI Controls & Host Blocking 🔄 In Progress

### v0.2.4 — Automated Jest Unit Tests (`tests/unit/`)

- [ ] Expand `tests/unit/rules.test.js` for URL normalization, subdomain matching, and allowlist precedence.
- [ ] Expand `tests/unit/storage.test.js` for `storage.sync` persistence, item removal, and fail-open error handling.

### v0.2.3 — MV3 Service Worker Wakeup & Large List Scaling

- [ ] Verify MV3 `service-worker.js` re-hydrates rules cleanly after idle termination (~45s).
- [ ] Verify large domain list handling respects `storage.sync` quota limits (offload large sets to `storage.local` / `IndexedDB` if needed).

### v0.2.2 — Repo Hygiene & URL Normalization Audit

- [ ] Check `scripts/build.js` and `webpack.config.js` to confirm whether root `_locales/` and `icons/icon.png` are unused duplicates, and remove unused copies.
- [ ] Verify Settings/Popup input normalization handles pasted URLs (`https://example.com`) vs. bare domains (`example.com`) and subdomains.

---

## Open Bugs Register

| ID   | Description                    | Module | Target | Guarding Test |
| :--- | :----------------------------- | :----- | :----- | :------------ |
| *—*  | *No open bugs registered yet.* | *—*    | *—*    | *—*           |
