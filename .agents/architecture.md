# Architecture Decision Records (ADR) — Vi-Safety Extension

Permanent decisions for **vi-safety-extension**. Follow every ADR even where the code does not comply yet — the **Status** line says how far the code is.

- **Format per ADR:** **Decision** (what and why) · **Rules** (invariants to follow) · **Status** · **Refs**.
- **Status legend:** `Implemented` | `Partial` (with the missing part) | `Not implemented`. Status lines are the single record of known gaps — never "verify" a gap.
- **Refs:** `History` = `docs/archive/architecture/AD-xx.md` (past versions, rejected options, verification stories) · bugs `B-xx` = `CHANGELOG.md` → Closed Bugs Register (open ones: `docs/QA/TODO.md` → Open Bugs Register) · pitfalls `P-xx` = `AGENTS.md` §5. Read the history file before reversing or re-deciding something.
- **Changing an ADR:** first add the old text to the top of its history file with the date and the reason (`old → new`), then rewrite the ADR to the current state. Never silently overwrite. A new ADR goes at the end and into the index in `AGENTS.md` §2.
- Keep ADRs short: invariants, not tutorials, no measured numbers (those live in `.agents/HANDOFF.md` §2).

---

## AD-01: Single-Repo, Webpack Build per Target

- **Decision:** a flat `src/` + `scripts/` layout (no monorepo); every build goes through webpack.
- **Rules:**
  - `npm run build:<target>` / `build:all` → `scripts/build.js` (validates the target manifest) → `webpack --env target=<target>`. There is no other build path (P-02).
  - `webpack.config.js` bundles the entry scripts (Babel, minified) and copies the target manifest, HTML/CSS, `src/rules`, `src/assets`, `src/_locales`. Firefox: `background/background.firefox.js` and the real `webextension-polyfill`; MV3: `background/service-worker.js`.
  - Version: `package.json` `version` only — the manifest copy `transform` writes it; `src/manifest/*.json` have no `version`; the popup footer reads `runtime.getManifest().version`.
  - All build inputs live under `src/` (no root `public/`, `icons/`, `assets/`). Required folders (`_locales`, `rules`, `assets`) are copied without `noErrorOnMissing`, so a missing folder fails the build (P-04).
- **Status:** Implemented.
- **Refs:** History `docs/archive/architecture/AD-01.md` · P-02, P-04.

---

## AD-02: Strict Execution Context Separation

- **Decision:** separate the browser execution contexts by folder.
- **Rules:**
  - `src/shared/` — pure logic (`rules.js`, `storage.js`, …). Zero `window` / `document`.
  - `src/utils/` — DOM helpers for `content/`, `popup/`, `options/` only; never imported by `background/` or `shared/`. Create a helper only together with the feature and test that use it (P-07).
  - `src/background/` — `service-worker.js` (MV3), `background.firefox.js` (MV2).
  - `src/content/` — isolated-world scripts at `document_start`; they talk to the background only through `runtime.sendMessage`.
- **Status:** Implemented. `src/utils/` is empty — no feature needs a DOM helper (element hiding needs none, AD-12).
- **Refs:** History `docs/archive/architecture/AD-02.md` · P-07.

---

## AD-03: Stateless Service Worker Lifecycle (MV3)

- **Decision:** treat `src/background/service-worker.js` (Chrome, Edge, Safari) as ephemeral — MV3 workers stop after ~30 s idle.
- **Rules:** keep no critical state only in globals; read the settings from `src/shared/storage.js` on start and on every event; register every listener synchronously at the top level.
- **Status:** Implemented — top-level listeners; every message re-reads the settings (`getSettings()`); wake-up after idle checked (`CHANGELOG.md` [0.2.3]).
- **Refs:** History `docs/archive/architecture/AD-03.md`.

---

## AD-04: Cross-Browser Storage & Polyfill Strategy

- **Decision:**
  1. Shared modules import browser APIs from `src/shared/browser-polyfill.js` (MV3: `chrome` as `browser`; Firefox builds: the real `webextension-polyfill`).
  2. Settings, category toggles and the allowlist / blocklist live in `storage.sync` via `src/shared/storage.js`; large datasets in `storage.local` / IndexedDB.
