# Architecture Decision Records (ADR) — Vi-Safety Extension

Permanent boundaries and technical decisions for **vi-safety-extension**. Contributors and AI assistants follow every ADR even where existing code does not comply yet — the **Status** line says how far the code is.

- **Status legend:** `Implemented` | `Partial (<what is missing>)` | `Not implemented`. Status lines are the single record of known gaps (documented or intended, not implemented — never "verify" these).
- **Change format:** `*(Changed YYYY-MM-DD: old → new. Reason: …)*` — never silently overwrite a past decision.
- Keep each ADR short: invariants, not tutorials. Measured numbers (tests, coverage) live only in `.agents/session_handoff.md` §2. Add new ADRs at the end and to the index in `AGENTS.md` §2.

---

## AD-01: Single-Repo, Webpack Build per Target

- **Decision:** Keep a flat `src/` + `scripts/` layout (no `packages/` monorepo). Every build goes through webpack:
  - `npm run build:<target>` / `build:all` → `scripts/build.js` → `webpack --env target=<target>` per target.
  - `webpack.config.js` bundles the entry scripts (Babel, minified), copies the target manifest, HTML/CSS, `src/rules`, `src/assets` and `src/_locales`, and for Firefox the real `webextension-polyfill` (`shared/browser-polyfill.js`). Firefox bundles `background/background.firefox.js`; MV3 targets bundle `background/service-worker.js`.
  - Version: `package.json` `version` is the single source. The manifest copy pattern's `transform` writes it into `manifest.json`; `src/manifest/*.json` carry no `version`; the popup footer reads `runtime.getManifest().version`.
  - All build inputs live under `src/`. Folders the manifests require (`_locales`, `rules`, `assets`) are copied without `noErrorOnMissing`, so a missing folder fails the build instead of producing an extension that does not load.
