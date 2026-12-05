# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.3.2` (2026-12-05, `CHANGELOG.md` [0.3.2]); last commit `bb1106a`
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f` · v0.2.4 `a62e4b4`, `687babc`, `1f3a261` · v0.3.1 `1f3a261`, `10e304f`, `8eff1fa`, `0db126f`, `f245aa5`, `0515ed7` · v0.3.2 `f7a6fca`, `06ba4d8`, `9ff2940` · v0.4.1 (in progress) `bb1106a`
- **Active milestone:** `TODO.md` → `v0.4.1 — Firefox MV2 & Safari MV3 Target Parity`
- **Current focus:** v0.4.1 — Firefox DNR, page counter and badge verified (Firefox 161, Chrome); B-12, B-15, B-16 closed; B-17 fixed (option A), Firefox re-check pending.
- **Version numbers:** docs use `0.3.x`; `package.json`, manifests and `EXTENSION_VERSION` still say `1.0.0` (`TODO.md` v0.4.3).

---

## 2. Last Measured Verification Baseline (2026-12-05, Node 22)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 9 suites, **186 passed**, no `test.failing` left |
| Coverage | `npm run test:coverage` | threshold met: 98.94 % lines, 95.45 % branches, 100 % functions |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| Build | `npm run build:all` | all 4 targets build (Windows, user 2026-12-05) |

---

## 3. Next Queue (execute in order)

1. **v0.4.1 B-17:** Firefox re-check (user), then close.
2. **v0.4.1 Firefox element hiding:** `tabs.insertCSS` with `cssOrigin: 'user'` (AD-12).
3. **v0.4.1 Safari:** API checks (badge, `getMatchedRules`, `regexSubstitution`) and Xcode conversion — needs a Mac (user).

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** B-17 re-check on Firefox (no `data:` warnings on `about:debugging`); commit + push of B-17.
- **Open decisions (not scheduled before v0.5.0):** rule-list protection — `TODO.md` v0.5.0 `[DECISION]`.
- **Known gaps** (documented or intended, not implemented — never "verify" these): AD-04, AD-05 Status lines; `TODO.md` v0.3.1, v0.4.3, *Later — Large Lists & Device Sync*.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it until the repo is made public (user, 2026-12-05; `TODO.md` v0.4.3).
  - B-04 won't fix (user, 2026-12-04).
  - B-02 known issue, later version, not scheduled (user, 2026-12-05).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **Uncommitted touched files:** B-17 — `scripts/build-rules.js`, `src/rules/easylist.json`, `src/rules/easyprivacy.json`, `src/rules/redirect/` (new), `src/manifest/manifest.{chrome,edge,firefox,safari}.json`, `tests/unit/build-rules.test.js`, `AGENTS.md`, `TODO.md`, `CHANGELOG.md`, `docs/architecture.md`, this file.
- **Verified:** `npm test` 186 passed; coverage threshold met; `npm run lint` 0 errors, 2 warnings (unchanged); `npm run rules:update` in the VM (13,130 rules, 2 redirect files); webpack `firefox` / `chrome` to `/tmp` include `rules/redirect/`; `web-ext lint` Firefox build 0 errors.
- **Failed / not possible here:** `npm run build:all` in the VM (cannot delete `dist/` → webpack `clean` EPERM; user builds on Windows); `easylist.to` unreachable from VM and cloud workspace (lists fetched from `raw.githubusercontent.com`); `@eyeo/abp2dnr` needs a native C++ build (pure-JS `createConverter` used instead, AD-11); `@eyeo/webext-ad-filtering-solution` devDependency installed by the user, not by Claude.
- **Exact next edit or command:** user: `npm run build:all`, reload on `about:debugging` → no warnings; then close B-17 (row → `CHANGELOG.md` Closed Bugs Register).
