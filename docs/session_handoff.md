# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.3.2` (2026-12-05, `CHANGELOG.md` [0.3.2]; close-out docs uncommitted)
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f` · v0.2.4 `a62e4b4`, `687babc`, `1f3a261` · v0.3.1 `1f3a261`, `10e304f`, `8eff1fa`, `0db126f`, `f245aa5`, `0515ed7` · v0.3.2 `f7a6fca`, `06ba4d8`, `9ff2940`
- **Active milestone:** `TODO.md` → `v0.4.1 — Firefox MV2 & Safari MV3 Target Parity`
- **Current focus:** v0.3.2 closed, v0.3.0 milestone complete; v0.4.1 not started.
- **Version numbers:** docs use `0.3.x`; `package.json`, manifests and `EXTENSION_VERSION` still say `1.0.0` (`TODO.md` v0.4.3).

---

## 2. Last Measured Verification Baseline (2026-12-05, Node 22)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 7 suites, **138 passed**, no `test.failing` left |
| Coverage | `npm run test:coverage` | threshold met: 98.8 % lines, 93.8 % branches, 100 % functions |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| Build | `npm run build:all` | all 4 targets build (Windows, user 2026-12-05) |

---

## 3. Next Queue (execute in order)

1. **v0.4.1 B-12:** Firefox block page instead of cancelling the request — reuse `src/blockpage/` (AD-10); `test.failing` first.
2. **v0.4.1 Firefox ad / tracker rules:** verify Firefox `declarativeNetRequest` support in MV2, else apply the lists via `webRequest` (AD-11).
3. **v0.4.1 Firefox element hiding:** `tabs.insertCSS` with `cssOrigin: 'user'` (AD-12).
4. **v0.4.1 Safari:** API checks (badge, `getMatchedRules`, `regexSubstitution`) and Xcode conversion — needs a Mac (user).

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** commit of the v0.3.2 close-out.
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

- **Uncommitted touched files:** `scripts/build.js`, `.vscode/tasks.json`, `README.md`, `CHANGELOG.md`, `docs/architecture.md`, `docs/session_handoff.md` (rule-file build check, filter-list tasks, README); last commit `f99e0dc`.
- **Verified:** build check — missing `cosmetic.json` stops the build with the `rules:update` hint, all files present → webpack runs; `tasks.json` parses; lint 0 errors. Earlier: `npm test` 138 passed, coverage threshold met; headless Chrome and user manual checks — `CHANGELOG.md` [0.3.2] / [0.3.1] → Verification.
- **Failed / not possible here:** `npm run build:all` in the VM (cannot delete `dist/` → webpack `clean` EPERM; user builds on Windows); `easylist.to` unreachable from VM and cloud workspace (lists fetched from `raw.githubusercontent.com`); `@eyeo/abp2dnr` needs a native C++ build (pure-JS `createConverter` used instead, AD-11); `@eyeo/webext-ad-filtering-solution` devDependency installed by the user, not by Claude.
- **Exact next edit or command:** v0.4.1 B-12 — add `test.failing('B-12: a blocklisted main_frame is redirected to the block page', …)` to `tests/unit/background.firefox.test.js` (capture the `webRequest.onBeforeRequest` listener; expect `{ redirectUrl: <blockpage URL>#<original URL> }` instead of `{ cancel: true }`), then run `npm test`.
