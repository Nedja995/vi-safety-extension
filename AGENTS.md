# AGENTS.md — Vi-Safety Extension: Engineering Rules

@.agents/HANDOFF.md

## Boot — every session

1. Read `.agents/HANDOFF.md` (imported above): current state, blockers, the next action.
2. Before you touch a file, read the ADRs that cover it (§2 index → `.agents/architecture.md`) — always before changing rule schemas, storage or manifest permissions. Before reversing a decision, read its history file (`docs/archive/architecture/AD-xx.md`).
3. Before you change anything a user sees, read `docs/product_specification.md`; never remove a listed feature, button or text without the user's explicit decision.
4. If a skill matches the task, read its `SKILL.md` first: `.agents/skills/qa/` (browser checks, `tests/e2e/`), `.agents/skills/session-env/` (cloud VM, macOS), `.agents/skills/README.md` (writing a skill).
5. The repository on disk is the source of truth; copies elsewhere (Project knowledge, Gems, uploads) may be stale.

## Exit — end of every task

1. Overwrite `.agents/HANDOFF.md`: focus, measured results, blockers, the exact next action.
2. Update `docs/QA/TODO.md` (task done or added); finished work → `CHANGELOG.md`.
3. Changed a decision → ADR rewritten, old text in its history file (§4). A file over its size limit → archive the oldest part (§4).

---

## 1. Project Identity & Stack

- **Project:** `vi-safety-extension` — product **ViGuard** (store name `ViGuard — Ad, Tracker & Malware Blocker`, `src/_locales/en/messages.json`), publisher ViTec; Firefox ID `viguardext@vitec.com`, Safari bundle ID `com.vitec.viguardext`. Cross-browser content safety & blocker: **Chrome, Edge, Safari** (MV3), **Firefox** (MV2, ≥ 128).
- **Goals** (what is implemented: the ADR Status lines):
  1. Ad, tracker and harmful-content blocking — `declarativeNetRequest` on every target (AD-05), block page (AD-10), element hiding (AD-12).
  2. Categories (*Malware*, *Phishing*, *Adult*, *Gambling*, *Violence*) and a per-site allowlist / blocklist in `storage.sync` (AD-04, AD-14).
  3. One webpack build per target → `dist/{chrome,edge,firefox,safari}` (AD-01).
- **Stack:** Node.js ≥ 22, npm ≥ 10.5.1 (AD-08), JavaScript ES2022+ ESM, webpack + Babel 8, Jest (`--experimental-vm-modules`), Playwright and selenium-webdriver (AD-16), ESLint (`eslint.config.js`), Prettier (`.prettierrc.json`), `web-ext` (`web-ext-config.mjs`).
- **Shell:** Windows `cmd.exe`, single-line commands. Other environments: `session-env` skill.
- **Commands:**
  - All gates before a commit: `npm run verify` (lint, format check, unit tests, `build:all`; no browser tests)
  - Test: `npm test` (summary and failures only; full output `npm test -- --verbose --silent=false`) · Coverage: `npm run test:coverage`
  - Lint: `npm run lint` · Format: `npm run format:check` (CI gate; fix with `npm run format`)
  - Build: `npm run build:all` (one target: `npm run build:chrome`) · Firefox run: `npm run fx:run`
  - Everything: `npm run test:all` (`verify` + both browser tests, about 4 min); in Claude Code: `test-runner` agent (`.claude/agents/test-runner.md`)
  - Browser tests: `npm run test:e2e` (builds Chrome first; once per Playwright version `npm run test:e2e:install`) — which checks a change needs: `qa` skill §1
  - Browser tests, Firefox: `npm run test:e2e:firefox` (builds Firefox first; separate from `test:e2e` and `verify`)
  - Filter lists: `npm run rules:update` (AD-11)
  - Commit and push, always together, one line: `git add -A && git commit -m "<subject>" -m "<trailer>" && git push`
- **Version:** `package.json` `version` only — webpack writes it into every built manifest (AD-01).
- **Git hooks:** `npm install` / `npm ci` sets `core.hooksPath .githooks`; `.githooks/pre-commit` rejects staged CRLF files, ESLint errors and Prettier differences (bypass: `git commit --no-verify`).

---