- **Status:** Implemented. `build.js` validates the target manifest and runs webpack per target — nothing else.
- *(Changed 2026-12-04: "Dual-build — plain copy (`build:<target>`) + webpack bundle (`build:webpack`)" → "webpack build per target". Reason: in the original scaffold `build.js` ran the plain copy and then webpack, whose `output.clean: true` deleted the plain-copy output, so dual-build never existed; commit `be27e7e` made this explicit.)*
- *(Changed 2026-12-04: plain-copy fallback kept in `build.js` as unsupported → removed. Reason: unreachable while `webpack.config.js` exists, and not a working build — content scripts use ESM `import`, `src/utils/` was not copied.)*
- *(Changed 2026-12-04: locale source root `_locales/` → `src/_locales/`; the identical root copy was removed. Reason: one source, matching the documented layout.)*
- *(Changed 2026-12-05: version in `package.json`, each `src/manifest/*.json` and `EXTENSION_VERSION` (all `1.0.0`) → `package.json` only, `0.4.1`, injected at build time. Reason: one version source, matching the docs' `0.4.x`; user chose `0.4.1`, `TODO.md` v0.4.3.)*
- *(Changed 2026-12-04: root `icons/` and `assets/` → removed; all build inputs under `src/`. Reason: referenced by nothing. A root `public/` folder for files copied as-is is an open decision, `TODO.md` v0.4.3.)*
- *(Changed 2026-12-05: root `public/` open decision → closed, everything stays under `src/`. Reason: a type-based folder only moves paths; the planned white-label build needs per-brand folders (`brands/<id>/`, `TODO.md` v0.8.0, `docs/future/draft_white-label.md`). User delegated the choice.)*

---

## AD-02: Strict Execution Context Separation

- **Decision:** Isolate browser execution environments strictly by folder:
  - `src/shared/` — Pure JS domain logic, rule matching (`rules.js`), storage wrapper (`storage.js`), and `browser-polyfill.js`. Zero `window` or `document` references.
  - `src/utils/dom-utils.js` — DOM helpers (cosmetic filtering). Allowed only in `content/`, `popup/`, and `options/`. Pure, non-DOM helpers belong in `src/shared/`.
  - `src/background/` — `service-worker.js` (MV3) and `background.firefox.js` (MV2).
  - `src/content/` — Isolated-world content scripts (`content.js`, `content.css`) injected at `document_start`. Communicates with background workers exclusively via `runtime.sendMessage`.
- **Status:** Implemented. `src/utils/` is empty — no feature needs a DOM helper yet; the block overlay is built in `content.js`.
- *(Changed 2026-12-04: scaffold `dom-utils.js` (`getRegistrableDomain`, `isWebUrl`, `svgToDataUri`, `debounce` — imported by nothing) → removed; recreated in v0.3.2 with the helpers cosmetic filtering needs. Reason: speculative code, none of it DOM-related, and it alone failed the coverage threshold.)*
- *(Changed 2026-12-05: `dom-utils.js` recreated in v0.3.2 for cosmetic filtering → not created. Reason: element hiding is a user stylesheet inserted by the background (AD-12); CSS already hides late-inserted elements, so no `MutationObserver` or DOM helper is needed. User decision, option A.)*

---

## AD-03: Stateless Service Worker Lifecycle (MV3)

- **Decision:** Treat `src/background/service-worker.js` (Chrome, Edge, Safari) as completely ephemeral.
- **Rationale:** Manifest V3 service workers terminate after ~30 seconds of inactivity. No critical state may live exclusively in global variables. Active categories, allowlists, and blocklists must hydrate from `src/shared/storage.js` on startup and event wakeups. All listeners must be registered synchronously at the top level.
- **Status:** Implemented — listeners are top-level and every message re-reads settings via `getSettings()`. Wake-up after idle termination verified manually 2026-12-05 (service worker stopped → popup state and overlay still correct; `CHANGELOG.md` [0.2.3]).

---

## AD-04: Cross-Browser Storage & Polyfill Strategy

- **Decision:**
  1. All shared modules import browser APIs from `src/shared/browser-polyfill.js` (resolves `chrome` as `browser` in MV3 builds; swapped for the real `webextension-polyfill` package in Firefox builds).
  2. User settings, category toggles, and per-site allowlist/blocklist overrides persist in `storage.sync` via `src/shared/storage.js`. Large static datasets use `storage.local` / `IndexedDB` as needed to respect sync quota limits.
- **Status:** Partial.
  - Not implemented: nothing imports `browser-polyfill.js` — `storage.js`, `popup.js` and `options.js` detect `browser` / `chrome` themselves.
  - Implemented: `storage.js` uses `storage.sync` only. A failed write throws `STORAGE_WRITE_ERROR` and the UI shows it; a failed read returns defaults (fail-open) to code that only reads; code that writes a value derived from the settings uses `getSettingsOrThrow`, which reports `STORAGE_READ_ERROR` and writes nothing (B-28, 2026-12-31). Lists are therefore capped by `QUOTA_BYTES_PER_ITEM` (8 KB, ~400 domains per list).
  - *(Changed 2026-12-05: silent fallback to `storage.local` on a `sync` error → `sync` only with a visible error. Reason: writes went to `local` while reads came from `sync`, so changes were lost (B-13). User decision, option A; lists in `local` + device sync is a later decision, `TODO.md` → Later.)*
  - Implemented (2026-12-06): `storage.local` holds the remote lists (AD-14) through `localGet` / `localSet` — about 7 MB, within the default 10 MB `storage.local` quota, so no `unlimitedStorage` permission (measured in headless Chrome 158).

---

## AD-05: Browser-Native Network & Overlay Blocking

- **Decision:** Enforce blocking using each browser generation's native mechanism:
  - **Chrome, Edge & Safari (MV3):** Static `declarativeNetRequest` rulesets (`src/rules/block_rules.json`, EasyList / EasyPrivacy — AD-11) + runtime `updateDynamicRules` for user allowlist/blocklist changes.
  - **Firefox (MV2):** Persistent background page (`src/background/background.firefox.js`) using `webRequest.onBeforeRequest` (`{ blocking }`) evaluated against storage-backed lists.
  - *(Changed 2026-12-05: Firefox `webRequest` blocking → `declarativeNetRequest` in MV2 like MV3 — the same static rulesets (AD-11) and the user-list rule set from `src/shared/dynamic-rules.js`; with warnings OFF rule 3 redirects to the plain block page (AD-10) instead of `block`; `strict_min_version` 109 → 128. Reason: Firefox applied no ad / tracker rules; DNR works in MV2 from Firefox 113, rules with unknown properties load from 128. User decision — option A.)*
  - **Block Overlay:** Injected by `src/content/content.js` at `document_start` when *"Show block warning page"* is enabled.
- **MV3 user-list rule set (decided 2026-12-05, user — option A):** the background keeps the dynamic rules in sync with storage on install, update and every list / setting change, and removes them when the master toggle is OFF:
  1. Allowlist → `allowAllRequests` (`main_frame`, `sub_frame`), highest priority — an allowlisted site is exempt from every rule, static ad rules included.
  2. Blocklist domains (`requestDomains`) → `block` for every resource type except `main_frame`.
  3. Blocklist `main_frame`: *"Show block warning page"* ON → `redirect` (`regexSubstitution`, original URL in the fragment) to the extension block page (AD-10); OFF → `block` (browser error page).
  - Matching: `requestDomains` covers subdomains on a label boundary, consistent with AD-09.
  - Priorities: allowlist 20,000, blocklist 10,000 — above every static list rule (`MAX_LIST_RULE_PRIORITY` 9,999 in `src/shared/constants.js`, enforced by `scripts/build-rules.js`), so the user's lists win over list rules and list exceptions.
  - *(Changed 2026-12-05: allowlist 2 / blocklist 1 → 20,000 / 10,000. Reason: EasyList rules use priorities 1000–2010 and would override the user's allowlist (AD-11).)*
- **Block counter (decided 2026-12-05, user):** counts ads / trackers per page, not blocked or allowed pages. MV3: toolbar badge via `declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: true })`; the popup shows *Blocked on this page* from `getMatchedRules({ tabId })` (granted by `activeTab` on the toolbar click; no `declarativeNetRequestFeedback`). No lifetime total.
- **Status:** Partial.
  - Implemented: MV3 static rules (`block_rules.json`: 2 example rules), switched with the master toggle (B-08, 2026-12-05); content-script overlay for blocklisted hosts. The allowlist wins over the blocklist, and adding a host to one list removes it from the other (B-01, B-07 fixed 2026-12-05).
  - Implemented (2026-12-05): the MV3 user-list rule set (rules 1–3) — built by `src/shared/dynamic-rules.js`, applied by `service-worker.js` on every `storage.onChanged` of the toggle, a list or the warning setting (Options writes storage directly) and on extension update; each update removes the fixed rule ids and adds the new rules in one call. `service-worker.js` serializes the syncs — Safari executes overlapping `updateDynamicRules` calls out of order (B-19, 2026-12-07); since B-23 (2026-12-08) user and category syncs share one queue (`enqueueRuleSync`, AD-14), created by `createSerialQueue` (`src/shared/serial-queue.js`, 2026-12-08) — shared with `background.firefox.js`. Toggle OFF removes them and disables the static ruleset. `ALLOW_SITE` / `BLOCK_SITE` / `PROTECT_SITE` (v0.5.2: popup site toggle ON — host off the allowlist only) answer only after the rules are applied, so the block page can navigate at once. Invalid legacy entries and bracketed IPv6 literals are not passed to `requestDomains` — IPv6 list entries are enforced by the overlay only. Verified end-to-end in headless Chrome 2026-12-05.
  - Implemented (2026-12-05): the *"Show block warning page"* setting — MV3 rule 3 (redirect / `block`); the content-script overlay shows only when it is ON (`GET_STATE` → `showWarnings`, `shouldShowOverlay`). On Firefox rule 3 redirects in both cases: ON → block page, OFF → plain block page (AD-10, B-12) instead of `block`; the overlay follows the same setting.
  - Implemented (2026-12-05): the block counter (B-09) — `setExtensionActionOptions` on install / update; the popup counts the current tab's matches with `countBlockedRequests` (`src/shared/dynamic-rules.js`), which skips allowlist (`_dynamic` rule 1) matches; ruleset ids verified in headless Chrome. Firefox has no `getMatchedRules` / `setExtensionActionOptions`: no badge; the popup shows *Blocked on this page (approx.)* — see Firefox below.
  - Implemented (2026-12-06): the Malware and Phishing category toggles block through the remote lists (AD-14, rules 10–13). Not implemented: Adult, Gambling and Violence are saved but have no list yet.
  - Implemented (2026-12-05): EasyList / EasyPrivacy static rulesets (AD-11), switched with the master toggle; verified in headless Chrome (ad / tracker requests blocked, allowlist wins, toggle OFF disables all three rulesets).
  - Implemented (2026-12-05, unit-tested; manual check **passed** on Firefox 161, user 2026-12-05; all list rules load since B-17 — no warnings, user 2026-12-05): Firefox uses DNR in MV2 — `manifest.firefox.json` declares the three static rulesets (`declarativeNetRequestWithHostAccess`, `strict_min_version` 128); `background.firefox.js` syncs rulesets and user rules like `service-worker.js`, passing `plainBlockPageUrl`, through the same single rule-sync queue (`createSerialQueue`, `src/shared/serial-queue.js`) for user and category syncs. *(Changed 2026-12-08: unqueued `applyRules` and a separate `categorySync` chain → one shared queue, like MV3. Reason: B-19 parity — overlapping syncs could finish out of order; user decision.)* `webRequest` blocking and `webRequestBlocking` removed.
  - Firefox page counter (decided 2026-12-05, user — option C1): an **estimate**. Firefox cancels a DNR-blocked request with `NS_ERROR_ABORT` (Firefox source `ExtensionDNR.sys.mjs`); non-blocking `webRequest` listeners feed `TabBlockCounter` (`src/shared/request-counter.js`): a subresource on a tab that fails with `NS_ERROR_ABORT` before `onSendHeaders` counts; a new top-level page or a closed tab resets it. Requests cancelled the same way by another blocker are counted too. `GET_STATE` → `pageBlockCount`; the toolbar badge shows the same number (`browserAction.setBadgeText` per tab, cleared on a new page). Checked manually 2026-12-05 (user, Firefox 161): `adblock.turtlecute.org` popup 78 vs. 79 blocked reported by the page; badge checked.
  - Safari 26 (user, 2026-12-07, temporary extension from `dist/safari`): static and user rules apply after B-19; toolbar badge 79 on `adblock.turtlecute.org`. The popup's *Blocked on this page* fails — `getMatchedRules` reports `activeTab` not granted (B-20). Since 2026-12-08 (B-20, option A, user): the popup falls back to the badge text (`action.getBadgeText`, parsed by `parseBadgeCount` in `src/shared/dynamic-rules.js`; anything but a plain number keeps the old display) — probe 2026-12-08: badge text `"78"` while `getMatchedRules` still rejects with site access granted. Safari check **passed** (user 2026-12-08, `943ae6f`).
  - *(Changed 2026-12-05: stored lifetime counter `vi_block_count` (no longer incremented since Firefox moved to DNR) → removed with its `GET_STATE` / `GET_STATS` `blockCount` field and the popup fallback. Reason: dead state; user decision. A stored value stays orphaned in existing profiles.)*

---

## AD-06: Fail-Open Safety & Zero Telemetry

- **Decision:** Extension failures must never break or hang host web pages.
- **Rules:**
  - Wrap all storage reads, rule evaluations, and message handlers in defensive `try/catch` blocks that fail open (allow page load) on unexpected errors.
  - Zero external telemetry or browsing history uploads—all evaluation runs 100% locally.
- **Status:** Implemented. Zero telemetry: the only network request is the remote list download (AD-14, since 2026-12-06) — a plain `GET` of a fixed URL with no query, no credentials, no cookies; its only header is `If-None-Match` with the list's own ETag. Fail-open: the MV3 and Firefox message routers answer `{ ok: false, error }`; a failed rule sync is logged and leaves the previous rules; the content script retries `GET_STATE` (4 attempts, 500 ms apart — `retryAsync`, `src/shared/retry.js`; B-24, 2026-12-08) and shows no overlay when the background still does not answer; storage reads fall back to defaults (AD-04); the popup shows **Unavailable** and Options a load error instead of hanging (2026-12-05). Firefox declares it: `gecko.data_collection_permissions.required: ["none"]` (2026-12-05).

---

## AD-07: Test-First Quality Gate (Jest ESM)

- **Decision:** Core logic in `src/shared/` must be covered by unit tests in `tests/unit/` (`--experimental-vm-modules`).
- **Rules:**
  - Every confirmed bug gets a test with the **correct** expectation marked `test.failing(...)` (Jest ≥ 28), named after its bug ID (`B-01: …`) and registered in `TODO.md` → Open Bugs Register. It passes while the bug exists; the fix makes it fail, which forces the switch to `test(...)` in the fixing commit — no fix lands without proof, no stale marker survives.
  - Browser APIs must be mocked in tests—no live network requests.
  - Logic that decides something (list updates, overlay yes/no) lives in `src/shared/` as pure functions so it can be tested; content/background scripts only call it. Code that needs a real DOM or a real browser is verified by a check in `docs/qa.md` — Jest runs in Node without a DOM. *(Changed 2026-12-31: check listed in `TODO.md` → `docs/qa.md`. Reason: one owner for all browser checks, user.)*
  - A module that reads a global at load time (`storage.js` → `chrome.storage`) is loaded with `await import(...)` after the mock is set up — static ESM imports are hoisted above the test body.
- **Status:** Implemented for `src/shared/`: `rules.js` and `storage.js` tested, no `test.failing` left. The background message routers (`service-worker.js`, `background.firefox.js`) are tested with mocked browser APIs (2026-12-05); they are not in `collectCoverageFrom`; coverage threshold met (measured numbers: `docs/session_handoff.md` §2). `jest.config.js` still lists `src/utils/` for coverage — new `dom-utils.js` code must arrive with tests.
- *(Changed 2026-12-04: "a failing Jest test before the fix" → `test.failing()` with a bug ID and register entry. Reason: a plain failing test turns the suite red until the fix; `test.failing` keeps it green and still forces marker removal.)*

---

## AD-08: Node.js Toolchain Baseline

- **Decision:** Node.js ≥ 22 and npm ≥ 10.5.1 (`package.json` `engines`). CI runs Node 22.x and 24.x.
- **Rationale:** `cross-env@10` (used by every `npm test` script) requires Node ≥ 20; Node 18 and 20 are end-of-life.
- **Status:** Implemented. CI (`.github/workflows/ci.yml`) verified green 2026-12-05 on GitHub Actions: lint + tests on Node 22.x / 24.x, build of all four targets, `web-ext lint` (run 47545060863).
- *(Changed 2026-12-04: `engines` `>=18`, CI 18.x / 20.x → `>=20`, CI 22.x / 24.x. Reason above.)*
- *(Changed 2026-12-05: `engines` node `>=20`, npm `>=9` → node `>=22`, npm `>=10.5.1`. Reason: user upgrade of `@babel/core` / `@babel/preset-env` 7 → 8 and `babel-loader` 9 → 10; the minimum now matches the CI matrix.)*

---

## AD-09: Host Matching Semantics (Allowlist / Blocklist)

- **Decision (2026-12-05):** One normalisation and one match rule for every list operation — popup, Options, overlay **Allow This Site**, DNR user rules (`toRequestDomains`), overlay. All of it lives in `src/shared/rules.js` (`normaliseHost`, `isInList`, `addToList`, `removeFromList`, `allowHost`, `blockHost`, `shouldShowOverlay`).
- **Rules:**
  - **Input:** a full URL or a bare host. Scheme, port, path, query and fragment are dropped (`https://www.Example.com:443/a?q=1#x` → `example.com`).
  - **Normalisation:** lowercase; one trailing dot removed (`testsite.studio.` → `testsite.studio`); one leading `www.` removed; IDN stored as punycode by the URL parser (`münchen.de` → `xn--mnchen-3ya.de`).
  - **Valid host:** dot-separated labels of `a-z 0-9 - _`, an IPv4 address, or a bracketed IPv6 literal. **Single-label hosts are accepted** (`testsite`, `localhost`, `router`) — needed for intranet and local hosts (user decision 2026-12-05).
  - **Invalid input** (spaces, `%20`, commas, scheme without host, empty labels) normalises to `''`: never stored, never matched. Options shows *"Invalid site — enter one domain, e.g. example.com"*, the popup *"Invalid site"*, the background answers `{ ok: false }` (B-03, 2026-12-05).
  - **Match:** exact host or subdomain on a label boundary — `example.com` matches `sub.example.com`; `site.studio` does **not** match `testsite.studio`. Because `www.` is stripped, an entry `www.example.com` covers all of `example.com`.
  - **Precedence:** the allowlist wins over the blocklist on both paths (B-07).
  - **Exclusivity:** adding a host to one list removes it from the other (B-01).
  - **Dedupe:** adding a host already covered by a listed parent is a no-op (B-02, known issue: "Saved ✓" is misleading).
  - **Legacy entries:** raw invalid entries stored before B-03 stay in storage, never match, and are removed by exact string with ✕ in Options.
- **Scope:** user lists only. MV3 static `declarativeNetRequest` rules (`block_rules.json`) follow DNR `urlFilter` semantics, not these rules; on MV3 the user lists are also applied as `requestDomains` dynamic rules (AD-05), which match on the same label boundary.
- **Status:** Implemented and unit-tested (`tests/unit/rules.test.js`); manual results 2026-12-04/05 in `CHANGELOG.md` [0.2.2].

---

## AD-10: Extension Block Page (MV3)

- **Decision (2026-12-05, user — AD-05 option A):** a blocklisted `main_frame` with *"Show block warning page"* ON is redirected by `declarativeNetRequest` to an extension page instead of loading under the overlay — the blocked site never runs.
  - **Module:** `src/blockpage/` (`blockpage.{html,css,js}`), an extension page like `popup/` and `options/`; may import `src/shared/` and later `src/utils/`; listed in `web_accessible_resources` (required for a DNR redirect target) and built as a webpack entry.
  - **Input:** the original URL in the fragment (`blockpage.html#<url>`), read by `parseBlockedUrl` in `src/shared/rules.js`: only `http:` / `https:` URLs with a valid host (AD-09) are accepted — the page is web-accessible, so any site can open it with any fragment; otherwise the page shows *Unknown site* and **Allow This Site** is disabled.
  - **Actions:** **Go Back**; **Allow This Site** → `ALLOW_SITE` message, then navigate to the original URL.
  - *(Changed 2026-12-17: **Go Back** + **Allow This Site** → **Go Back** only (**Close Tab** via `tabs.getCurrent` + `tabs.remove` when the tab has no previous page); the page names the reason (`blockReason`, `src/shared/rules.js`: malware / phishing / user blocklist / unknown category, texts in `src/_locales/en/messages.json`) and a hint points to the popup site toggle — the one way to continue; the page also leaves on `storage.onChanged`, not only on load / F5; `GET_STATE` reports `blockedCategory` (`blockPageCategory`) so the popup shows **BLOCKED · <category>**. Reason: v0.5.3 — user decision 2026-12-17 (scope 1A + 2 + 3 + 4): show why a site is blocked, no continue on the block page.)*
  - **Reload:** F5 reloads the page itself, not the site — on load the page reads the settings and returns to the original URL when the site would no longer be redirected (`shouldStayOnBlockPage`, below); it stays when the settings cannot be read, so a still-present redirect rule cannot loop (user report 2026-12-05).
  - Firefox MV2: the same DNR redirect (AD-05 rule 3) to the same page (B-12); listed in `web_accessible_resources` of `manifest.firefox.json`.
  - *(Changed 2026-12-05: Firefox redirect by `webRequest` `redirectUrl` → DNR rule 3. Reason: Firefox moved to DNR, AD-05.)*
  - **Plain mode (decided 2026-12-05, user — B-12 option B):** Firefox has no error page for a cancelled navigation (a reload keeps the old page), so with warnings OFF it redirects to `blockpage.html?plain#<url>` (`BLOCK_PAGE_PLAIN_PARAM`): same page without actions, the Firefox counterpart of the MV3 `block` error page. MV3 never uses it.
  - **Popup on the block page (B-16, 2026-12-05):** `GET_STATE` takes the host from the fragment (`tabHost`, `src/shared/rules.js`), not from the page URL, which holds only the extension id — popup **Allow** / **Block** act on the blocked site.
  - **Reload in both modes:** `shouldStayOnBlockPage` (`src/shared/rules.js`) — the page stays only while the site would still be redirected to this mode (full: warnings ON, plain: warnings OFF).
  - *(Changed 2026-12-05: block page built for MV3 targets only → all targets. Reason: B-12 fix — Firefox reuses the page instead of cancelling the request.)*
- **Status:** Implemented (2026-12-05): the page, `parseBlockedUrl` (unit-tested), webpack entry for all targets, `web_accessible_resources` in all four manifests, the redirect to it (AD-05 rule 3) — MV3 verified end-to-end in headless Chrome; Firefox plain mode unit-tested; the `webRequest` redirect was checked manually on Firefox (B-12, user 2026-12-05), the DNR redirect that replaced it too (user 2026-12-05). Safari support of `regexSubstitution`: `TODO.md` v0.4.1.
  - Implemented (2026-12-17, unit-tested; manual check **passed**, user 2026-12-31): the v0.5.3 change above. The **Input** line's *Allow This Site is disabled* no longer applies — the button is gone.
  - Implemented (2026-12-06): `?category=<id>` (`BLOCK_PAGE_CATEGORY_PARAM`) marks a page redirected by a remote-list category rule (AD-14); the page stays on reload while that category is ON (`isSiteBlocked`, `src/shared/rules.js`) — otherwise reloading it would loop back through the redirect. Verified in headless Chrome 158 (F5 stays).

---

## AD-11: Third-Party Filter Lists & Licensing

- **Decision (2026-12-05, user — option A):** ads and trackers are blocked on MV3 by EasyList and EasyPrivacy, converted to `declarativeNetRequest` static rulesets.
  - **Conversion:** `scripts/build-rules.js` (`npm run rules:update`, development time only) downloads the compiled lists from the EasyList GitHub Pages branch and converts them with `createConverter` from `@eyeo/webext-ad-filtering-solution` (GPL-3.0, devDependency, not shipped). Regex filters are dropped (no native RE2 check); plain `||domain^` filters are merged into `requestDomains` rules; blocking rules get ids from 1, non-blocking ones (`allow`, `allowAllRequests`, `modifyHeaders`) from `NON_BLOCKING_RULE_ID_MIN` (B-09 counter); rule priorities must stay ≤ `MAX_LIST_RULE_PRIORITY` (AD-05); the build fails above 30,000 static rules (Chrome's guaranteed minimum).
  - **Output:** `src/rules/easylist.json`, `src/rules/easyprivacy.json` — committed, one rule per line, excluded from Prettier (`.prettierignore`: all of `src/rules/`); rulesets `easylist`, `easyprivacy` in the Chrome / Edge / Safari manifests; ids in `STATIC_RULESET_IDS`. `src/rules/cosmetic.json` — element-hiding data from the same lists (AD-12). `scripts/build.js` does not regenerate them; it fails when one is missing (2026-12-05). VS Code tasks: *Rules: Update filter lists*, *Build: All Targets (update filter lists first)*.
  - **Licensing:** own code MIT (`LICENSE`, © 2026 ViTec); the list files are adaptations of EasyList / EasyPrivacy under CC BY-SA 3.0 with attribution (`THIRD_PARTY_NOTICES.md`, `README.md` → License). Not legal advice — confirm before a commercial release.
- **Packaged redirect targets (2026-12-05, user — B-17 option A):** list `$redirect` filters convert to `data:` URL redirects, which Firefox refuses; `build-rules.js` (`packageDataRedirects`) writes each target to `src/rules/redirect/<sha256-12>.<ext>` (`video/mp4`, `application/javascript`; another type fails the update) and the rule uses `redirect.extensionPath`. `rules/redirect/*` is in `web_accessible_resources` of all four manifests; webpack copies it with `src/rules`. Old files are not deleted by the script.
- **Chrome-only resource types (2026-12-05, B-15):** `build-rules.js` removes `webbundle` and `webtransport` from `resourceTypes` / `excludedResourceTypes` (`removeChromeOnlyResourceTypes`) — Firefox rejects a whole rule naming them; a rule left with no types is dropped. The same files ship to every target.
- **Status:** Implemented (2026-12-05); lists updated 2026-12-06 (`aabc96c`): 3,775 + 9,354 rules, 13,131 static rules in total (the lists version is only printed by `npm run rules:update`, not stored); used by Firefox MV2 too (AD-05); verified in headless Chrome. The devDependency must be installed before `npm run rules:update` (`docs/session_handoff.md` §4).
  - Known false positive (2026-12-05, user — option A: keep): `web-ext lint` / AMO validation warn `COINMINER_USAGE_DETECTED` on `rules/easyprivacy.json`. addons-linter matches `/coinhive(\.min)?\.js/` in any file's text; the only match is an EasyPrivacy rule whose `urlFilter` `/coinhive.min.js` **blocks** that miner. A warning, not an error — the upload is not blocked; the rule text is not altered (no obfuscation, AGENTS.md §5).

---

## AD-12: Element Hiding (Cosmetic Filtering, MV3)

- **Decision (2026-12-05, user — option A):** list elements are hidden by a user-origin stylesheet that the background inserts into the page.
  - **Data:** `scripts/build-rules.js` parses `##` / `#@#` filters of EasyList / EasyPrivacy into `src/rules/cosmetic.json` (`generic` selectors, `specific` and `exceptions` per domain; CC BY-SA, AD-11). Dropped: snippet (`#$#`), extended (`#?#`) and procedural filters (`:has-text`, `:-abp-…`, `:xpath` …), entity domains (`example.*`), selectors containing `{` / `}`. Native `:has()` is kept.
  - **Flow:** `content.js` (top frame, `document_start`) sends `INJECT_COSMETIC`; `service-worker.js` answers only for `http(s)` pages with protection ON and the host not allowlisted, builds the CSS with `buildCosmeticCss` (`src/shared/cosmetic.js`: generic + the host's and its parent domains' selectors, minus their exceptions) and calls `scripting.insertCSS({ origin: 'USER' })` for the sending frame. Firefox MV2: `background.firefox.js` makes the same decision and calls `tabs.insertCSS(tabId, { code, cssOrigin: 'user', frameId, runAt: 'document_start' })`; the selector data is cached for the background page's lifetime. The packaged data is cached per worker lifetime (static, re-read after a restart — AD-03).
  - **CSS:** `:is(<≤1000 selectors>){display:none!important}` — `:is()` skips an invalid selector instead of dropping the whole rule (verified in Chrome 2026-12-05). A user-origin `!important` rule beats page CSS, the page cannot remove it, and the page CSP does not apply.
- **Status:** Implemented (2026-12-05): 13,635 generic selectors since the list update of 2026-12-06 (~208 KB CSS per page), 7,774 sites with specific selectors, 524 with exceptions; verified in headless Chrome (generic ad hidden despite a page `!important`, late-inserted ad hidden, allowlist and toggle OFF show everything).
  - Known gaps: top frame only (the content script has no `all_frames`); a toggle / allowlist change applies on the next page load; 300 procedural filters and scriptlets are not supported.
  - Implemented (2026-12-05): Firefox (`tabs.insertCSS`, user origin) — unit-tested; checked manually on Firefox 2026-12-05 (user: ad boxes hidden on `adblock.turtlecute.org`).

---

## AD-13: Permissions Policy

- **Decision (2026-12-05, user — option A):** a manifest permission exists only while a shipped feature calls the API that needs it. Adding one needs a row here in the same change (AGENTS.md §4). Removing one never prompts existing users; adding one can disable the extension until the user accepts.

| Permission | Targets | Needed for |
| :--- | :--- | :--- |
| `storage` | all | settings and lists in `storage.sync` (AD-04) |
| `tabs` | all | `tab.url` in `tabs.query` results — the host for `GET_STATE`. `<all_urls>` exposes it too; dropping `tabs` needs a check on every target (option C, not chosen 2026-12-05) |
| `activeTab` | chrome, edge, safari | `declarativeNetRequest.getMatchedRules({ tabId })` without `declarativeNetRequestFeedback` (AD-05 block counter) |
| `declarativeNetRequest` | chrome, edge, safari | static rulesets and dynamic user rules (AD-05, AD-11) |
| `declarativeNetRequestWithHostAccess` | firefox | the same DNR rules on Firefox MV2 (AD-05) |
| `scripting` | chrome, edge, safari | `scripting.insertCSS` element hiding (AD-12) |
| `webRequest` | firefox | non-blocking listeners for the page counter estimate (AD-05) |
| `alarms` | all | the 12-hour remote list check (AD-14) |
| `<all_urls>` (`host_permissions` on MV3) | all | DNR redirect rules to the block page (AD-10), CSS insertion on every site (AD-12), Firefox `webRequest` |

- **Status:** Implemented (2026-12-05). Every listed permission has a caller in `src/`; checked with a code search.
- *(Changed 2026-12-05: removed `notifications` (all targets — no `notifications` API call), `declarativeNetRequestWithHostAccess` (chrome, edge, safari — the same capabilities as `declarativeNetRequest`, which is declared, and host access comes from `host_permissions`), `activeTab` (firefox — Firefox has no `getMatchedRules`). Reason: unused permissions; store reviews flag them. User decision, option A.)*

---

## AD-14: Remote Rule Updates & Rule-List Protection

- **Decision (2026-12-05, user — option A):** protect the *value* of curated lists, not their text. Anything shipped or fetched is readable, and obfuscation is rejected by the stores (AGENTS.md §5).
  - **List home & licence:** curated lists (categories — Malware, Phishing, …) live outside this public MIT repository under their own data licence; `src/rules/block_rules.json` stays an example. Lists adapted from EasyList / EasyPrivacy stay CC BY-SA (AD-11).
  - **Delivery:** signed **data**, never code (MV3). The extension fetches a versioned JSON file and a detached signature, verifies it with WebCrypto **ECDSA P-256** (public key in `src/shared/constants.js`), stores the accepted list in `storage.local` (AD-04 large datasets) and applies it with `declarativeNetRequest.updateDynamicRules` on every target (Firefox MV2 too, AD-05). Matching stays in the browser's native DNR engine.
  - **Privacy (AD-06):** a plain `GET` with no query parameters, cookies (`credentials: 'omit'`) or browsing data; nothing about visited pages leaves the device.
  - **Fail-open (AD-06):** a failed fetch, signature or validation keeps the last accepted list; an invalid list is never applied.
  - **Quota:** remote rules share the dynamic-rule quota with the user rules (AD-05 rules 1–3); the list size is capped at build time of the list.
  - **Permissions:** a periodic update needs `alarms` — row in AD-13 with the implementation.
  - Rejected (2026-12-05): hashed domain lists (DNR needs plain domains — overlay-only blocking, reversible by dictionary); server-side lookups (hosts leave the device, breaks AD-06); release-only updates (lists days to weeks old — useless for phishing / malware).
- **Delivery details (2026-12-05, user — options 1a, 2a, 3a, 4a):**
  - **Endpoint:** a separate public repository `vi-safety-lists` (own `LICENSE`) published on GitHub Pages; a scheduled GitHub Actions job builds and signs the list (private key in an Actions secret). The host is covered by `<all_urls>` (AD-13).
  - **Sources:** permissive feeds (MIT, CC0 or a commercial-use licence) plus own additions — no copyleft feeds (GPL, CC BY-SA), which would force the merged list open. Every source and its licence is listed in the list repository's notices. First categories: Malware and Phishing; Adult, Gambling and Violence later, each with a licence check.
  - **Payload:** one file `lists.json` = `{ "payload": "<JSON text>", "signature": "<base64 ECDSA P-256 / SHA-256, IEEE P1363>" }`; the payload is `{ "version": <int>, "generatedAt": "<ISO 8601>", "categories": { "<category id>": ["<domain>", …] } }` — domains only, never DNR rules. One file, so the payload and its signature cannot come from different builds. The extension accepts only a higher `version` and builds one `block` rule (subresources) and one `main_frame` rule (block page, AD-10) per enabled category from `requestDomains`.
  - **Interval:** `alarms` every 12 h and on startup when the stored list is older than 12 h; conditional `GET` with `If-None-Match` (the stored ETag only).
- **Status:** Implemented (2026-12-06), unit-tested; manual checks **passed** on Chrome and Firefox 161 (user, 2026-12-06, `TODO.md` v0.5.1 *Verify*).
  - `src/shared/remote-lists.js` (pure): `verifyEnvelope` (WebCrypto ECDSA P-256), `parsePayload` (invalid domains dropped), `isStale`, `refreshRemoteLists` (conditional GET, `cache: 'no-store'` so a `304` reaches the code; only a higher `version` is accepted).
  - `src/shared/dynamic-rules.js` `buildCategoryRules`: rules 10 / 11 (malware) and 12 / 13 (phishing) — the user-blocklist rule pattern, same priority, so the allowlist wins.
  - Background (`service-worker.js`, `background.firefox.js`): alarm `vi_remote_lists` (720 min), created on install, update and browser start; a check on start only when the last success is older than one period. A new list is written to `storage.local` (`LOCAL_KEYS`); its `storage.onChanged` applies the category rules. Category syncs and user-rule syncs share one queue (`enqueueRuleSync`). *(Changed 2026-12-08: a separate category queue — a click never waited for a category sync → one shared queue — a click can wait for a running category sync (~1 s on Chrome, seconds on Safari). Reason: Safari fails `updateEnabledRulesets` while a category update runs (B-23); option A, user decision.)*
  - Verified end-to-end in headless Chrome 158 against the published list (version 202612060340): rules 10–13 present ~4.5 s after install (67,043 malware, 238,135 phishing domains); a phishing page redirects to `blockpage.html?category=phishing`, F5 stays; Phishing OFF removes rules 12 / 13; Allow on a malware site → allowlist rule 1 matches the page, `ALLOW_SITE` answers in ~0.3 s.
  - Firefox (user, 2026-12-06): the first test failed — B-18 (a host ending in `0x<hex>` is IPv4 by the URL standard; Firefox rejects the whole update); fixed, re-check passed with ~305k domains.
  - Safari 26 (user, 2026-12-07): the lists download and verify, but Safari rejects the category rules — about 40k domains in total across dynamic rules (B-22). *(Changed 2026-12-08: category rules only → category rules, or a page check when the browser rejects them. Reason: B-22; option A, user decision.)* `service-worker.js` `syncCategoryRules`: when the update throws or the rules are missing on read-back (`getDynamicRules`; Safari accepted the real rules without error and kept none, user 2026-12-08) it logs a warning, removes rules 10–13 and sets `storage.local` `vi_category_fallback`; `GET_STATE` from a content script then looks the page up in per-category `Set`s (`listedCategory`, `src/shared/rules.js`; built once per worker start) and answers `redirect` (block page `?category=<id>`, `plain` with warnings OFF); `content.js` follows it. Main frame only — subresources from listed domains are not blocked on Safari. `background.firefox.js` has no fallback (Firefox loads the rules). Unit-tested; Safari manual check **passed** (user 2026-12-08). Each category sync on Safari still attempts the rules and logs the fallback warning.

---

## AD-16: Browser Tests (Playwright)

- **Decision (2026-12-31, user):** the real extension is tested in a real browser with Playwright only (`@playwright/test`), separate from Jest (AD-07). AD-15 stays reserved for white-label (`TODO.md` v0.8.0).
  - **Browser:** Playwright's own Chromium with `dist/chrome`. Branded Chrome and Edge no longer accept the flags that side-load an extension; Playwright has no supported way to load an extension in Firefox.
  - **When:** by hand (`npm run test:e2e`), from the Actions tab, or on a `v*` tag — not on every push. Reason: user — too many runs for small changes.
  - **Safety:** every host resolves to a local server (`--host-resolver-rules`, `--no-proxy-server`), so a listed host never reaches the real site, not even when a check fails. The one exception is the signed-list host (AD-14): the tests use the published list and take a listed host from it.
  - **Popup:** the real popup, opened with `action.openPopup()` and driven over the DevTools protocol (`tests/e2e/popup-driver.js`). `popup.html` opened in a tab is no substitute: the background answers for the sender's own tab (B-05).
  - Rejected: Selenium for all browsers (weaker waits and debugging); Playwright + Selenium for Firefox (a second tool to maintain) — may come back for a few Firefox smoke tests.
- **Status:** Implemented for Chromium (2026-12-31): 13 tests; the covered checks are marked **Local** in `docs/qa.md` §4. Not covered: Firefox, Safari, Edge's own UI, the toolbar click and the blocked counter (`openPopup()` does not grant `activeTab`), live ad sites (QA-A).
