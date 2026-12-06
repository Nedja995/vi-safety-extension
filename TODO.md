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

- [ ] `[DECISION]` Tiers: free — ad, tracker and privacy protection, Malware and Phishing; paid — Adult, Gambling, Violence lists and the user's own allow / block lists (user 2026-12-05, tentative). Open: user lists are free today (shipped) — moving them behind payment removes a feature from existing users; payment / licence check (store payments vs. own backend) needs an ADR and must send no browsing data (AD-06); a commercial product changes the source licence checks (AD-14, AD-11 "confirm before a commercial release").

---

## v0.5.0 — Rule Updates, Advanced Blocking & Device Sync 🔄 In Progress (v0.5.1 active since 2026-12-05)

### v0.5.3 — Large Lists & Device Sync (not scheduled)

- [ ] `[DECISION]` Decide when lists outgrow `storage.sync` (~400 domains per list, 8 KB per item): move allowlist/blocklist to `storage.local` (option B, user 2026-12-05) and add device sync on top — chunked mirror across several `storage.sync` keys (≤ 100 KB total) or an own account/backend or export/import file. Needs an AD-04 change and a one-time migration from `sync`.

### v0.5.2 — Advanced Blocking (user goal 2026-12-05, not scheduled)

- [ ] Ads on video-streaming sites (pop-unders, click-hijack overlays, injected players): needs scriptlets (MAIN-world scripts, `scripting.registerContentScripts`), procedural filters (`:has-text` etc. — AD-12 drops them) and extra lists (e.g. uBlock filters, AdGuard) — licence check per list (AD-11).
- [ ] More ad / tracker categories: extra lists within the static-rule budget (AD-11, 30,000 guaranteed rules).
- [ ] Fingerprinting protection (canvas / WebGL / audio / navigator): MAIN-world scripts at `document_start`; needs an ADR (compatibility vs. protection).

### v0.5.1 — Remote Rule Updates & Rule-List Protection

> Facts (checked 2026-12-04): Chrome Web Store and Firefox AMO forbid obfuscated code; minification is allowed (AMO: with source submission). MV3 forbids remotely hosted **code** but allows fetching **data** such as rule lists. `declarativeNetRequest` rules must be plain JSON the browser can read — anything shipped in the package is readable by anyone.

- [x] `[DECISION]` Rule-list protection — decided 2026-12-05 (user): option A — curated lists outside the public repo under their own licence, delivered as signed remote data (AD-14).
- [x] `[DECISION]` Remote list delivery details — decided 2026-12-05 (user): 1a GitHub Pages of a separate `vi-safety-lists` repo, 2a permissive sources (no copyleft), 3a signed domains-per-category envelope, 4a 12 h `alarms` + conditional GET (AD-14).
- [x] **Implement remote lists (AD-14)** — done 2026-12-06 (steps 2–8; step 1 in `vi-safety-lists`) — order:
  1. **List repository `vi-safety-lists`** (separate repo `Nedja995/vi-safety-lists`, local `F:\__STORAGE\__PROJECTS_F\vi-safety-lists`): `sources.json` (category → sources, `maxDomains`), `exclude.txt` (shared hosts never published as a whole domain), `additions/<category>.txt` (own additions), `scripts/lib.mjs` (normalise / build / sign, pure), `scripts/build.mjs` (→ `dist/lists.json`), `scripts/keygen.mjs` (ECDSA P-256 JWK pair), `test/lib.test.mjs` (`node --test`), `.github/workflows/publish.yml` (every 6 h + manual → GitHub Pages), `LICENSE` (all rights reserved, ViTec), `THIRD_PARTY_NOTICES.md`, `README.md`, `.gitignore`. Sources (2026-12-06): Phishing — PhishDestroy `list.json` (MIT; user prepared it; its `allow/allowlist.json` is exact-match and already applied upstream). Malware — Tempest Solutions `pihole_blocklists/malware.txt` (MIT per its `Install.md`, "free for personal and commercial use"; user 2026-12-06); URLhaus rejected (commercial use needs the paid API). Measured 2026-12-06: phishing 238,134 + malware 67,043 domains, `lists.json` 7.0 MB (2.2 MB gzip) — step 3 must check the 10 MB `storage.local` quota. Data licence: all rights reserved (assumption, user did not answer). Verify: `npm test`, local `npm run build` with a test key, workflow run on GitHub.
  2. `src/shared/constants.js`: `REMOTE_LISTS_URL` (`https://nedja995.github.io/vi-safety-lists/lists.json`), `REMOTE_LISTS_PUBLIC_KEY` (JWK, generated 2026-12-06), `REMOTE_LISTS_ALARM`, `REMOTE_LISTS_PERIOD_MINUTES` (720), `LOCAL_KEYS` (list record incl. ETag; last check time — separate key so a 304 does not re-apply the rules), `REMOTE_LIST_CATEGORIES` (malware, phishing), `BLOCK_PAGE_CATEGORY_PARAM`.
  3. `src/shared/storage.js`: read / write the remote list and its ETag in `storage.local` (AD-04 change: large datasets), fail-open read.
  4. New `src/shared/remote-lists.js` (pure, injected `fetch` / `crypto.subtle`): `verifyEnvelope`, `parsePayload` (version, ISO date, known categories, domains through `toRequestDomains`), `fetchRemoteLists` (conditional GET, `credentials: 'omit'`, no query; any failure or lower version → keep the stored list).
  5. `src/shared/dynamic-rules.js`: `buildCategoryRules(lists, categories, options)` — fixed ids per category, priority = user blocklist, below the allowlist; redirect / plain block page like rules 2–3.
  6. `src/background/service-worker.js`, `src/background/background.firefox.js`: top-level `alarms.onAlarm`; create the alarm on install / startup; update when stale; include category rules in the existing rule sync; resync on category toggle changes.
  7. `src/manifest/manifest.{chrome,edge,firefox,safari}.json`: `alarms` (AD-13 row in the same change).
  8. Block page (AD-10): category rules redirect to `blockpage.html?category=<id>#<url>`; `blockpage.js` stays while that category is ON (new pure `isSiteBlocked` in `src/shared/rules.js`) — without it, reloading the block page of a category-blocked site would loop (site → redirect → block page → site), because the host is not on the user blocklist (found 2026-12-06).
  - Measured 2026-12-06 (headless Chrome 158, test extension): one dynamic rule with 305,178 `requestDomains` (×2 rules) accepted without `unlimitedStorage`; `updateDynamicRules` ~0.9 s, `testMatchOutcome` ~1 ms; 7.57 MB in `storage.local`. So category rules sync separately from the user rules (rules 1–3), only when a list, a category, the master toggle or the warning setting changes — an allow / block click must not wait ~1 s.