## 2. Module Boundaries & ADR Index

Respect these boundaries. Never add a top-level module without a new ADR.

```text
vi-safety-extension/
├── scripts/             # build.js, build-rules.js, generate-icons.js, package.js
├── src/
│   ├── background/      # service-worker.js (MV3), background.firefox.js (MV2)
│   ├── blockpage/       # blockpage.{html,css,js} — DNR redirect target (AD-10)
│   ├── content/         # content.js, content.css — document_start overlay, element-hiding request
│   ├── manifest/        # manifest.{chrome,edge,firefox,safari}.json
│   ├── options/         # options.{html,css,js}
│   ├── popup/           # popup.{html,css,js} (360 px)
│   ├── rules/           # block_rules.json; generated easylist.json, easyprivacy.json, cosmetic.json, redirect/ (AD-11, AD-12)
│   ├── shared/          # browser-polyfill, constants, cosmetic, dynamic-rules, remote-lists, request-counter, retry, rules, serial-queue, storage (.js)
│   ├── utils/           # empty — DOM helpers arrive with the feature that needs them (AD-02)
│   ├── assets/icons/    # icon.svg + generated icon-{16,32,48,128}.png
│   └── _locales/en/     # messages.json — the only i18n source
├── tests/unit/          # Jest (*.test.js, AD-07)
├── tests/e2e/           # Playwright (*.spec.js, AD-16)
├── .claude/agents/      # test-runner.md — runs all tests, changes nothing
├── .agents/             # HANDOFF.md, architecture.md (ADRs), skills/ (qa, session-env, README.md)
└── docs/
    ├── product_specification.md  # every user-visible feature, screen, text and setting
    ├── QA/              # TODO.md (roadmap, open bugs), CHECKS.md (browser checks), data/, tools/
    ├── dev/             # for the user: project-overview, commands, guidelines, improvement-plan
    └── archive/         # old versions of every doc — never edited (§4)
```

- **`src/background/`:** `service-worker.js` is stateless — no state only in globals, read settings from `src/shared/storage.js` on every event, register every listener synchronously at the top level (AD-03). `background.firefox.js` is a persistent page with the same DNR rule sync plus non-blocking `webRequest` listeners for the page counter (AD-05).
- **`src/content/`:** isolated world at `document_start`. Never call `tabs`, `scripting` or `declarativeNetRequest` — message the background. Prefix every injected CSS class and ID (`vi-`).
- **`src/shared/`:** business logic, rule helpers, storage wrapper, API shim — 100 % free of `window` / `document`. Pure non-DOM helpers (URL checks, list logic) go here.
- **`src/utils/`:** DOM helpers for `content/`, `popup/`, `options/` only. Never import it in `background/` or `shared/`.

### 2b. Platform Constraints

- **All targets:** blocking runs in the browser's DNR engine — static rulesets plus dynamic rules for the user lists and the remote categories (AD-05, AD-14). Every DNR call goes through the one rule-sync queue (P-08).
- **Firefox (MV2, ≥ 128):** no `getMatchedRules` / `setExtensionActionOptions` (counter is an estimate, AD-05); no error page for a blocked navigation (plain block page instead, AD-10); promise APIs via `webextension-polyfill`; validate with `web-ext-config.mjs`.
- **Safari (MV3):** rejects `getMatchedRules` (popup reads the badge, B-20); ignores subresource redirects (B-17 gap); keeps no category rules above ~40k domains (page-check fallback, B-22); runs overlapping DNR calls out of order (P-08).

### ADR index (details: `.agents/architecture.md`)