- **Rules:**
  - `storage.sync` only for settings — never fall back to `storage.local` (B-13).
  - A failed write throws `STORAGE_WRITE_ERROR`; the UI shows it.
  - A failed read: code that only reads gets the defaults (fail-open); code that writes a value derived from the settings uses `getSettingsOrThrow`, for `storage.local` `localGetOrThrow` (`STORAGE_READ_ERROR`), and writes nothing (B-28).
- **Status:** Partial.
  - Not implemented: nothing imports `browser-polyfill.js` — `storage.js`, `popup.js`, `options.js` detect `browser` / `chrome` themselves.
  - Implemented: the rules above; the remote lists (AD-14) and the total of blocked requests (AD-05) in `storage.local` via `localGet` / `localSet` (~7 MB, inside the default 10 MB quota — no `unlimitedStorage`).
  - Known limit: lists are capped by `QUOTA_BYTES_PER_ITEM` (8 KB, ~400 domains per list) — `docs/QA/TODO.md` v0.5.5 `[DECISION]`.
- **Refs:** History `docs/archive/architecture/AD-04.md` · B-13, B-28.

---

## AD-05: Browser-Native Network & Overlay Blocking

- **Decision:** block with the browser's native `declarativeNetRequest` (DNR) engine on every target — MV3 and Firefox MV2 (Firefox ≥ 128, `declarativeNetRequestWithHostAccess`; no `webRequest` blocking).
- **Rules — rulesets and rules:**
  - Static rulesets `block_rules` (`src/rules/block_rules.json`, 2 example rules), `easylist`, `easyprivacy` (AD-11); the master toggle enables or disables all three.
  - Dynamic rules: the user-list rule set (below) and the remote category rules 10–13 (AD-14).
  - Block overlay: `content.js` at `document_start` shows it for a blocklisted host when *Show block warning page* is ON (`shouldShowOverlay`). With the DNR redirect in place it only appears when no rule was applied (a failed rule sync). Buttons: **Go Back** and **Allow This Site** (`ALLOW_SITE`, then reload) — both stay, unlike the block page (user 2026-12-31); without a previous page the first one is **Close Tab** (`CLOSE_TAB`, B-30). On a `storage.sync` change it asks `GET_STATE` again and reloads once it is no longer needed (B-31).
- **Rules — user-list rule set** (synced on install, update and every `storage.onChanged` of the toggle, a list or the warning setting; removed while the master toggle is OFF):
  1. Allowlist → `allowAllRequests` (`main_frame`, `sub_frame`), priority 20,000 — exempt from every rule.
  2. Blocklist `requestDomains` → `block`, every resource type except `main_frame`, priority 10,000.
  3. Blocklist `main_frame`: warnings ON → `redirect` (`regexSubstitution`, URL in the fragment) to the block page (AD-10); OFF → MV3 `block` (browser error page), Firefox redirect to the plain block page.
  - Firefox only (B-36): it applies the `allowAllRequests` rule of the page being left to the next page load. So the `main_frame` rules (3, 11, 13) have priority 20,001 there and skip the allowlist themselves (`excludedRequestDomains`, option `pageRuleExceptions`). A user sync rewrites the category rules first when the allowlist changed — before the allowlist rule and before its `RULES_APPLIED` report, else an allowed page bounces (~2 s with 300k domains). Never use this on MV3: Chromium does not need it, and Safari would run a failing category sync on every allowlist change (B-22).
  - `requestDomains` matches subdomains on a label boundary (AD-09). The allowlist wins; adding a host to one list removes it from the other.
  - User priorities stay above every list rule — `MAX_LIST_RULE_PRIORITY` 9,999, enforced by `scripts/build-rules.js` (P-09).
  - Each sync removes the fixed rule ids and adds the new rules in one `updateDynamicRules` call.
  - Every DNR call — user and category syncs, `updateEnabledRulesets` — goes through the one queue `enqueueRuleSync = createSerialQueue()` (`src/shared/serial-queue.js`), in both backgrounds (P-08). Each finished sync sends `{ action: MSG.RULES_APPLIED, scope, settings }` with `runtime.sendMessage` to the extension pages: `scope` (`RULE_SCOPE`) is the user or the category sync, `settings` are the ones it applied (block page, AD-10; B-25). A failed sync sends nothing; the rejection when no page listens is ignored.
  - `ALLOW_SITE` / `BLOCK_SITE` / `PROTECT_SITE` answer only after the rules are applied, so the block page can navigate at once.
  - Never pass invalid legacy entries to `requestDomains`. IPv6 hosts go in canonical form with brackets (`[2001:db8::1]`, as `normaliseHost` returns them) — any other form is rejected or never matches (B-34).
