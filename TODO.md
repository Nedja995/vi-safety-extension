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

- [ ] `[DECISION]` AD-14 *White-Label Branding*: per-brand `brands/<id>/` (`brand.json`, icon, locale overrides, `theme.css`) merged by the build into the shared `src/` (user 2026-12-05: discuss after a good extension is published). Design notes and open questions: `docs/white-label.md`.

---

## v0.5.0 — Rule Updates, Advanced Blocking & Device Sync 📋 Planned (future)

### v0.5.3 — Large Lists & Device Sync (not scheduled)

- [ ] `[DECISION]` Decide when lists outgrow `storage.sync` (~400 domains per list, 8 KB per item): move allowlist/blocklist to `storage.local` (option B, user 2026-12-05) and add device sync on top — chunked mirror across several `storage.sync` keys (≤ 100 KB total) or an own account/backend or export/import file. Needs an AD-04 change and a one-time migration from `sync`.

### v0.5.2 — Advanced Blocking (user goal 2026-12-05, not scheduled)

- [ ] Ads on video-streaming sites (pop-unders, click-hijack overlays, injected players): needs scriptlets (MAIN-world scripts, `scripting.registerContentScripts`), procedural filters (`:has-text` etc. — AD-12 drops them) and extra lists (e.g. uBlock filters, AdGuard) — licence check per list (AD-11).
- [ ] More ad / tracker categories: extra lists within the static-rule budget (AD-11, 30,000 guaranteed rules).
- [ ] Fingerprinting protection (canvas / WebGL / audio / navigator): MAIN-world scripts at `document_start`; needs an ADR (compatibility vs. protection).

### v0.5.1 — Remote Rule Updates & Rule-List Protection

> Facts (checked 2026-12-04): Chrome Web Store and Firefox AMO forbid obfuscated code; minification is allowed (AMO: with source submission). MV3 forbids remotely hosted **code** but allows fetching **data** such as rule lists. `declarativeNetRequest` rules must be plain JSON the browser can read — anything shipped in the package is readable by anyone.

- [ ] `[DECISION]` Rule-list protection — proposal 2026-12-04: anything shipped in the package (incl. `block_rules.json`) is readable and obfuscation would get the extension rejected; protect the *value* instead — a curated list delivered as signed remote data updates (allowed under MV3), legal protection (`LICENSE`, copyright, DMCA), optionally hashed domain lists for the overlay / Firefox path. Not scheduled before v0.5.0. Decide what to protect and how: curated list as the product + fast updates; legal protection (`LICENSE`, copyright headers, DMCA); optional hashed domain lists for the overlay / Firefox path (hides casual reading only — domains can be recovered by dictionary).
- [ ] Remote rule updates as data, not code: fetch a signed list from an own endpoint, verify the signature in the extension, store in `storage.local`, apply via `updateDynamicRules` (MV3) / storage-backed lists (Firefox); respect dynamic-rule quotas.
- [ ] Category toggles (malware, phishing, …) get their domain lists as remote signed data with the rule updates above — today saved but unused (moved from v0.3.1, user decision 2026-12-05).
- [ ] No browsing data leaves the device: the update request carries no URLs or history (AD-06); record the endpoint and payload in a new ADR.

---

## v0.4.0 — Cross-Browser Packaging & CI (`scripts/`, `.github/`) 📋 Planned

### v0.4.3 — Release Metadata

