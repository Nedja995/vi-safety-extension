# Session Handoff — Vi-Safety Extension

> Every line is true right now. **Overwrite, never append.** Maximum **100 lines**; overflow → `docs/archive/handoff/` (`AGENTS.md` §4).
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`); never copy their text here. Source of truth: the repository on disk.

---

## 1. Active Pointer

- **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2). **Branch:** `main`.
- **Last release:** `v0.5.2` (2026-12-08). v0.5.3 committed 2026-12-31 (`abe96ae`, `6b2d99c`), not released — `[DECISION]` in `docs/QA/TODO.md` → *Publishing*.
- **Version:** `package.json` `0.5.2` is the single source (AD-01).
- **Open bugs:** B-02. B-25 fixed 2026-12-31, not committed (`docs/QA/TODO.md` → Open Bugs Register).
- **Current focus:** next version *Small Fixes* (§3). Docs restructure of 2026-12-31 done and pushed (`415aa87`).

---

## 2. Last Measured Verification Baseline (2026-12-31, Node 22, VM)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 12 suites, **339 passed**, no `test.failing` left |
| Coverage | `npm run test:coverage` | threshold met: 99.49 % lines, 98.05 % branches, 100 % functions (`src/shared/` only, AD-07) |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| Format | `npm run format:check` | clean |
| Build | `npm run build:all` | VM: all 4 targets to `/tmp`; `web-ext lint` (2026-12-17): 0 errors, 1 known AD-11 warning. Windows build not recorded |
| Browser tests | `npm run test:e2e` | **15 passed**, twice (cloud container, Chromium 161 headless shell, 2026-12-31); Windows run not recorded |
| Browser checks | `docs/QA/CHECKS.md` **Auto** checks (Claude, cloud) | Chrome 159, Edge 159, Firefox 162 passed; QA-B10 now **Local** and passing (B-25 fix); Safari not tested |

---

## 3. Next Queue (execute in order)

1. **Now:** user reviews and commits the B-25 fix + README / VS Code / quick-start changes (§5). Then on Windows: `npm ci && npm run test:e2e:install`, `npm run test:e2e` → 15 passed.
2. **Next version — Small Fixes** (`docs/QA/TODO.md`), remaining in order: (a) overlay **Allow This Site** removed (`src/content/`); (b) `qa-capture` — local Windows dev feature, automated UI tests that read badge / popup data and save screenshots. Plan each before code (`AGENTS.md` §3).
3. **Then:** *Publishing* (v0.5.3 release `[DECISION]`, store description, AMO reviewer notes).

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** `docs/QA/quick-start.md` step 1 says `npm uninstall -D @playwright/test or … selenium-webdriver` — that would remove the AD-16 tool; user to confirm removing that line. Licence of `lists.json` and Tempest's reply — `docs/QA/TODO.md` v0.6.0 (not blocking).
- **Open decisions:** free / paid tiers (v0.6.0, tentative); lists outgrowing `storage.sync` (v0.5.5) — both in `docs/QA/TODO.md`.
- **Known gaps** (never "verify" these): the Status lines of AD-04, AD-05, AD-12, AD-14.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it; the repo is public, the token is only in the local `.git/config` (user, 2026-12-05, re-confirmed).
  - B-04 won't fix (user, 2026-12-04).
  - B-02 known issue, later version, not scheduled (user, 2026-12-05).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **Uncommitted (2026-12-31):** B-25 fix — `src/shared/serial-queue.js`, `src/shared/constants.js`, both backgrounds, `src/blockpage/blockpage.js`, tests (`tests/unit/{serial-queue,service-worker,background.firefox}.test.js`, `tests/e2e/block-page.spec.js` QA-B10); docs AD-05, AD-10 (+ history), `CHANGELOG.md` [Unreleased], `docs/QA/TODO.md`, `docs/QA/CHECKS.md`; `README.md`, `.vscode/launch.json`, `.vscode/tasks.json`, `docs/QA/quick-start.md`.
- **e2e fixture note:** `cleanState` (`tests/e2e/extension-fixture.js`) waits for rule **ids** only, so right after QA-B9 the old *warnings-OFF* rule content can still be active for a moment; QA-B10 retries its first load like QA-B7 does. Not a bug in the extension.
- **Exact next edit or command:** user — `git diff --stat`, review, commit and push; then *Small Fixes* (a).
