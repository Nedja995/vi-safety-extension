# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.3.2` (2026-12-05, `CHANGELOG.md` [0.3.2]); last commit `83fb409` (v0.4.3 `data_collection_permissions`, pushed)
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f` · v0.2.4 `a62e4b4`, `687babc`, `1f3a261` · v0.3.1 `1f3a261`, `10e304f`, `8eff1fa`, `0db126f`, `f245aa5`, `0515ed7` · v0.3.2 `f7a6fca`, `06ba4d8`, `9ff2940` · v0.4.1 / v0.4.2 (in progress) `bb1106a`, `bb6a6d9`, `f7aea9a`, `975c9ab`, `2279a8f`, `ca646f2`
- **Active milestone:** `TODO.md` → `v0.4.1` (only Safari left — user's Mac, 2026-12-06) · `v0.4.2` done (CI verified, not yet moved to a release entry) · `v0.4.3` next
- **Current focus:** v0.4.3 Release Metadata, easiest items first (2026-12-05); v0.4.1 Safari waits for the user's Mac (2026-12-06). Firefox parity done and verified by the user (DNR, page counter + badge, block page both modes, element hiding); no open bugs except B-02.
- **Version numbers:** `package.json` `0.4.1` is the single source, injected into every built manifest (AD-01).

---

## 2. Last Measured Verification Baseline (2026-12-05, Node 22)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 8 suites, **191 passed**, no `test.failing` left |
| Coverage | `npm run test:coverage` | threshold met: 98.96 % lines, 95.71 % branches, 100 % functions |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| Build | `npm run build:all` | all 4 targets build (Windows, user 2026-12-05); CI green — GitHub Actions run 47545060863 (7 / 7 jobs) |

---

## 3. Next Queue (execute in order)

1. **v0.4.3 placeholders, `vi_block_count`, `options.js` `innerHTML`** — done, uncommitted; user: manual checks (`TODO.md` v0.4.3), then commit. Remaining v0.4.3: permissions ADR, coinminer warning, `public/` `[DECISION]`.
2. **v0.4.1 Safari (2026-12-06, user's Mac):** confirm the API research in `TODO.md` v0.4.1 (initiator-domain and `responseHeaders` rule risks, manifest `key` placeholder), Xcode conversion.

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** Mac for Safari (2026-12-06).
- **Open decisions (not scheduled before v0.5.x):** rule-list protection — `TODO.md` v0.5.1 `[DECISION]`; lists outgrowing `storage.sync` — `TODO.md` v0.5.3 `[DECISION]`.
- **Known gaps** (documented or intended, not implemented — never "verify" these): AD-04, AD-05 Status lines; `TODO.md` v0.3.1, v0.4.3, v0.5.3 *Large Lists & Device Sync*.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it; the repo is public, the token is only in the local `.git/config` (user, 2026-12-05, re-confirmed; `TODO.md` v0.4.3).
  - B-04 won't fix (user, 2026-12-04).
  - B-02 known issue, later version, not scheduled (user, 2026-12-05).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **Uncommitted touched files:** `src/manifest/manifest.{chrome,edge,firefox,safari}.json`, `src/shared/constants.js`, `src/background/service-worker.js`, `src/background/background.firefox.js`, `src/popup/popup.js`, `src/options/options.js`, `docs/architecture.md`, `TODO.md`, `CHANGELOG.md`, `docs/session_handoff.md`. Verified 2026-12-05: `npm test` 8 suites / 191 passed; lint 0 errors, 2 warnings; all 4 targets build to `/tmp` (author / homepage / gecko id checked); `web-ext lint` 0 errors, 1 warning (`COINMINER_USAGE_DETECTED`).
- **Verified (2026-12-05, v0.4.3 single version source, `6ca379b`):** `npm test` 8 suites / 191 passed; lint 0 errors, 2 warnings; all 4 targets build with `version` `0.4.1`; user: Windows build and tests OK after Babel 8, popup footer `v0.4.1`; `web-ext lint` 0 errors, 3 warnings at that commit.
- **Verified (2026-12-05):** `npm test` 191 passed, coverage threshold met; `npm run lint` 0 errors, 2 warnings; webpack builds of `firefox` / `chrome` to `/tmp`; `web-ext lint` on the Firefox build 0 errors (2 warnings: `options.js` `innerHTML`, `easyprivacy.json` coinminer — `TODO.md` v0.4.3); `npm run rules:update` in the VM (13,130 rules, 2 redirect files). User on Firefox 161 + Chrome: B-12, B-15, B-16, B-17, page counter (78 vs. 79), badge, AD-12. GitHub Actions run 47545060863: 7 / 7 green.
- **Failed / not possible here:** `npm run build:all` in the VM (`dist/` cannot be deleted → webpack `clean` EPERM; build to `/tmp` with `--output-path` instead; user builds on Windows); installing Firefox in the cloud workspace was refused by a permission check — Firefox checks are manual (user); `gh` has no access to the repo (read the public GitHub API with WebFetch instead); `easylist.to` unreachable (lists come from `raw.githubusercontent.com`); `@eyeo/abp2dnr` needs a native build (pure-JS `createConverter` used, AD-11).
- **Exact next edit or command:** user — `npm run fx:run` (new gecko id loads; Options page: 5 category toggles save, lists render / remove; popup page count), then commit; next: permissions ADR (`TODO.md` v0.4.3). 2026-12-06 on the Mac: `npm ci`, then `npm run build:safari`, then `xcrun safari-web-extension-converter dist/safari` (choose the bundle ID), and confirm the Safari research in `TODO.md` v0.4.1.