- **Rules — block counter** (ads / trackers per page):
  - MV3: toolbar badge via `setExtensionActionOptions({ displayActionCountAsBadgeText: true })`; the popup counts `getMatchedRules({ tabId })` with `countBlockedRequests` (skips allowlist matches), granted by `activeTab` on the toolbar click — no `declarativeNetRequestFeedback`.
  - Safari rejects `getMatchedRules` (`activeTab` not granted) → the popup reads the badge text (`parseBadgeCount`, B-20).
  - Firefox has no `getMatchedRules` / `setExtensionActionOptions`: an estimate — non-blocking `webRequest` listeners feed `TabBlockCounter` (`src/shared/request-counter.js`): a subresource that fails with `NS_ERROR_ABORT` before `onSendHeaders` counts; a new top-level page or a closed tab resets it; cancels by another blocker count too. `GET_STATE` → `pageBlockCount`; badge via `browserAction.setBadgeText`; the popup says *(approx.)*.
- **Rules — total of blocked requests** (all pages, since the installation):
  - Source: non-blocking `webRequest.onErrorOccurred`. Chrome, Edge: `net::ERR_BLOCKED_BY_CLIENT`, not `main_frame` (`isBlockedSubresource`). Firefox: every request `TabBlockCounter` counts. Another blocker's cancels count too; the list rules that redirect to an empty file do not.
  - Safari: no `webRequest` permission, so no total; the popup row stays hidden.
  - `BlockedTotal` (`src/shared/request-counter.js`) collects requests for `BLOCKED_TOTAL_DELAY_MS` (1 s) and writes one number, `storage.local` `vi_blocked_total` — no hosts, never sent (AD-06). A worker stopped inside that second loses at most that batch (AD-03). A failed read or write keeps the batch for the next write and never overwrites the total.
  - The popup asks with its own message `GET_BLOCKED_TOTAL` after its first render, never as part of `GET_STATE` / `GET_STATS` (P-11).
- **Status:** Partial.
  - Implemented: everything above, unit-tested; checked on Chrome, Edge, Firefox and Safari (history).
  - Not implemented: the Adult, Gambling and Violence categories are saved but have no list.
  - Known gaps: on Firefox the few filter-list rules for whole pages (5 in EasyList / EasyPrivacy) do not apply to a page opened from an allowlisted page in the same tab — same cause as B-36, ads only. Safari ignores subresource redirects — the 8 `extensionPath` list rules (B-17) let their requests through there (accepted, user 2026-12-08). A `vi_block_count` value from old versions stays orphaned in existing profiles.
- **Refs:** History `docs/archive/architecture/AD-05.md` · B-01, B-07, B-08, B-09, B-12, B-17, B-19, B-20, B-23, B-25, B-29, B-30, B-31, B-34, B-36, B-37 · P-08, P-09, P-11.

---

## AD-06: Fail-Open Safety & Zero Telemetry

- **Decision:** an extension failure never breaks or hangs a page; nothing about browsing leaves the device.
- **Rules:**
  - Wrap storage reads, rule evaluation and message handlers in `try/catch` that fails open (the page loads).
  - No telemetry. The only network request is the remote list download (AD-14): a plain `GET` of a fixed URL, no query, no credentials, no cookies; its only header is `If-None-Match` with the list's own ETag.
- **Status:** Implemented — message routers answer `{ ok: false, error }`; a failed rule sync is logged and keeps the previous rules; the content script retries `GET_STATE` 4 × 500 ms (`retryAsync`, `src/shared/retry.js`, B-24) and then shows no overlay; reads fall back to defaults (AD-04); popup **Unavailable**, Options a load error; Firefox declares `gecko.data_collection_permissions.required: ["none"]`.
- **Refs:** History `docs/archive/architecture/AD-06.md` · B-24.

---

## AD-07: Test-First Quality Gate (Jest ESM)

- **Decision:** core logic in `src/shared/` is covered by unit tests in `tests/unit/` (Jest, `--experimental-vm-modules`).
- **Rules:**
  - A confirmed bug gets a test with the **correct** expectation marked `test.failing(...)`, named after its ID (`B-01: …`) and registered in `docs/QA/TODO.md` → Open Bugs Register. The fix makes it fail, which forces the switch to `test(...)` in the fixing commit.
  - Mock browser APIs; no live network in Jest.
  - Decision logic lives in `src/shared/` as pure functions; content and background scripts only call it. Code that needs a real DOM or browser gets a check in `docs/QA/CHECKS.md` (browser tests: AD-16).
  - Load a module that reads a global at load time (`storage.js` → `chrome.storage`) with `await import(...)` after the mock (P-01).
