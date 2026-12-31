# AGENTS.md — Vi-Safety Cross-Browser Extension: Engineering Rules & Context Boundaries

@.agents/HANDOFF.md

> **Boot Sequence:** Read `.agents/HANDOFF.md` before any action. Read the ADRs listed in §2 that cover the files you will touch (`.agents/architecture.md`) before changing them — always before changing rule schemas, storage or manifest permissions.
> **Source of truth:** the repository on disk. Copies of these docs elsewhere (Claude Project knowledge, Gems, chat uploads) may be stale.

## Mandatory Boot Sequence

1. Read `.agents/HANDOFF.md` before proposing or making any changes.
2. Read the relevant ADRs in `.agents/architecture.md` for every file you plan to touch.
3. If the task matches a workflow in `.agents/skills/`, read that `SKILL.md` before executing.

## Mandatory Exit Sequence

1. Update `.agents/HANDOFF.md` with: current branch/commit, modified files, verified test results, dead ends, and the single next action.
2. Update `TODO.md` if a task was completed or added.

---

## 1. Project Identity & Stack

- **Project:** `vi-safety-extension` — product name **ViGuard** (store name `ViGuard — Ad, Tracker & Malware Blocker`, `_locales/en/messages.json`), publisher ViTec; Firefox ID `viguardext@vitec.com`, Safari bundle ID `com.vitec.viguardext` — cross-browser content safety & blocker extension (**Chrome, Edge, Safari** MV3; **Firefox** MV2).
- **Goals** (not the current state — what is implemented: ADR **Status** lines in `.agents/architecture.md`):
  1. **Ad, tracker & harmful content blocking:** network request blocking (`declarativeNetRequest` on every target — Firefox MV2 from Firefox 128, AD-05) and `document_start` block overlay injection.
  2. **Configurable categories & site overrides:** toggle categories (*Malware*, *Phishing*, *Adult*, *Gambling*, *Violence*) plus per-site Allowlist and Blocklist persisted in `storage.sync`.
  3. **Multi-browser packaging:** webpack build per target (`npm run build:<target>`, `npm run build:all`) outputting to `dist/{chrome,edge,firefox,safari}`.
- **Stack:** Node.js ≥ 22, npm ≥ 10.5.1, JavaScript (ES2022+ ESM), webpack (`webpack.config.js`) with Babel 8 (`babel-loader` 10), Jest (`--experimental-vm-modules`), ESLint (`eslint.config.js`), Prettier (`.prettierrc.json`), `web-ext` (`web-ext-config.mjs`).
- **Shell:** Windows `cmd.exe` — always give single-line commands.
- **Verification commands:**
  - Test: `npm test` — prints summary and failures only; full output: `npm test -- --verbose --silent=false`
  - Coverage: `npm run test:coverage`
  - Lint: `npm run lint` (`src/`, `scripts/`, `tests/`)
  - Format: `npm run format:check` — CI gate since 2026-12-06; fix with `npm run format`
  - Build: `npm run build:all` (one target: `npm run build:chrome`)
  - Firefox run: `npm run fx:run` (`web-ext run`)
  - All gates before a commit: `npm run verify` (lint, format check, unit tests, `build:all`; no browser tests)
  - Browser tests: `npm run test:e2e` (builds Chrome first; once per Playwright version: `npm run test:e2e:install`) — AD-16
  - Browser checks: `docs/qa.md` — §1 there says which checks a change needs
  - Update the EasyList / EasyPrivacy rulesets: `npm run rules:update` (AD-11)
  - Version: `package.json` `version` is the single source — webpack writes it into every `dist/<target>/manifest.json`; `src/manifest/*.json` have no `version` field (AD-01).
  - Git hooks: `npm install` / `npm ci` runs `prepare` → `git config core.hooksPath .githooks`; `.githooks/pre-commit` rejects staged CRLF files, ESLint errors and Prettier differences (bypass: `git commit --no-verify`).
  - Commit & push (always together, one line): `git add -A && git commit -m "<subject>" -m "<trailer>" && git push`

---

## 2. Module Boundaries & ADR Index

Never invent new top-level architectures — respect these module boundaries. Never add a top-level module without a new ADR.