| ADR | Title | Covers |
| :--- | :--- | :--- |
| AD-01 | Single-Repo, Webpack Build per Target | `scripts/`, `webpack.config.js`, `src/` layout |
| AD-02 | Strict Execution Context Separation | `src/shared/`, `src/utils/`, `src/background/`, `src/content/` |
| AD-03 | Stateless Service Worker Lifecycle (MV3) | `src/background/service-worker.js` |
| AD-04 | Cross-Browser Storage & Polyfill Strategy | `src/shared/storage.js`, `src/shared/browser-polyfill.js` |
| AD-05 | Browser-Native Network & Overlay Blocking | `src/background/`, `src/rules/`, `src/content/` |
| AD-06 | Fail-Open Safety & Zero Telemetry | all runtime code |
| AD-07 | Test-First Quality Gate (Jest ESM) | `tests/unit/`, `jest.config.js` |
| AD-08 | Node.js Toolchain Baseline | `package.json`, `.github/workflows/` |
| AD-09 | Host Matching Semantics (Allowlist / Blocklist) | `src/shared/rules.js`, every list operation |
| AD-10 | Extension Block Page | `src/blockpage/`, manifests `web_accessible_resources`, `webpack.config.js` |
| AD-11 | Third-Party Filter Lists & Licensing | `scripts/build-rules.js`, `src/rules/`, `LICENSE`, `THIRD_PARTY_NOTICES.md` |
| AD-12 | Element Hiding (Cosmetic Filtering) | `src/shared/cosmetic.js`, both backgrounds, `src/content/content.js`, `src/rules/cosmetic.json` |
| AD-13 | Permissions Policy | `src/manifest/*.json` `permissions` / `host_permissions` |
| AD-14 | Remote Rule Updates & Rule-List Protection | remote list fetch / verify / apply, `src/shared/remote-lists.js`, public key in `constants.js` |
| AD-16 | Browser Tests (Playwright) | `tests/e2e/`, `playwright.config.js`, `.github/workflows/browser-tests.yml` |

---

## 3. Engineering & Quality Gates

- **Response format:** name the module of every file (`src/shared/`, `src/background/`, …) and give single-line `cmd.exe` verification commands.
- **Docs describe code:** docs state only behaviour present in the code; goals are marked *Planned*, gaps `Partial` / `Not implemented` in the ADR Status. Docs and code disagree → code wins: report it and fix the doc. Never "verify" a feature without locating its code and running the commands (P-03).
- **Test-first bug gate (AD-07):** a confirmed bug gets a `test.failing(...)` test with the correct expectation, named `B-xx: …`, registered in `docs/QA/TODO.md` → Open Bugs Register; the fixing commit switches it to `test(...)`. Decision logic goes into `src/shared/` as pure functions; code that needs a real browser gets a check in `docs/QA/CHECKS.md`.
- **Mocks:** mock browser APIs; never make live network calls in Jest. Load a module that reads a global at load time with `await import(...)` after the mock (P-01).
- **Search:** never print matches from generated files (`src/rules/*.json`, `package-lock.json`) — about 1 MB per line. `.ignore` hides them from ripgrep; exclude them yourself with `git grep` / `grep`.
- **No speculative code:** no unused helpers or stubs — a helper arrives with the feature and test that use it (P-07).
- **No secrets** in the repo or in git remote URLs (P-06; the one exception: handoff §4 Do-Not-Raise).
- **Scope:** work only on the active task (`.agents/HANDOFF.md` §3, `docs/QA/TODO.md`). Register findings outside it in `docs/QA/TODO.md`; do not fix them.
- **Decisions:** `[DECISION]` items get options, trade-offs and a recommendation; wait for the user before coding.
- **Docs first:** before code, write the plan — the `docs/QA/TODO.md` item (what, which files, how verified) and handoff §3 / §5 *Exact next edit*; then code; then sync the docs (§4).
- **Commits:** the user commits. Give every commit together with its push in one line (§1).
- **Definition of done (per sub-version):** `npm run verify` green; the browser checks the `qa` skill §1 lists for the change passed or are named as open in `docs/QA/TODO.md`; docs synced (§4); one commit per sub-version.

---

## 4. Doc Ownership & Archive (one fact = one owner)

Update the owner of every affected fact **in the same change**. Other files reference it by ID (`AD-xx`, `B-xx`, `P-xx`, `QA-xx`) or path — never copy the text.

