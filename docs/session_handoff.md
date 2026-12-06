# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.5.1` (2026-12-06, `CHANGELOG.md` [0.5.1]); last commit `194b29f`
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f` · v0.2.4 `a62e4b4`, `687babc`, `1f3a261` · v0.3.1 `1f3a261`, `10e304f`, `8eff1fa`, `0db126f`, `f245aa5`, `0515ed7` · v0.3.2 `f7a6fca`, `06ba4d8`, `9ff2940` · v0.4.1 (in progress) / v0.4.2 `bb1106a`, `bb6a6d9`, `f7aea9a`, `975c9ab`, `2279a8f`, `ca646f2` · v0.4.3 `6ca379b`, `83fb409`, `74bd889`, `2f45b85`, `b468a7a`, `c0b871a`, `8282a6a` · v0.5.1 `75ebb91`, `2c333c1`, `aabc96c`, `cdcd8f0`, `6c4dd54`, `3456b06`, `194b29f`
- **Active milestone:** `TODO.md` → `v0.5.2` Popup Redesign: Per-Site Protection Toggle (user design 2026-12-06). `v0.4.1` parked: only Safari left (user's Mac, today); v0.5.1 released 2026-12-06.
- **Current focus:** v0.5.2 popup redesign — checks 1–6 passed on Chrome, Edge, Firefox (user 2026-12-06); only Safari open (check 7, with v0.4.1 on the user's Mac). Open bugs: B-02.
- **Version numbers:** `package.json` `0.5.1` (= last release) is the single source, injected into every built manifest (AD-01).

---

## 2. Last Measured Verification Baseline (2026-12-06, Node 22)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 9 suites, **275 passed**, no `test.failing` left (coverage 98.89 % lines) |
| Coverage | `npm run test:coverage` | threshold met: 98.88 % lines, 97.56 % branches, 100 % functions |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) — now also `tests/` |
| Format | `npm run format:check` | clean (2026-12-06, after `npm run format` on 17 files) — CI gate since `6c4dd54` |
| Build | `npm run build:all` | VM: webpack build of all 4 targets to `/tmp` (2026-12-06); `web-ext lint` 0 errors. User Windows build pending |
| End-to-end | headless Chrome 158 (VM) | AD-14 flow against the live list — AD-14 Status |

---

## 3. Next Queue (execute in order)

1. **Safari (v0.4.1 + v0.5.2 check 7), user's Mac:** Safari 26 → Settings → Advanced → *Show features for web developers* → Developer → *Add Temporary Extension…* → `dist/safari` (no Xcode, no paid account needed for testing); older Safari: converter + Xcode *Sign to Run Locally*. Then close v0.5.2 (release `0.5.2`). Then v0.5.3 (remove the user blocklist — plan first).
2. **v0.4.1 Safari (user's Mac, today):** `npm ci`, `npm run build:safari`, Xcode conversion, checks in `TODO.md` v0.4.1 + the v0.5.1 manual checklist (`CHANGELOG.md` [0.5.1] Verification). v0.5.4 / v0.5.5 not scheduled.

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** commits (v0.5.1 release, v0.5.2 popup); manual popup checks; Mac for Safari (v0.4.1). Licence of `lists.json` and Tempest's reply: `TODO.md` v0.6.0 (not blocking).
- **Open decisions (not scheduled before v0.5.x):** free / paid tiers — `TODO.md` v0.6.0 `[DECISION]` (tentative); lists outgrowing `storage.sync` — `TODO.md` v0.5.3 `[DECISION]`.
- **Known gaps** (documented or intended, not implemented — never "verify" these): AD-04, AD-05, AD-14 Status lines; `TODO.md` v0.3.1, v0.4.3, v0.5.3 *Large Lists & Device Sync*.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it; the repo is public, the token is only in the local `.git/config` (user, 2026-12-05, re-confirmed).
  - B-04 won't fix (user, 2026-12-04).
  - B-02 known issue, later version, not scheduled (user, 2026-12-05).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **Uncommitted touched files (2026-12-06):** (1) v0.5.1 release — `package.json`, `package-lock.json`, plus the release parts of `CHANGELOG.md` / `TODO.md` / handoff; (2) v0.5.2 — `src/popup/popup.{html,css,js}`, `src/shared/constants.js`, `src/background/{service-worker,background.firefox}.js`, `tests/unit/{service-worker,background.firefox}.test.js`, `docs/architecture.md`. Docs files hold both. Commit as one: `git add -A && git commit -m "release 0.5.1; v0.5.2: popup redesign - per-site protection toggle (PROTECT_SITE)" -m "<trailer>" && git push`. Also left: `dist/e2e-chrome.tar.gz` (delete).
- **Verified (2026-12-06, remote lists):** see §2 and AD-14 Status.
- **Failed / not possible here:** `npm run build:all` in the VM (`dist/` cannot be deleted → webpack `clean` EPERM; build to `/tmp` with `--output-path` instead; user builds on Windows); several builds in one VM call can exceed the 180 s limit — one or two targets per call; a transient `globby` resolve error in one edge build (passed on retry); Firefox / Safari checks are manual (user); `gh` has no access to the repo (read the public GitHub API with WebFetch instead); `easylist.to` unreachable (lists come from `raw.githubusercontent.com`); `@eyeo/abp2dnr` needs a native build (pure-JS `createConverter` used, AD-11).
- **Exact next edit or command:** user — commit (command above), `npm run build:all`, reload the extension, popup checks 1–6 (`TODO.md` v0.5.2 *Verify*); then the Mac: `npm ci`, `npm run build:safari`, `xcrun safari-web-extension-converter dist/safari` (choose the bundle ID; replace the `README.md` placeholder `com.yourorg.vi-safety`), checks in `TODO.md` v0.4.1 + v0.5.2 check 7.