```text
vi-safety-extension/
├── scripts/                 # build.js, build-rules.js, generate-icons.js, package.js
├── src/
│   ├── background/          # service-worker.js (MV3) + background.firefox.js (MV2)
│   ├── blockpage/           # blockpage.{html,css,js} — block page, DNR redirect target (AD-10)
│   ├── content/             # content.js, content.css (document_start block overlay)
│   ├── manifest/            # manifest.{chrome,edge,firefox,safari}.json
│   ├── options/             # options.{html,css,js}
│   ├── popup/               # popup.{html,css,js} (360px)
│   ├── rules/               # block_rules.json + generated easylist.json, easyprivacy.json (static rulesets, AD-11), redirect/ (packaged redirect targets, B-17), cosmetic.json (AD-12)
│   ├── shared/              # browser-polyfill.js, constants.js, cosmetic.js, dynamic-rules.js, remote-lists.js, request-counter.js, retry.js, rules.js, serial-queue.js, storage.js
│   ├── utils/               # empty — DOM helpers arrive with the feature that needs them (AD-02)
│   ├── assets/icons/        # icon.svg + generated icon-{16,32,48,128}.png
│   └── _locales/en/         # messages.json (single i18n source, copied to dist by webpack)
├── tests/unit/              # Jest ESM unit tests (*.test.js)
├── tests/e2e/               # Playwright browser tests (*.spec.js, AD-16)
├── .agents/               # HANDOFF.md, architecture.md (ADRs), skills/
└── docs/                    # qa.md (browser test manual), dev/workflow.md, dev/draft-mobile-support.md, future/draft_white-label.md (Planned design notes, v0.8.0)
```

- **`src/background/`** (`service-worker.js` & `background.firefox.js`):
  - **Stateless MV3 lifecycle (`service-worker.js`):** terminates after ~30 s. Never rely on in-memory globals — hydrate from `src/shared/storage.js` on startup/events. Register all `runtime.onMessage` and `declarativeNetRequest` listeners synchronously at the top level.
  - **Firefox MV2 (`background.firefox.js`):** persistent background page; the same `declarativeNetRequest` rule sync as the service worker, plus non-blocking `webRequest` listeners for the page block estimate (AD-05).
- **`src/content/`** (`content.js`, `content.css`): isolated-world DOM access at `document_start`. Never call `tabs`, `scripting` or `declarativeNetRequest` directly — message the background worker instead. Prefix all injected CSS/IDs.
- **`src/shared/`** (`browser-polyfill.js`, `constants.js`, `cosmetic.js`, `dynamic-rules.js`, `remote-lists.js`, `request-counter.js`, `retry.js`, `rules.js`, `serial-queue.js`, `storage.js`): core business logic, normalized rule helpers, storage wrapper and cross-browser API shim (`chrome`→`browser` on MV3; replaced by `webextension-polyfill` in Firefox builds). Must remain 100 % free of `window`/`document` DOM calls.
- **`src/utils/`** (empty): DOM helpers for `content/`, `popup/` and `options/` only, created with the feature that needs them (element hiding needs none — AD-12). **Never** import it inside `background/` or `shared/`. Pure, non-DOM helpers (URL checks, list logic) belong in `src/shared/`.

### 2b. Platform Constraints

- **Chrome, Edge & Safari (MV3):** use `declarativeNetRequest` static rules (`src/rules/block_rules.json`). Runtime allow/block overrides via `updateDynamicRules` are the target design (AD-05, not implemented yet).
- **Firefox (MV2, 128+):** `declarativeNetRequest` static + dynamic rules like MV3, but no `getMatchedRules` / `setExtensionActionOptions` (no badge) and no error page for a blocked navigation (redirect instead, AD-10); route promise-based WebExtensions APIs via `src/shared/browser-polyfill.js`; validate with `web-ext-config.mjs`.

**ADR index** (titles only — status and details live in `.agents/architecture.md`):