- [x] Tests (2026-12-06): new `tests/unit/remote-lists.test.js` (key pair generated in the test: valid envelope accepted; tampered payload, wrong signature, lower version, malformed JSON, fetch error, 304 → stored list kept; invalid domains dropped; request has no query and `credentials: 'omit'`); `dynamic-rules.test.js` (category rules, toggles OFF → none, allowlist wins); `service-worker.test.js`, `background.firefox.test.js` (alarm created, update on alarm, resync on toggle).
- [x] Verify — **all 9 manual checks passed on Chrome and Firefox** (user, 2026-12-06); automated done 2026-12-06 (`docs/session_handoff.md` §2). Manual (user, Windows, after `npm run build:all`; Chrome: `chrome://extensions` → Load unpacked `dist\chrome`; Firefox: `about:debugging` → Load Temporary Add-on `dist\firefox\manifest.json`). Test domains (reserved `.example`, never resolve): `phishing-test.vi-safety.example`, `malware-test.vi-safety.example`.
  - [x] 1. List saved — DevTools of the background (Chrome: service worker → Application → Extension storage → Local; Firefox: Inspect → Storage → Extension Storage): `vi_remote_lists` + `vi_remote_lists_checked_at`; console without *Category sync failed* (Chrome / Firefox)
  - [x] 2. `http://phishing-test.vi-safety.example/` → block page, address has `?category=phishing` (Chrome / Firefox)
  - [x] 3. `http://malware-test.vi-safety.example/` → block page, `category=malware` (Chrome / Firefox)
  - [x] 4. F5 on the block page → stays, no flicker (Chrome / Firefox)
  - [x] 5. Options → Phishing OFF → phishing test URL → browser error *can't be reached*; Phishing back ON (Chrome / Firefox)
  - [x] 6. Malware block page → **Allow site** → *can't be reached*; remove it from the allowlist in Options → block page again (Chrome / Firefox)
  - [x] 7. Options → warning page OFF → phishing test URL → Chrome: browser *blocked* error; Firefox: plain block page without buttons; warning page back ON
  - [x] 8. Offline — Chrome: network off, restart the browser, phishing test URL → block page. Firefox: network off, **Reload** the add-on in `about:debugging`, phishing test URL → block page
  - [x] 9. Everyday sites (search, video, bank) load normally (Chrome / Firefox)
- [x] Docs (2026-12-06): AD-04, AD-05, AD-06, AD-10, AD-13 `alarms` row, AD-14 Status; `README.md` Blocking Strategy; `CHANGELOG.md`.
- [x] Category toggles: Phishing and Malware get their domain lists from the remote lists above; Adult, Gambling, Violence stay saved but unused until their sources are chosen (licence check each).
- [x] No browsing data leaves the device: the update request carries no URLs or history (AD-06, AD-14) — covered by the tests above.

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
- [ ] Verify Safari supports `setExtensionActionOptions` (badge), `getMatchedRules` and `regexSubstitution` redirects (AD-05, AD-10). Research 2026-12-05 (MDN browser-compat-data, to confirm on the Mac): DNR 15, `getMatchedRules` 15.4, `setExtensionActionOptions` 16.4, `updateDynamicRules` / redirect 15.4, `requestDomains` 16.4, `scripting.insertCSS` `origin` 18; `regexSubstitution` / `extensionPath` not listed. Risks: `initiatorDomains` / `excludedInitiatorDomains` need Safari 26 (971 / 161 list rules use them — older Safari could ignore the condition and over-block); the `responseHeaders` condition is unsupported (9 list rules); `manifest.safari.json` has the placeholder `"key": "YOUR_SAFARI_PUBLIC_KEY_HERE"`.
- [ ] Test Safari build (`npm run build:safari`) and Xcode conversion (`xcrun safari-web-extension-converter`). The `README.md` converter example still uses the placeholder `--bundle-identifier com.yourorg.vi-safety` — choose the real bundle ID on the Mac (finding 2026-12-05). Also check the block page redirect: Safari now has `declarativeNetRequest` only (AD-13), and redirects need the site access the user grants in Safari.

---

## Open Bugs Register

Only unresolved bugs. Candidates found by code reading (2026-12-04); each is confirmed by its `test.failing` test (AD-07). Closed bugs: `CHANGELOG.md` → Closed Bugs Register; won't-fix also in the handoff Do-Not-Raise list.

| ID | Description | Module | Target | Guarding Test |
| :--- | :--- | :--- | :--- | :--- |
| B-02 | `addToList` dedupes by suffix match → adding `sub.example.com` when `example.com` is listed is a silent no-op | `src/shared/rules.js` | **Known issue** — later version, not scheduled (user decision 2026-12-05). Harmless: the subdomain is already covered; only the "Saved ✓" message is misleading | — |