- **Status:** Implemented for `src/shared/` (no `test.failing` left). The background routers are tested with mocked APIs and `options.js` with a DOM stub (`options.test.js`) — none of them is in `collectCoverageFrom`. `jest.config.js` still lists `src/utils/` — new code there must arrive with tests.
- **Refs:** History `docs/archive/architecture/AD-07.md` · P-01, P-03.

---

## AD-08: Node.js Toolchain Baseline

- **Decision:** Node.js ≥ 22, npm ≥ 10.5.1 (`package.json` `engines`); CI runs the unit tests with Node 22.x and 24.x on Linux, and 24.x on Windows and macOS; `.nvmrc` = 24.
- **Why:** `cross-env@10` needs Node ≥ 20; Node 18 and 20 are end-of-life; Babel 8 / `babel-loader` 10 match this minimum.
- **Status:** Implemented — `.github/workflows/ci.yml`: lint, tests, build of all four targets, `web-ext lint`.
- **Refs:** History `docs/archive/architecture/AD-08.md`.

---

## AD-09: Host Matching Semantics (Allowlist / Blocklist)

- **Decision:** one normalisation and one match rule for every list operation — popup, Options, overlay, DNR user rules (`toRequestDomains`). All of it lives in `src/shared/rules.js` (`normaliseHost`, `isInList`, `addToList`, `removeFromList`, `allowHost`, `blockHost`, `shouldShowOverlay`).
- **Rules:**
  - **Input:** a full URL or a bare host; scheme, port, path, query and fragment are dropped (`https://www.Example.com:443/a?q=1#x` → `example.com`).
  - **Normalisation:** lowercase; one trailing dot removed; one leading `www.` removed; IDN as punycode (`münchen.de` → `xn--mnchen-3ya.de`).
  - **Valid host:** dot-separated labels of `a-z 0-9 - _`, an IPv4 address, or a bracketed IPv6 literal. Single-label hosts are valid (`localhost`, `router`).
  - **Invalid input** normalises to `''`: never stored, never matched. Options: *"Invalid site — enter one domain, e.g. example.com"*; popup: *"Invalid site"*; background: `{ ok: false }` (B-03).
  - **Match:** exact host or a subdomain on a label boundary — `example.com` matches `sub.example.com`; `site.studio` does **not** match `testsite.studio`. Because `www.` is stripped, `www.example.com` covers all of `example.com`.
  - **Precedence:** the allowlist wins (B-07). **Exclusivity:** adding a host to one list removes it from the other (B-01).
  - **Subdomain of an allowlisted site:** popup toggle ON removes every covering allowlist entry (`removeCovering`, B-32); blocking it in Settings stores the entry and says that the allowlist wins (B-33).
  - **Dedupe:** adding a host covered by a listed parent is a no-op; Settings names the covering entry (`coveringEntry`, B-02).
  - **Legacy entries:** raw invalid entries stored before B-03 never match; ✕ in Options removes them by exact string.
- **Scope:** user lists only. Static DNR rules follow DNR `urlFilter` semantics; the user lists as `requestDomains` rules match on the same label boundary (AD-05).
- **Status:** Implemented, unit-tested (`tests/unit/rules.test.js`).
- **Refs:** History `docs/archive/architecture/AD-09.md` · B-01, B-02, B-03, B-07, B-32, B-33.

---

## AD-10: Extension Block Page

