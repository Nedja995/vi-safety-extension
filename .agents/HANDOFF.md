# Session Handoff — Vi-Safety Extension

> Every line is true right now. **Overwrite, never append.** Maximum **100 lines**; overflow → `docs/archive/handoff/` (`AGENTS.md` §4).
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`); never copy their text here. Source of truth: the repository on disk.

---

## 1. Active Pointer

- **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2). **Branch:** `main`.
- **Last release:** `v0.5.2` (2026-12-08). v0.5.3 committed 2026-12-31 (`abe96ae`, `6b2d99c`), not released — `[DECISION]` in `docs/QA/TODO.md` → *Publishing*.
- **Version:** `package.json` `0.5.2` is the single source (AD-01).
- **Open bugs:** B-32, B-33 (both `[DECISION]`), B-39 — `docs/QA/TODO.md`.
- **Current focus:** *Small Fixes* (`docs/QA/TODO.md` → *Now*) — B-02, B-30, B-31, B-35, B-38, QA-O3, QA-R3 and the Firefox tests are done, waiting for the user's commit; then the browser checks before the release.

---

## 2. Last Measured Verification Baseline (2027-01-01, Node 22, VM)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 12 suites, **389 passed**, no `test.failing` left (cloud container) |
| Coverage | `npm run test:coverage` | threshold met: 99.57 % lines, 98.83 % branches, 100 % functions (`src/shared/` only, AD-07) |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| Format | `npm run format:check` | clean |
| Build | `npm run build:all` | all 4 targets built (cloud container, inside `npm run verify`, exit 0); `web-ext lint` (2026-12-17): 0 errors, 1 known AD-11 warning. Windows build of all targets not recorded |
| Browser tests | `npm run test:e2e` | **28 passed** (cloud container, Chromium 161 headless shell). Windows (user, 2026-12-31 20:42, `c2433b0`, before B-34, B-36 and step 5): passed |
| Browser tests, Firefox | `npm run test:e2e:firefox` | **2 passed**, four runs (2027-01-01, cloud container, headless); Windows not run |
| Browser checks | `docs/QA/CHECKS.md` **Auto** checks (Claude, cloud) | Chrome 159, Edge 159, Firefox 162 passed; B-37 with a real toolbar click passed on Firefox 162; Safari not tested |

---

## 3. Next Queue (execute in order)

1. **AI session:** the *Small Fixes* browser checks on Chrome, Edge and Firefox (`docs/QA/TODO.md` → *Now*).
2. **Publishing:** v0.5.3 release `[DECISION]`, store description, AMO reviewer notes.
3. **Then:** B-32 / B-33 `[DECISION]`, `qa-capture` `[DECISION]`.
4. **Later (user 2027-01-01):** Safari checks, B-39 (much later).

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** licence of `lists.json` and Tempest's reply — `docs/QA/TODO.md` v0.6.0 (not blocking).
- **Open decisions:** `qa-capture` scope; B-32 / B-33 expected behaviour; free / paid tiers (v0.6.0, tentative); lists outgrowing `storage.sync` (v0.5.5) — all in `docs/QA/TODO.md`.
- **Known gaps** (never "verify" these): the Status lines of AD-04, AD-05, AD-12, AD-14.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it; the repo is public, the token is only in the local `.git/config` (user, 2026-12-05, re-confirmed).
  - The overlay keeps **Allow This Site** (user, 2026-12-31) — never remove it.
  - B-04 won't fix (user, 2026-12-04).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **Exact next edit or command:** none in code; next is §3 item 1.
