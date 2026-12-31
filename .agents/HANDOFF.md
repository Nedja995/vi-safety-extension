# Session Handoff — Vi-Safety Extension

> Every line is true right now. **Overwrite, never append.** Maximum **100 lines**; overflow → `docs/archive/handoff/` (`AGENTS.md` §4).
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`); never copy their text here. Source of truth: the repository on disk.

---

## 1. Active Pointer

- **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2). **Branch:** `main`.
- **Last release:** `v0.5.2` (2026-12-08). v0.5.3 committed 2026-12-31 (`abe96ae`, `6b2d99c`), not released — `[DECISION]` in `docs/QA/TODO.md` → *Publishing*.
- **Version:** `package.json` `0.5.2` is the single source (AD-01).
- **Open bugs:** B-02, B-25 (`docs/QA/TODO.md` → Open Bugs Register).
- **Current focus:** docs restructure of 2026-12-31 (§5) — waiting for the user's review and commit; then the next milestone (§3).

---

## 2. Last Measured Verification Baseline (2026-12-31, Node 22, VM)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 12 suites, **332 passed**, no `test.failing` left |
| Coverage | `npm run test:coverage` | threshold met: 99.48 % lines, 98.01 % branches, 100 % functions (`src/shared/` only, AD-07) |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| Format | `npm run format:check` | clean |
| Build | `npm run build:all` | VM: all 4 targets to `/tmp`; `web-ext lint` (2026-12-17): 0 errors, 1 known AD-11 warning. Windows build not recorded |
| Browser tests | `npm run test:e2e` | 13 passed (Linux and GitHub Actions *Browser Tests* #2); Windows run not recorded |
| Browser checks | `docs/QA/CHECKS.md` **Auto** checks (Claude, cloud) | Chrome 159, Edge 159, Firefox 162 passed except QA-B10 (B-25); Safari not tested |

---

## 3. Next Queue (execute in order)

1. **Now:** user reviews and commits the docs restructure (§5). Then on Windows: `npm run test:e2e:install`, `npm run test:e2e` → 13 passed (`docs/QA/TODO.md` → *QA — Browser Tests*).
2. **Next milestone — pick one:** B-25 fix (`src/blockpage/blockpage.js`, check QA-B10) · store-description fix (`docs/QA/TODO.md` → *Publishing*) · an unscheduled item (*Ideas*, v0.5.4, v0.5.5).
3. **Publishing (not scheduled):** v0.5.3 release `[DECISION]`, store description and AMO reviewer notes before the first submission.

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** licence of `lists.json` and Tempest's reply — `docs/QA/TODO.md` v0.6.0 (not blocking).
- **Open decisions:** free / paid tiers (v0.6.0, tentative); lists outgrowing `storage.sync` (v0.5.5) — both in `docs/QA/TODO.md`.
- **Known gaps** (never "verify" these): the Status lines of AD-04, AD-05, AD-10, AD-12, AD-14.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it; the repo is public, the token is only in the local `.git/config` (user, 2026-12-05, re-confirmed).
  - B-04 won't fix (user, 2026-12-04).
  - B-02 known issue, later version, not scheduled (user, 2026-12-05).
  - The content overlay keeps **Allow This Site** although the block page dropped it (user, 2026-12-31; AD-05 Status).
  - `.agents/skills/qa-capture/` holds only empty files — leave it for now (user, 2026-12-31).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **Docs restructure (user 2026-12-31), uncommitted:** ADRs trimmed to Decision / Rules / Status / Refs, full old text in `docs/archive/architecture/AD-xx.md`; QA rules → `.agents/skills/qa/SKILL.md`, check list → `docs/QA/CHECKS.md` (`docs/QA/SKILL.md` removed); environment notes → `.agents/skills/session-env/SKILL.md`; `AGENTS.md` deduplicated, pitfalls numbered P-01 … P-09, archive rules in §4; `CHANGELOG.md` milestones v0.1 – v0.4 → `docs/archive/changelog/`; snapshots of the old `AGENTS.md` and handoff in `docs/archive/agents/`, `docs/archive/handoff/`.
- **Exact next edit or command:** user — `git diff --stat`, review, then commit and push.
