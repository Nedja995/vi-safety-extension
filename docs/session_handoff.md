# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.3.1` (2026-12-05, `CHANGELOG.md` [0.3.1]; close-out docs uncommitted)
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f` · v0.2.4 `a62e4b4`, `687babc`, `1f3a261` · v0.3.1 `1f3a261`, `10e304f`, `8eff1fa`, `0db126f`, `f245aa5`
- **Active milestone:** `TODO.md` → `v0.3.2 — Cosmetic Hiding & Adblock Benchmark Tuning`
- **Current focus:** v0.3.1 closed; v0.3.2 not started — first item needs a `[DECISION]` (ad / tracker list source).
- **Version numbers:** docs use `0.2.x`; `package.json`, manifests and `EXTENSION_VERSION` still say `1.0.0` (`TODO.md` v0.4.3).

---

## 2. Last Measured Verification Baseline (2026-12-05, Node 22)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 5 suites, **95 passed**, no `test.failing` left |
| Coverage | `npm run test:coverage` | threshold met: 98.4 % lines, 93.5 % branches, 100 % functions |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| Build | `npm run build:all` | all 4 targets build (Windows, user 2026-12-05) |

---

## 3. Next Queue (execute in order)

1. **v0.3.2 ad / tracker list** `[DECISION]`: which license-compatible list(s), how converted to a DNR static ruleset (build script vs. committed JSON), size vs. the static-rule limits — `src/rules/`, `scripts/`, AD-05.
2. **v0.3.2 cosmetic hiding:** `src/utils/dom-utils.js` with tests (AD-02).
3. **v0.3.2 benchmarks:** *AdBlock Tester*, *Can You Block It*; `content.js` without `innerHTML`.

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** commit of the v0.3.1 close-out; optional re-check of the warning setting (`CHANGELOG.md` [0.3.1] → Verification).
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

- **Uncommitted touched files:** `TODO.md`, `CHANGELOG.md`, `docs/session_handoff.md`
- **Verified / failed so far:** none (doc-only close-out)
- **Exact next edit or command:** v0.3.2 queue item 1 — present the `[DECISION]`