- **Decision:** a blocked `main_frame` with *Show block warning page* ON is redirected by DNR to an extension page, so the blocked site never runs. Same page on every target (Firefox too, B-12).
- **Rules:**
  - **Module:** `src/blockpage/` (`blockpage.{html,css,js}`), a webpack entry, in `web_accessible_resources` of all four manifests (required for a DNR redirect target); may import `src/shared/`.
  - **Input:** the original URL in the fragment (`blockpage.html#<url>`), read by `parseBlockedUrl` — only `http:` / `https:` with a valid host (AD-09), because any site can open the page with any fragment; otherwise *Unknown site*.
  - **Query:** `?category=<id>` (`BLOCK_PAGE_CATEGORY_PARAM`) — blocked by a remote-list category (AD-14); `?plain` (`BLOCK_PAGE_PLAIN_PARAM`) — Firefox with warnings OFF (no error page for a cancelled navigation): no button, no hint. MV3 never uses plain.
  - **Text:** `blockReason(category)` → `malware` / `phishing` / `blocklist` (no category) / `site` (unknown category); texts `blockTitle_*`, `blockDesc_*`, `blockHint` in `src/_locales/en/messages.json`.
  - **Actions:** **Go Back** only; **Close Tab** (`tabs.getCurrent` + `tabs.remove`, `window.close()` fallback) when the tab has no history. No way to continue from the page — the popup site toggle is the one way, and the hint says so.
  - **Leaving:** on load, F5 and `hashchange` the page checks the stored settings (`isSiteBlocked`, `shouldStayOnBlockPage`). After a settings change it waits for `RULES_APPLIED` (AD-05) and decides with `rulesReleaseSite` from the settings that sync **applied**, never from the stored ones (P-10): a user-blocklist page follows the user sync, a category page the category sync — or the user sync once the site is allowlisted (B-25). A settings change also arms a 10 s fallback check of the stored settings in case no message arrives. The page returns to the site when it would no longer be redirected to this mode, and stays when the settings cannot be read.
  - **Popup on the block page:** `GET_STATE` takes the host from the fragment (`tabHost`, B-16) and reports `blockedCategory` (`blockPageCategory`) → **BLOCKED · <category>**.
- **Status:** Implemented — unit-tested, browser tests (AD-16, QA-B10 for B-25); Safari supports the `main_frame` `regexSubstitution` redirect.
- **Refs:** History `docs/archive/architecture/AD-10.md` · B-12, B-16, B-25.

---

## AD-11: Third-Party Filter Lists & Licensing