| ADR | Title | Covers |
| :--- | :--- | :--- |
| AD-01 | Single-Repo, Webpack Build per Target | `scripts/`, `webpack.config.js`, `src/` layout |
| AD-02 | Strict Execution Context Separation | `src/shared/`, `src/utils/`, `src/background/`, `src/content/` |
| AD-03 | Stateless Service Worker Lifecycle (MV3) | `src/background/service-worker.js` |
| AD-04 | Cross-Browser Storage & Polyfill Strategy | `src/shared/storage.js`, `src/shared/browser-polyfill.js` |
| AD-05 | Browser-Native Network & Overlay Blocking | `src/background/`, `src/rules/`, `src/content/` |
| AD-06 | Fail-Open Safety & Zero Telemetry | all runtime code |
| AD-07 | Test-First Quality Gate (Jest ESM) | `tests/`, `jest.config.js` |
| AD-08 | Node.js Toolchain Baseline | `package.json`, `.github/workflows/` |
| AD-09 | Host Matching Semantics (Allowlist / Blocklist) | `src/shared/rules.js` and every list operation |
| AD-10 | Extension Block Page (MV3) | `src/blockpage/`, manifests `web_accessible_resources`, `webpack.config.js` |
| AD-11 | Third-Party Filter Lists & Licensing | `scripts/build-rules.js`, `src/rules/`, `LICENSE`, `THIRD_PARTY_NOTICES.md` |
| AD-12 | Element Hiding (Cosmetic Filtering, MV3) | `src/shared/cosmetic.js`, `src/background/service-worker.js`, `src/background/background.firefox.js`, `src/content/content.js`, `src/rules/cosmetic.json` |
| AD-13 | Permissions Policy | `src/manifest/*.json` `permissions` / `host_permissions` |
| AD-14 | Remote Rule Updates & Rule-List Protection | remote list fetch / verify / apply, `src/shared/constants.js` public key |
| AD-16 | Browser Tests (Playwright) | `tests/e2e/`, `playwright.config.js`, `.github/workflows/browser-tests.yml` |

---

## 3. Engineering & Quality Gates

- **Response Format:** always state which module (`src/shared/`, `src/background/`, `src/content/`, etc.) a file belongs to, and include single-line `cmd.exe` verification commands (`npm test`, `npm run lint`, `npm run build:all`).
- **Docs Describe Code:** docs state only behaviour present in the code. Goals and designs are marked *Planned* or `Partial` / `Not implemented` in `.agents/architecture.md`. When docs and code disagree, code is the truth — report the divergence, fix the doc, never "verify" a feature without locating its implementation and running the verification commands.
- **Test-First Bug Gate (AD-07):** a confirmed bug gets a test with the **correct** expectation marked `test.failing(...)` (Jest ≥ 28), named after its bug ID (`B-01: ...`). It passes while the bug exists; the fix makes it fail, forcing the switch to `test(...)` in the fixing commit. Register the bug in `TODO.md` → Open Bugs Register. Decision logic lives in `src/shared/` as pure functions; code that needs a real DOM gets a check in `docs/qa.md`.
- **Mock external boundaries:** mock browser APIs; never make live network calls.
- **ESM Mocking:** static `import`s are hoisted. A module that reads a global at load time (e.g. `storage.js` → `chrome.storage`) must be loaded with `await import(...)` after the mock is set up.
- **Search:** never print matches from generated files (`src/rules/easylist.json`, `easyprivacy.json`, `cosmetic.json`, `package-lock.json`) — about 1 MB per line. `.ignore` hides them from ripgrep; with `git grep` or `grep` exclude them yourself.
- **No speculative code:** no unused helpers or placeholder stubs — a helper arrives with the feature and test that use it.
- **No secrets** in the repo or in git remote URLs (existing exception: see handoff §4 Do-Not-Raise).
- **Scope:** work only on the active sub-version (`TODO.md`, queue in `.agents/HANDOFF.md` §3). Findings outside it are reported and registered in `TODO.md`, not fixed.
- **Decisions:** items marked `[DECISION]` get options + trade-offs + a recommendation; wait for the user before coding.
- **Docs first:** before changing code, write the plan into the dev docs — the `TODO.md` item (what, which files, how verified) and handoff §3 / §5 *Exact next edit*; then code; then sync the results (§4) (user rule 2026-12-05).
- **Commit commands:** whenever a commit is proposed or made, give the push in the same single-line `cmd.exe` command (`git add -A && git commit … && git push`) — never a commit without its push (user rule 2026-12-05).
- **Definition of Done (per sub-version):** `npm test` green, `npm run lint` without errors, `npm run format:check` clean, `npm run build:all` succeeds, the browser checks `docs/qa.md` §1 lists for the change passed (or are named as open in `TODO.md`), docs synced (§4), one commit per sub-version (the user commits).

