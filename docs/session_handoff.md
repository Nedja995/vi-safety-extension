# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.5.1` (2026-12-06, `CHANGELOG.md` [0.5.1]); last commit `2b87320` (B-19 fix)
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f` · v0.2.4 `a62e4b4`, `687babc`, `1f3a261` · v0.3.1 `1f3a261`, `10e304f`, `8eff1fa`, `0db126f`, `f245aa5`, `0515ed7` · v0.3.2 `f7a6fca`, `06ba4d8`, `9ff2940` · v0.4.1 (in progress) / v0.4.2 `bb1106a`, `bb6a6d9`, `f7aea9a`, `975c9ab`, `2279a8f`, `ca646f2` · v0.4.3 `6ca379b`, `83fb409`, `74bd889`, `2f45b85`, `b468a7a`, `c0b871a`, `8282a6a` · v0.5.1 `75ebb91`, `2c333c1`, `aabc96c`, `cdcd8f0`, `6c4dd54`, `3456b06`, `194b29f`
- **Active milestone:** `TODO.md` → `v0.5.2` Popup Redesign: Per-Site Protection Toggle (user design 2026-12-06). `v0.4.1` parked: only Safari left (user's Mac, today); v0.5.1 released 2026-12-06.
- **Current focus:** Safari on the user's Mac (v0.4.1 + v0.5.2 check 7) — extension runs as a temporary extension in Safari 26; B-19 fixed (`2b87320`); B-22 and B-23 code done (Safari checks pending); open Safari bugs B-20, B-21, B-22 (`TODO.md` Open Bugs Register), more in the user's list `docs/bugs_macos/macos_bugs.md`. Also open: B-02.
- **Version numbers:** `package.json` `0.5.1` (= last release) is the single source, injected into every built manifest (AD-01).

---

## 2. Last Measured Verification Baseline (2026-12-08, Node 22)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 9 suites, **287 passed**, no `test.failing` left (VM, 2026-12-08; coverage last measured 2026-12-06: 98.89 % lines) |
| Coverage | `npm run test:coverage` | threshold met: 98.88 % lines, 97.56 % branches, 100 % functions |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) (2026-12-08) |
| Format | `npm run format:check` | clean (2026-12-08) — CI gate since `6c4dd54`; `.githooks/pre-commit` checks staged files (CRLF, ESLint, Prettier) |
| Build | `npm run build:all` | VM: webpack build of all 4 targets to `/tmp` (2026-12-06); `web-ext lint` 0 errors. User Windows build pending |
| End-to-end | headless Chrome 158 (VM) | AD-14 flow against the live list — AD-14 Status |

---

## 3. Next Queue (execute in order)

1. **Safari bugs first (v0.4.1, user 2026-12-07), one at a time:** B-22 code done — Safari check; B-23 code done (one shared queue) — Safari check; then B-20 (popup page count, `activeTab`), B-21 (popup colours) → plan each in `TODO.md` first. Then v0.5.2 check 7 → release `0.5.2`.
2. **Then:** `[DECISION]` B-19 Firefox parity (`TODO.md` v0.4.1); v0.5.3 (plan first).

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** commits (v0.5.1 release, v0.5.2 popup); manual popup checks; Mac for Safari (v0.4.1). Licence of `lists.json` and Tempest's reply: `TODO.md` v0.6.0 (not blocking).
- **Open decisions (not scheduled before v0.5.x):** free / paid tiers — `TODO.md` v0.6.0 `[DECISION]` (tentative); lists outgrowing `storage.sync` — `TODO.md` v0.5.3 `[DECISION]`.
- **Known gaps** (documented or intended, not implemented — never "verify" these): AD-04, AD-05, AD-14 Status lines; `TODO.md` v0.3.1, v0.4.3, v0.5.3 *Large Lists & Device Sync*.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it; the repo is public, the token is only in the local `.git/config` (user, 2026-12-05, re-confirmed).
  - B-04 won't fix (user, 2026-12-04).
  - B-02 known issue, later version, not scheduled (user, 2026-12-05).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **Uncommitted touched files:** B-22 + B-23 code — `src/shared/constants.js`, `src/shared/rules.js`, `src/background/service-worker.js`, `src/content/content.js`, `tests/unit/rules.test.js`, `tests/unit/service-worker.test.js`; docs `TODO.md`, `CHANGELOG.md`, `docs/architecture.md`, `AGENTS.md`, this file. User's own: `.gitignore`, `docs/bugs_macos/` (screenshot, `rules_limit.md`).
- **Verified (2026-12-07):** automated (VM) — 276 tests, lint 0 errors, `format:check` clean; the B-19 regression test fails on the pre-fix `service-worker.js` (2 calls in flight) and passes on `2b87320`. Manual (user) — Safari 26: rules apply, badge 79 on `adblock.turtlecute.org`; Edge re-check after B-19 passed. Not yet: v0.5.2 popup checks on Safari, block page / remote lists on Safari, Chrome / Firefox on macOS.
- **Failed / not possible here:** `npm run build:all` in the VM (`dist/` cannot be deleted → webpack `clean` EPERM; build to `/tmp` with `--output-path` instead); several builds in one VM call can exceed 180 s — one or two targets per call; the VM shell has no CA bundle (HTTPS fetches run in the cloud container); `gh` has no access to the repo (public GitHub API via WebFetch); `easylist.to` unreachable (lists from `raw.githubusercontent.com`); `@eyeo/abp2dnr` needs a native build (pure-JS `createConverter`, AD-11). Manual Edge result was low (28 vs 79) only because another blocker (uBlock) was installed — `README.md` *Clean testing*.
- **macOS sessions:** commands are **zsh**, not `cmd.exe` (AGENTS.md §1); repo `/Users/macbook_air/__PROJECTS/proj_vi_safety/vi-safety-extension`. Safari: Settings → Developer → *Add Temporary Extension…* → `dist/safari`; after a rebuild press *Reload*. `xcrun safari-web-extension-converter` warns about `type` / `open_in_tab` (ignored by Safari, harmless — the worker bundle has no `import` / `export`).
- **Exact next edit or command:** user on the Mac: `npm run build:safari` → Safari *Reload* → B-22 checks in `TODO.md` v0.4.1; then B-20.