- **Decision:** ads and trackers are blocked by EasyList and EasyPrivacy, converted to DNR static rulesets at development time.
- **Rules:**
  - **Conversion:** `scripts/build-rules.js` (`npm run rules:update`; run `npm ci` first) downloads the compiled lists from the EasyList GitHub Pages branch and converts them with `createConverter` from `@eyeo/webext-ad-filtering-solution` (GPL-3.0, devDependency, never shipped). Regex filters are dropped; plain `||domain^` filters are merged into `requestDomains` rules; blocking rules get ids from 1, non-blocking ones (`allow`, `allowAllRequests`, `modifyHeaders`) from `NON_BLOCKING_RULE_ID_MIN` (B-09); priorities ≤ `MAX_LIST_RULE_PRIORITY` (AD-05); the build fails above 30,000 static rules (Chrome's guaranteed minimum).
  - **Output:** `src/rules/easylist.json`, `easyprivacy.json`, `cosmetic.json` (AD-12) — committed, one rule per line, excluded from Prettier (`.prettierignore`) and from searches (`.ignore`). Ruleset ids in `STATIC_RULESET_IDS`. `scripts/build.js` never regenerates them and fails when one is missing.
  - **Redirect targets:** list `$redirect` filters become files `src/rules/redirect/<sha256-12>.<ext>` (`video/mp4`, `application/javascript`; another type fails the update) used via `redirect.extensionPath` — Firefox refuses `data:` URLs (B-17). `rules/redirect/*` is web-accessible in all manifests. The script never deletes old files.
  - **Chrome-only resource types:** `webbundle` and `webtransport` are removed (`removeChromeOnlyResourceTypes`) — Firefox rejects a whole rule naming them; a rule left with no type is dropped (B-15).
  - **Licensing:** own code MIT (`LICENSE`, © 2026 ViTec); the list files are adaptations under CC BY-SA 3.0 with attribution (`THIRD_PARTY_NOTICES.md`, `README.md` → License). Not legal advice — confirm before a commercial release.
- **Status:** Implemented (lists of 2026-12-06, `aabc96c`: 13,131 static rules; also used by Firefox, AD-05).
  - Known false positive (kept): `web-ext lint` / AMO warn `COINMINER_USAGE_DETECTED` on `rules/easyprivacy.json` — the only match is an EasyPrivacy rule that **blocks** `/coinhive.min.js`. A warning, not an error; never alter the rule text (P-05).
- **Refs:** History `docs/archive/architecture/AD-11.md` · B-09, B-15, B-17 · P-05.

---

## AD-12: Element Hiding (Cosmetic Filtering)

- **Decision:** list elements are hidden by a user-origin stylesheet that the background inserts into the page.
- **Rules:**
  - **Data:** `scripts/build-rules.js` parses `##` / `#@#` filters into `src/rules/cosmetic.json` (`generic`; `specific` and `exceptions` per domain; CC BY-SA, AD-11). Dropped: snippet (`#$#`), extended (`#?#`) and procedural filters (`:has-text`, `:-abp-…`, `:xpath`, …), entity domains (`example.*`), selectors containing `{` / `}`. Native `:has()` is kept.
  - **Flow:** `content.js` (top frame, `document_start`) sends `INJECT_COSMETIC`; the background answers only for `http(s)` pages with protection ON and the host not allowlisted, builds the CSS with `buildCosmeticCss` (`src/shared/cosmetic.js`: generic + the host's and parent domains' selectors, minus their exceptions) and inserts it — MV3 `scripting.insertCSS({ origin: 'USER' })`, Firefox `tabs.insertCSS(tabId, { code, cssOrigin: 'user', frameId, runAt: 'document_start' })`. The selector data is cached per worker / background-page lifetime (AD-03).
  - **CSS:** `:is(<≤1000 selectors>){display:none!important}` — `:is()` skips an invalid selector instead of dropping the rule. User-origin `!important` beats page CSS; the page CSP does not apply.
- **Status:** Implemented (MV3 and Firefox).
  - Known gaps: top frame only (no `all_frames`); a toggle or allowlist change applies on the next page load; procedural filters and scriptlets are not supported (`docs/QA/TODO.md` v0.5.4).
- **Refs:** History `docs/archive/architecture/AD-12.md`.

---

## AD-13: Permissions Policy

- **Decision:** a manifest permission exists only while a shipped feature calls the API that needs it. Add a row here in the same change as the permission. Removing one never prompts users; adding one can disable the extension until the user accepts.

| Permission | Targets | Needed for |
| :--- | :--- | :--- |
| `storage` | all | settings and lists (AD-04) |
| `tabs` | all | `tab.url` in `tabs.query` — the host for `GET_STATE`; dropping it needs a check on every target |
| `activeTab` | chrome, edge, safari | `getMatchedRules({ tabId })` without `declarativeNetRequestFeedback` (AD-05) |
| `declarativeNetRequest` | chrome, edge, safari | static and dynamic rules (AD-05, AD-11) |
| `declarativeNetRequestWithHostAccess` | firefox | the same DNR rules on Firefox MV2 (AD-05) |
| `scripting` | chrome, edge, safari | `scripting.insertCSS` (AD-12) |
| `webRequest` | chrome, edge, firefox | non-blocking listeners: total of blocked requests; on Firefox also the page counter (AD-05) |
| `alarms` | all | the 12-hour remote list check (AD-14) |
| `<all_urls>` (`host_permissions` on MV3) | all | DNR redirects to the block page (AD-10), CSS on every site (AD-12), `webRequest` |

- **Status:** Implemented — every listed permission has a caller in `src/`. Removed as unused: `notifications` (all), `declarativeNetRequestWithHostAccess` (MV3), `activeTab` (Firefox) — never re-add without a caller.
- **Refs:** History `docs/archive/architecture/AD-13.md`.

---

## AD-14: Remote Rule Updates & Rule-List Protection

- **Decision:** protect the *value* of curated lists, not their text — anything shipped or fetched is readable, and obfuscation is rejected by the stores (P-05). Deliver signed **data**, never code.
- **Rules:**
  - **Home and licence:** curated lists live in the separate public repository `vi-safety-lists` under their own data licence, published on GitHub Pages; a scheduled Actions job builds and signs them (private key only in an Actions secret). `src/rules/block_rules.json` stays an example.
  - **Sources:** permissive feeds only (MIT, CC0, commercial-use licence) plus own additions — no copyleft feeds (GPL, CC BY-SA). Every source and its licence is listed in the list repository's notices. Categories: Malware, Phishing; Adult, Gambling, Violence later, each with a licence check.
  - **Payload:** one file `lists.json` = `{ "payload": "<JSON text>", "signature": "<base64 ECDSA P-256 / SHA-256, IEEE P1363>" }`; payload `{ "version": <int>, "generatedAt": "<ISO 8601>", "categories": { "<id>": ["<domain>", …] } }` — domains only, never DNR rules. Accept only a higher `version`.
  - **Verify and apply:** WebCrypto ECDSA P-256 (public key `REMOTE_LISTS_PUBLIC_KEY`, `src/shared/constants.js`); the accepted list goes to `storage.local` (`LOCAL_KEYS`); its `storage.onChanged` applies the category rules through the shared queue (AD-05). Per enabled category: one `block` rule (subresources) and one `main_frame` rule (block page `?category=<id>`, AD-10) — rules 10 / 11 malware, 12 / 13 phishing, same priority as the user blocklist so the allowlist wins.
  - **Interval:** alarm `vi_remote_lists` every 720 min, created on install, update and browser start; a start-up check only when the last success is older than one period. Conditional `GET` with `If-None-Match`, `cache: 'no-store'` so a `304` reaches the code.
  - **Privacy and fail-open (AD-06):** no query, `credentials: 'omit'`; a failed fetch, signature or validation keeps the last accepted list; an invalid list is never applied.
  - **Quota:** remote rules share the dynamic-rule quota with the user rules.
  - **Rejected:** hashed domain lists (DNR needs plain domains), server-side lookups (hosts would leave the device), release-only updates (too old for phishing / malware).
- **Rules — Safari fallback (B-22):** Safari keeps no category rules above ~40k domains. `service-worker.js` `syncCategoryRules` reads the rules back (`getDynamicRules`); when the update throws or the rules are missing it logs a warning, removes rules 10–13 and sets `vi_category_fallback` in `storage.local`. `GET_STATE` from a content script then looks the page up in per-category `Set`s (`listedCategory`, `src/shared/rules.js`, built once per worker start) and answers `redirect` (block page `?category=<id>`, `plain` with warnings OFF); `content.js` follows it. `background.firefox.js` has no fallback.
- **Status:** Implemented — `src/shared/remote-lists.js` (`verifyEnvelope`, `parsePayload` drops invalid domains, `isStale`, `refreshRemoteLists`), `buildCategoryRules` (`src/shared/dynamic-rules.js`), both backgrounds; unit-tested; checked on Chrome, Firefox and Safari (history).
  - Known gaps: on Safari subresources from listed domains are not blocked (main frame only); each category sync on Safari still attempts the rules and logs the fallback warning (`docs/QA/TODO.md` v0.5.5).
- **Refs:** History `docs/archive/architecture/AD-14.md` · B-18, B-22, B-23, B-24 · P-08.

---

## AD-16: Browser Tests (Playwright)

- **Decision:** test the real extension in a real browser, separate from Jest (AD-07): Playwright (`@playwright/test`) for Chromium, `selenium-webdriver` for a few Firefox smoke tests — two separate commands. AD-15 is reserved for white-label (`docs/QA/TODO.md` v0.8.0).
- **Rules:**
  - **Browser:** Playwright's own Chromium with `dist/chrome` — branded Chrome / Edge refuse side-loading flags; Playwright cannot load an extension in Firefox.
  - **Firefox:** `tests/e2e/firefox/smoke.js` (Node test runner) with `dist/firefox` as a temporary add-on, headless; geckodriver `--allow-system-access` for a click on the real toolbar button. Selenium Manager finds or downloads geckodriver, usage statistics off. Test hosts resolve to a local server (`network.dns.localDomains`). Smoke tests only — new checks go to Playwright unless they are Firefox-specific.
  - **When:** by hand (`npm run test:e2e`, `npm run test:e2e:firefox`), Chromium also from the Actions tab, or on a `v*` tag — not on every push.
  - **Safety:** every host resolves to a local server (`--host-resolver-rules`, `--no-proxy-server`), so a listed host never reaches the real site, even when a check fails. Only the signed-list host stays real (AD-14); tests take their listed hosts from that list.
  - **Popup:** the real popup, opened with `action.openPopup()` and driven over the DevTools protocol (`tests/e2e/popup-driver.js`) — `popup.html` in a tab would answer for its own tab (B-05).
  - **Rejected:** Selenium for all browsers.
- **Status:** Implemented for Chromium (covered checks: **Local** in `docs/QA/CHECKS.md`) and Firefox (B-37, QA-B12). Not covered: the other checks on Firefox, Safari, Edge's own UI, the toolbar click and the blocked counter in Chromium (`openPopup()` grants no `activeTab`), live ad sites (QA-A).
- **Refs:** History `docs/archive/architecture/AD-16.md` · B-05.