---

## 4. Doc Sync Rule (one fact = one owner)

Every change updates the owner of each affected fact, **in the same change** (user decision 2026-12-04). Other files reference by ID (`AD-xx`, `B-xx`) — never copy the description.

| Fact | Owner | Never put it in |
| :--- | :--- | :--- |
| Goals, stack, commands, module boundaries, rules, Pitfalls | `AGENTS.md` | handoff, workflow.md |
| Decisions, their **Status** (incl. known gaps), changes (`old → new, date, reason`) | `.agents/architecture.md` | handoff, TODO |
| Current focus, last measured baseline, next 1–3 IDs, blockers, do-not-raise list | `.agents/HANDOFF.md` (≤ 100 lines, overwrite) | history, roadmap |
| Roadmap, active tasks, **open** bugs, `[DECISION]` items | `TODO.md` (≤ 100 lines; finished work → `CHANGELOG.md`) | closed bugs |
| Completed work, closed bugs (Closed Bugs Register), release history | `CHANGELOG.md` (under `[Unreleased]` until the sub-version is committed; not loaded in AI chats) | — |
| Browser checks: which, when, how, expected results, ad-counter baseline | `docs/qa.md` | TODO, handoff, README |
| Human setup, VS Code tasks, Safari Xcode packaging, store submission | `README.md` (not loaded in AI chats) | — |

- A changed decision is written explicitly — `*(Changed YYYY-MM-DD: old → new. Reason: …)*` — never silently overwritten.
- Won't-fix bugs move to `CHANGELOG.md` **and** get a line in the handoff's Do-Not-Raise list.
- **Handoff size:** every line must be true today; overwrite, never append history or keep superseded briefs; maximum 100 lines. Past 100 lines, move the oldest part to `docs/archive/todos/todo_<YYYYMMDDTHHMMSS>.md` (local time, never edited afterwards).
  - *(Changed 2026-12-04: max 150 lines → soft 300 lines, every line true today. Reason: user — new sessions need full current context; the real risk is stale/historical content.)*
  - *(Changed 2026-12-05: soft 300 lines → soft 120 lines. Reason: blueprint migration — decisions, known gaps, bug plan and closed bugs now live in their owner files, so the handoff is only a pointer; user decision.)*
  - *(Changed 2026-12-31: soft 120 lines → maximum 100 lines, overflow archived. Reason: user — fewer tokens per new chat.)*

---

## 5. Pitfalls (lessons learned — do not repeat)

Format: `- <imperative rule> — <root cause> (YYYY-MM-DD)`. Add a line whenever a mistake costs time; never delete one without the user's OK.

- Load a module that reads globals at load time with `await import()` after the mock — static ESM imports are hoisted; `storage.test.js` failed on every run because of this (2026-12-04).
- There is no plain-copy build — content scripts use ESM `import` and must be bundled by webpack; the old plain copy was always wiped by webpack `clean: true` (2026-12-04).
- Never mark a documented feature "verified" without locating its code — `updateDynamicRules` and the warning-page toggle were documented but never implemented (2026-12-04).
- Required build folders (`_locales`, `rules`) must fail the build when missing — `noErrorOnMissing` produced a dist that did not load (2026-12-04).
- No obfuscation of shipped code — Chrome Web Store and Firefox AMO reject it; minification only (2026-12-04).
- No credentials in the git remote URL (`https://<token>@github.com/...`) — a token was exposed this way (2026-12-04).
- No speculative helpers — write a helper together with the feature and test that use it; the scaffold's `dom-utils.js` held 4 unused functions and alone failed the coverage gate (2026-12-04).
- Run every DNR call (`updateDynamicRules`, `updateEnabledRulesets`) through the one rule-sync queue — Safari executes overlapping calls out of order or fails them (B-19 2026-12-07, B-23 2026-12-08).
- Give the user's DNR rules a priority above every list rule — EasyList uses priorities 1000–2010, so an allowlist at priority 2 would lose to list rules (2026-12-05).
