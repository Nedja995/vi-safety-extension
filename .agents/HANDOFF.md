# Session Handoff — Vi-Safety Extension

> Every line is true right now. **Overwrite, never append.** Maximum **100 lines**; overflow → `docs/archive/handoff/` (`AGENTS.md` §4).
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`); never copy their text here. Source of truth: the repository on disk.

---

## 1. Active Pointer

- **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2). **Branch:** `main`.
- **Last release:** `v0.5.2` (2026-12-08). v0.5.3 committed 2026-12-31 (`abe96ae`, `6b2d99c`), not released — `[DECISION]` in `docs/QA/TODO.md` → *Publishing*.
- **Version:** `package.json` `0.5.2` is the single source (AD-01).
- **Open bugs:** B-02, B-30 – B-33, B-35, **B-36** (Firefox, security) — `docs/QA/TODO.md`. B-25 fixed 2026-12-31 (second fix, `9ecec3d`).
- **Current focus:** next version *Small Fixes* — (`docs/QA/TODO.md`); steps 1 and 3 committed (`c2433b0`), step 2 (B-34) done, not committed; the check by hand of step 1 is open.

---

## 2. Last Measured Verification Baseline (2026-12-31, Node 22, VM)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 12 suites, **350 passed**, no `test.failing` left (cloud container) |
| Coverage | `npm run test:coverage` | threshold met: 99.51 % lines, 98.08 % branches, 100 % functions (`src/shared/` only, AD-07) |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| Format | `npm run format:check` | clean |
| Build | `npm run build:all` | all 4 targets built (cloud container, inside `npm run verify`, exit 0); `web-ext lint` (2026-12-17): 0 errors, 1 known AD-11 warning. Windows build of all targets not recorded |
| Browser tests | `npm run test:e2e` | **17 passed** (cloud container, Chromium 161 headless shell, B-34 fix). Windows (user, 2026-12-31 20:42, `c2433b0`, before B-34): passed |
| Browser checks | `docs/QA/CHECKS.md` **Auto** checks (Claude, cloud) | Chrome 159, Edge 159, Firefox 162 passed; QA-B10 now **Local**; Safari not tested |

---

## 3. Next Queue (execute in order)

1. **Small Fixes** (`docs/QA/TODO.md`), one commit per step: step 1 (user: check by hand) → step 4 B-36 `[DECISION]`.
2. **Browser checks** listed there, then *Publishing* (v0.5.3 release `[DECISION]`, store description, AMO reviewer notes).
3. **Then:** B-35, `qa-capture` `[DECISION]`.

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** licence of `lists.json` and Tempest's reply — `docs/QA/TODO.md` v0.6.0 (not blocking).
- **Open decisions:** **B-36 fix, option A or B**; `qa-capture` scope; B-32 / B-33 expected behaviour; free / paid tiers (v0.6.0, tentative); lists outgrowing `storage.sync` (v0.5.5) — all in `docs/QA/TODO.md`.
- **Known gaps** (never "verify" these): the Status lines of AD-04, AD-05, AD-12, AD-14.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it; the repo is public, the token is only in the local `.git/config` (user, 2026-12-05, re-confirmed).
  - The overlay keeps **Allow This Site** (user, 2026-12-31) — never remove it.
  - B-04 won't fix (user, 2026-12-04).
  - B-02 known issue, later version, not scheduled (user, 2026-12-05).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **e2e fixture note:** `cleanState` (`tests/e2e/extension-fixture.js`) waits for rule **ids** only, so right after QA-B9 the old *warnings-OFF* rule content can still be active for a moment; QA-B10 retries its first load like QA-B7 does. Not a bug in the extension.
- **Exact next edit or command:** after the B-36 decision: `B-36: …` `test.failing` in `tests/unit/dynamic-rules.test.js`, then `buildUserRules` / `buildBlockRules` in `src/shared/dynamic-rules.js`.