- [x] Single version source: `package.json` `version` injected into all manifests at build time; `EXTENSION_VERSION` removed (AD-01). Done 2026-12-05, commit `6ca379b`; user: Windows build OK, popup footer shows `v0.4.1`.
  - Plan (2026-12-05, user chose `0.4.1` on 2026-12-05; step 1 also covers the `package-lock.json` root `version`) — all steps done:
    1. `package.json` `version` `1.0.0` → `0.4.1` (the active sub-version; proposed).
    2. `webpack.config.js` (AD-01): the manifest copy pattern gets a `transform` that writes `package.json` `version` into `manifest.json`; the `"version"` field is removed from the four `src/manifest/*.json`, so no stale copy remains.
    3. `src/popup/popup.js`: footer reads `runtime.getManifest().version`; `EXTENSION_VERSION` removed from `src/shared/constants.js` (its only user) — no build-time define needed, Jest unaffected.
    4. Verify: `npm test`, `npm run lint`, webpack build of all targets → `version` in each `dist/<target>/manifest.json` = `package.json`; `web-ext lint` 0 errors; popup footer shows `v0.4.1` (user, manual).
    5. Docs: AD-01 note, AGENTS.md (version source), handoff §1 *Version numbers* line.
- [ ] User only, not scheduled: the GitHub token in the local `origin` URL stays (user decision 2026-12-05, re-confirmed after the repo became public). Checked 2026-12-05: it is only in the local `.git/config` — not in any tracked file or in the 36 commits of history. To remove later: revoke it on GitHub, `git remote set-url origin https://github.com/Nedja995/vi-safety-extension.git`, sign in once on `git push` (Git Credential Manager).
- [x] `src/options/options.js` still assigns `innerHTML` (category rows, list reset) — replace with DOM construction before store submission; `web-ext lint` / AMO review flag `innerHTML` assignments (finding 2026-12-05).
  - Done 2026-12-05 (`web-ext lint`: `UNSAFE_VAR_ASSIGNMENT` gone; open: user Options page check): `render()` builds each category row (`createCategoryRow()`) with `createElement` / `textContent` (same classes, `data-cat`, `checked`); both list resets use `replaceChildren()`. Same DOM as today, so `options.css` is unchanged. Verify: `npm run lint`, Firefox build + `web-ext lint` → `UNSAFE_VAR_ASSIGNMENT` gone; user: Options page shows the 5 category toggles, toggling saves, lists render and remove.
- [x] `web-ext lint` (Firefox build) warns `COINMINER_USAGE_DETECTED` in `rules/easyprivacy.json` — check whether AMO review accepts it or the matching rule text must be avoided (finding 2026-12-05, B-12 session).
  - Done 2026-12-05 (user — option A): false positive kept and documented — addons-linter regex `/coinhive(\.min)?\.js/` matches the EasyPrivacy block rule `/coinhive.min.js`; a warning only. AD-11 Status, `README.md` AMO reviewer note.
- [x] `web-ext lint` (Firefox build) warns `MISSING_DATA_COLLECTION_PERMISSIONS` — the gecko manifest needs `browser_specific_settings.gecko.data_collection_permissions` for new AMO submissions (finding 2026-12-05, v0.4.3 session; not caused by the version change).
  - Done 2026-12-05 (`web-ext lint` 0 errors, warning gone; open: user `npm run fx:run`): `src/manifest/manifest.firefox.json` `gecko` gets `"data_collection_permissions": { "required": ["none"] }` — the extension transmits nothing (AD-06). `strict_min_version` stays `128.0`: Firefox 140+ shows the consent text, 128–139 ignore the key (≤ 127 would reject it). Verify: Firefox webpack build + `web-ext lint` → warning gone, 0 errors; user: `npm run fx:run` loads without a manifest error.
- [x] Replace manifest placeholders: `author` (`Your Name`), `homepage_url` (`yourorg`), Firefox gecko id (`vi-safety@yourorg.com`).
  - Done 2026-12-05 (user values; open: user `npm run fx:run` with the new ID): `author` → `ViTec` in all 4 `src/manifest/*.json`; `homepage_url` → `https://github.com/Nedja995/vi-safety-extension` in all 4 (added to edge / safari); `gecko.id` → `vi-safety@vitec` (Firefox treats local installs as a new add-on — test settings reset). Verify: build all targets, `web-ext lint` 0 errors.