| Fact | Owner | Limit |
| :--- | :--- | :--- |
| User-visible behaviour: features, screens, buttons, texts, settings | `docs/product_specification.md` | current behaviour only |
| Goals, stack, commands, boundaries, rules, pitfalls | `AGENTS.md` | — |
| Decisions, their Status and known gaps | `.agents/architecture.md` | invariants only |
| Current focus, measured baseline, next action, blockers, do-not-raise | `.agents/HANDOFF.md` | 100 lines, overwrite |
| Roadmap, active tasks, open bugs, `[DECISION]` items | `docs/QA/TODO.md` | 100 lines |
| Completed work, closed bugs (Closed Bugs Register), releases | `CHANGELOG.md` | current milestone and newer |
| Rules for browser checks (which, who, safety) | `.agents/skills/qa/SKILL.md` | — |
| Browser check list, baseline, release checklist | `docs/QA/CHECKS.md` | — |
| Repeatable procedures | `.agents/skills/<name>/SKILL.md` | < 200 lines |
| Map of all commands, tasks, hooks, CI; working-with-AI guide; tool and test improvements | `docs/dev/` (`commands.md`, `guidelines.md`, `improvement-plan.md`) | read only for that topic |
| Old versions of any doc | `docs/archive/<doc>/` | never edited |
| Human setup, VS Code tasks, Safari Xcode, store submission | `README.md` | not loaded in AI chats |

**Archive rules** (`docs/archive/`, local time `YYYYMMDDTHHMMSS`; a file there is never edited afterwards):

- **ADR changed:** add the old text to the top of `docs/archive/architecture/AD-xx.md` with the date and the reason (`old → new`), then rewrite the ADR. Verification stories and measured numbers go there too, never into the ADR.
- **Rule in this file changed:** add the old line with date and reason to `docs/archive/agents/agents_<timestamp>.md`.
- **`.agents/HANDOFF.md` over 100 lines:** move the oldest part to `docs/archive/handoff/handoff_<timestamp>.md`.
- **`docs/QA/TODO.md` over 100 lines:** move finished work to `CHANGELOG.md` first; then move the rest that is not current to `docs/archive/todo/todo_<timestamp>.md`.
- **`CHANGELOG.md`:** when a milestone (`x.y.0`) is completed and a newer one is in progress, move the older one to `docs/archive/changelog/`. The Closed Bugs Register stays in `CHANGELOG.md`.
- **Won't-fix bug:** row to `CHANGELOG.md` → Closed Bugs Register **and** a line in the handoff Do-Not-Raise list.

---

## 5. Pitfalls (lessons learned — do not repeat)

Format: `- P-xx: <imperative rule> — <root cause> (date)`. Add one whenever a mistake costs time; never delete one without the user's OK. ADRs reference them by ID.

- P-01: Load a module that reads globals at load time with `await import()` after the mock — static ESM imports are hoisted; `storage.test.js` failed on every run (2026-12-04).
- P-02: There is no plain-copy build — content scripts use ESM `import` and must be bundled by webpack; the old plain copy was always wiped by webpack `clean: true` (2026-12-04).
- P-03: Never mark a documented feature "verified" without locating its code — `updateDynamicRules` and the warning-page toggle were documented but never implemented (2026-12-04).
- P-04: Required build folders (`_locales`, `rules`) must fail the build when missing — `noErrorOnMissing` produced a dist that did not load (2026-12-04).
- P-05: No obfuscation of shipped code — Chrome Web Store and Firefox AMO reject it; minification only (2026-12-04).
- P-06: No credentials in the git remote URL (`https://<token>@github.com/...`) — a token was exposed this way (2026-12-04).
- P-07: No speculative helpers — write a helper together with the feature and test that use it; the scaffold's `dom-utils.js` held 4 unused functions and alone failed the coverage gate (2026-12-04).
- P-08: Run every DNR call (`updateDynamicRules`, `updateEnabledRulesets`) through the one rule-sync queue — Safari executes overlapping calls out of order or fails them (B-19 2026-12-07, B-23 2026-12-08).
- P-09: Give the user's DNR rules a priority above every list rule — EasyList uses priorities 1000–2010, so an allowlist at priority 2 would lose to list rules (2026-12-05).
- P-10: Decide from the settings a finished rule sync applied, not from storage — a newer change can be stored while an older sync is still reporting; the first B-25 fix failed this way, and a green test run twice did not show it: repeat timing tests (`--repeat-each`) (2026-12-31).
- P-11: Never let the popup's first render wait for a new read — ask for extra data with its own message afterwards; a click before the first render sends the wrong toggle value (B-38), and the total in `GET_STATS` made QA-P5 fail 6 of 15 (2026-12-31).
