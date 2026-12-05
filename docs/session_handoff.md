# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.2.4` (2026-12-05, `CHANGELOG.md` [0.2.4]; close-out docs uncommitted)
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f` · v0.2.4 `a62e4b4`, `687babc`
- **Active milestone:** `TODO.md` → `v0.3.1 — Block Warning Overlay & Dynamic Rule Sync`
- **Current focus:** v0.3.1 — B-05, B-08 fixed, decisions recorded (AD-05, new AD-10); all uncommitted. Next: MV3 user-list rule set.
- **Version numbers:** docs use `0.2.x`; `package.json`, manifests and `EXTENSION_VERSION` still say `1.0.0` (`TODO.md` v0.4.3).

---

## 2. Last Measured Verification Baseline (2026-12-05, Node 22)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 4 suites, **57 passed**, no `test.failing` left |
| Coverage | `npm run test:coverage` | threshold met: 97.6 % lines, 92.6 % branches, 100 % functions |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| Build | `npm run build:all` | all 4 targets build (Windows, user 2026-12-05) |

---

## 3. Next Queue (execute in order)

1. **v0.3.1 remaining items** in `TODO.md` order: MV3 user-list rule set → block page (AD-10) → warning setting → B-09 (AD-05).

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** nothing.
- **Open decisions (not scheduled before v0.5.0):** rule-list protection — `TODO.md` v0.5.0 `[DECISION]`.
- **Known gaps** (documented or intended, not implemented — never "verify" these): AD-04, AD-05 Status lines; `TODO.md` v0.3.1, v0.4.3, *Later — Large Lists & Device Sync*.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it until the repo is made public (user, 2026-12-05; `TODO.md` v0.4.3).
  - B-04 won't fix (user, 2026-12-04).
  - B-02 known issue, later version, not scheduled (user, 2026-12-05).
  - B-12 Firefox block page kept for v0.4.1 (user, 2026-12-05).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **Uncommitted touched files:** `src/background/service-worker.js`, `src/background/background.firefox.js`, `src/shared/constants.js`, `tests/unit/service-worker.test.js`, `tests/unit/background.firefox.test.js`, `AGENTS.md`, `TODO.md`, `CHANGELOG.md`, `docs/architecture.md`, `docs/session_handoff.md`
- **Verified / failed so far:** B-05, B-08 confirmed by `test.failing`, then fixed; `npm test` 57 passed, lint 0 errors (VM); `npm run build:all`, B-08 Chrome/Edge check and B-14 Edge re-test **passed** (user, Windows)
- **Exact next edit or command:** MV3 user-list rule set (`TODO.md` v0.3.1)
