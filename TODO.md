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
- [ ] `src/options/options.js` still assigns `innerHTML` (category rows, list reset) — replace with DOM construction before store submission; `web-ext lint` / AMO review flag `innerHTML` assignments (finding 2026-12-05).
- [ ] Replace manifest placeholders: `author` (`Your Name`), `homepage_url` (`yourorg`), Firefox gecko id (`vi-safety@yourorg.com`).
- [ ] Permissions policy ADR; remove unused MV3 permissions (`notifications`, `declarativeNetRequestWithHostAccess`) unless a feature needs them — `scripting` is used by element hiding (AD-12).
- [ ] `[DECISION]` Root `public/` for files copied as-is (`_locales/`, icons, maybe `rules/*.json`) vs. everything under `src/` (today, AD-01). Styles stay colocated with their page in `src/`. If adopted: `webpack.config.js` copy paths, `generate-icons.js` output, README/AGENTS trees, AD-01 changed-decision note.

### Later — Advanced Blocking (user goal 2026-12-05, not scheduled)

- [ ] Ads on video-streaming sites (pop-unders, click-hijack overlays, injected players): needs scriptlets (MAIN-world scripts, `scripting.registerContentScripts`), procedural filters (`:has-text` etc. — AD-12 drops them) and extra lists (e.g. uBlock filters, AdGuard) — licence check per list (AD-11).
- [ ] More ad / tracker categories: extra lists within the static-rule budget (AD-11, 30,000 guaranteed rules).
- [ ] Fingerprinting protection (canvas / WebGL / audio / navigator): MAIN-world scripts at `document_start`; needs an ADR (compatibility vs. protection).

### Later — Large Lists & Device Sync (not scheduled)

- [ ] `[DECISION]` Decide when lists outgrow `storage.sync` (~400 domains per list, 8 KB per item): move allowlist/blocklist to `storage.local` (option B, user 2026-12-05) and add device sync on top — chunked mirror across several `storage.sync` keys (≤ 100 KB total) or an own account/backend or export/import file. Needs an AD-04 change and a one-time migration from `sync`.

### v0.4.2 — CI Pipeline & Automated Linting

- [ ] Verify `.github/workflows/ci.yml` runs `npm test`, `npm run lint`, and `npm run build:all` on every push (Node 22.x / 24.x since 2026-12-04).

### v0.4.1 — Firefox MV2 & Safari MV3 Target Parity

- [ ] Fix B-12: Firefox redirects a blocked page to an extension block page instead of cancelling the request.
- [ ] Test Firefox MV2 build (`npm run build:firefox`) with `web-ext` (`webRequest.onBeforeRequest` blocking + `webextension-polyfill` swap).
- [ ] Firefox applies no ad / tracker rules — only the user blocklist on `main_frame` (finding 2026-12-05): verify Firefox `declarativeNetRequest` support in MV2 or apply the same list via `webRequest`.
- [ ] Firefox element hiding (AD-12): `tabs.insertCSS` with `cssOrigin: 'user'` in `background.firefox.js`.
- [ ] Verify Safari supports `setExtensionActionOptions` (badge), `getMatchedRules` and `regexSubstitution` redirects (AD-05, AD-10).
- [ ] Test Safari build (`npm run build:safari`) and Xcode conversion (`xcrun safari-web-extension-converter`).

---

## v0.3.0 — Block Overlay, Dynamic Rules & Benchmarks 🔄 In Progress

### v0.3.2 — Cosmetic Hiding & Adblock Benchmark Tuning

- [x] Element hiding (option A, user 2026-12-05 — AD-12): `cosmetic.json` from EasyList / EasyPrivacy, user stylesheet inserted by the background (`scripting.insertCSS`, `origin: 'USER'`); replaces the planned `src/utils/dom-utils.js`.
- [x] **Manual check** (Chrome / Edge) — **passed** 2026-12-05 (user): an ad-heavy site shows fewer empty ad boxes than with protection OFF; an allowlisted site looks unchanged.
- [x] Add a real ad / tracker list (option A, user 2026-12-05): EasyList + EasyPrivacy as static rulesets `easylist`, `easyprivacy` (AD-11); 13,131 static rules; user rules above list priorities (AD-05).
- [x] Repository licence: `LICENSE` MIT © 2026 ViTec (user 2026-12-05); list files CC BY-SA 3.0 (`THIRD_PARTY_NOTICES.md`).
- [x] **Manual check** (Chrome / Edge) — **passed** 2026-12-05 (user: 79 blocked on `adblock.turtlecute.org`): ad-heavy site → badge and *Blocked on this page* count ads; allowlisted site → 0 and the site works; toggle OFF → nothing blocked; `npm run rules:update` runs after installing the devDependency.
- [x] Test against *AdBlock Tester* and *Can You Block It* — **passed** 2026-12-05 (user); `src/content/content.js` overlay built without `innerHTML` (`createElement` + `textContent`), CSS classes already prefixed `vi-` — overlay verified in headless Chrome.

---

## Open Bugs Register

Only unresolved bugs. Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07). Closed bugs: `CHANGELOG.md` → Closed Bugs Register; won't-fix also in the handoff Do-Not-Raise list.

| ID | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | — |
| B-12 | Firefox: blocking a site and pressing **F5** looks like "nothing happens" — DevTools → Network shows the request **was blocked**, but cancelling a reload leaves the old page on screen. A fresh navigation shows Firefox's error page; after an extension reload the overlay appears instead. **Reproduced manually 2026-12-05** (again after the B-01 fix: DevTools shows `GET / — Blocked By VI Safety` on `adblock.turtlecute.org` while the old page stays visible; also after popup **Block**). Fix direction: redirect the blocked `main_frame` to an extension block page (`redirectUrl`) instead of `cancel` | `src/background/background.firefox.js` | v0.4.1 (user decision 2026-12-05: keep for later) | to write |