- [x] `vi_block_count` (`STORAGE_KEYS.BLOCK_COUNT`) is no longer incremented on any target since Firefox moved to DNR — remove it with its `GET_STATE` / `GET_STATS` fields and the popup fallback, or give it a meaning (finding 2026-12-05).
  - Done 2026-12-05 (user: remove): `src/shared/constants.js` — `STORAGE_KEYS.BLOCK_COUNT` and its default; `src/background/service-worker.js`, `src/background/background.firefox.js` — `blockCount` in `GET_STATE` / `GET_STATS`; `src/popup/popup.js` — the `blockCount ?? 0` fallback becomes `0` until the page count renders. A stored `vi_block_count` stays orphaned in existing profiles (value 0, harmless). Docs: AD-05 Status line. Verify: `npm test`, `npm run lint`, builds.
- [x] Permissions policy ADR; remove unused MV3 permissions (`notifications`, `declarativeNetRequestWithHostAccess`) unless a feature needs them — `scripting` is used by element hiding (AD-12).
  - Done 2026-12-05 (user — option A; open: user manual checks below): new AD-13 *Permissions Policy* (one row per permission: target, API, user) + AGENTS.md ADR index row; remove `notifications` (all 4 manifests, no API use), `declarativeNetRequestWithHostAccess` (chrome / edge / safari — redundant next to `declarativeNetRequest` + `<all_urls>` host permissions), `activeTab` (firefox — only MV3 `getMatchedRules` needs it). Keep `tabs`. Verify: builds, `web-ext lint` 0 errors; user: Chrome popup page count, blocking and block page; Firefox loads, blocks, block page.
- [x] `[DECISION]` Root `public/` for files copied as-is (`_locales/`, icons, maybe `rules/*.json`) vs. everything under `src/` (today, AD-01). Styles stay colocated with their page in `src/`. If adopted: `webpack.config.js` copy paths, `generate-icons.js` output, README/AGENTS trees, AD-01 changed-decision note.
  - Decided 2026-12-05 (user delegated the choice): keep everything under `src/` (AD-01). A type-based `public/` / `assets/` folder would only move paths; white-labeling needs a per-brand folder instead — v0.8.0, `docs/white-label.md`.

### v0.4.2 — CI Pipeline & Automated Linting

- [x] Verify `.github/workflows/ci.yml` runs `npm test`, `npm run lint`, and `npm run build:all` on every push (Node 22.x / 24.x since 2026-12-04) — verified 2026-12-05 on GitHub Actions run 47545060863 (`f7aea9a`): Lint & Test on Node 22.x / 24.x, Build chrome / edge / firefox / safari, Firefox AMO Lint — all 7 jobs green; the last 8 runs on `main` are green.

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
- [ ] Verify Safari supports `setExtensionActionOptions` (badge), `getMatchedRules` and `regexSubstitution` redirects (AD-05, AD-10). Research 2026-12-05 (MDN browser-compat-data, to confirm on the Mac): DNR 15, `getMatchedRules` 15.4, `setExtensionActionOptions` 16.4, `updateDynamicRules` / redirect 15.4, `requestDomains` 16.4, `scripting.insertCSS` `origin` 18; `regexSubstitution` / `extensionPath` not listed. Risks: `initiatorDomains` / `excludedInitiatorDomains` need Safari 26 (971 / 161 list rules use them — older Safari could ignore the condition and over-block); the `responseHeaders` condition is unsupported (9 list rules); `manifest.safari.json` has the placeholder `"key": "YOUR_SAFARI_PUBLIC_KEY_HERE"`.
- [ ] Test Safari build (`npm run build:safari`) and Xcode conversion (`xcrun safari-web-extension-converter`). The `README.md` converter example still uses the placeholder `--bundle-identifier com.yourorg.vi-safety` — choose the real bundle ID on the Mac (finding 2026-12-05). Also check the block page redirect: Safari now has `declarativeNetRequest` only (AD-13), and redirects need the site access the user grants in Safari.

---

## Open Bugs Register

Only unresolved bugs. Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07). Closed bugs: `CHANGELOG.md` → Closed Bugs Register; won't-fix also in the handoff Do-Not-Raise list.

| ID | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | — |
