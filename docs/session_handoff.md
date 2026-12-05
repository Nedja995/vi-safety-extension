# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.2.3` (2026-12-05, `CHANGELOG.md` [0.2.3])
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f`
- **Active milestone:** `TODO.md` → `v0.2.4 — Automated Jest Unit Tests`
- **Current focus:** v0.2.4 test items done (`rules.test.js` AD-09 gaps, `storage.test.js`; uncommitted). B-14 committed (`a62e4b4`), Edge re-test pending before closing v0.2.4.
- **Version numbers:** docs use `0.2.x`; `package.json`, manifests and `EXTENSION_VERSION` still say `1.0.0` (`TODO.md` v0.4.3).

---

## 2. Last Measured Verification Baseline (2026-12-05, Node 22)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 2 suites, **50 passed**, no `test.failing` left |
| Coverage | `npm run test:coverage` | threshold met: 97.5 % lines, 85 % branches, 100 % functions |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| Build | `npm run build:all` | all 4 targets build; each `dist/<target>/` has `_locales/`, `rules/`, `assets/icons/` |

---

## 3. Next Queue (execute in order)

1. **Close v0.2.4:** `CHANGELOG.md` `[Unreleased]` → `[0.2.4] - <date>`, move v0.2.4 out of `TODO.md` (B-14 row → Closed Bugs Register after the Edge re-test), overwrite this file; user commits.

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** Edge re-test of B-14 (popup keeps its size after Allow / Block / toggle).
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

- **Uncommitted touched files:** `tests/unit/rules.test.js`, `tests/unit/storage.test.js`, `TODO.md`, `CHANGELOG.md`, `docs/session_handoff.md`
- **Verified / failed so far:** `npm test` 50 passed, `npm run test:coverage` threshold met, `npm run lint` 0 errors (Linux VM, Node 22); `npm run build:all` not verified — the VM cannot delete files, so webpack `clean` fails with EPERM on `dist/chrome/_metadata` (sandbox, not code)
- **Exact next edit or command:** user runs `npm run build:all` on Windows and the Edge re-test of B-14, then queue item 1
