# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.4.3` (2026-12-05, `CHANGELOG.md` [0.4.3], with [0.4.2]); last commit `c0b871a`
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f` · v0.2.4 `a62e4b4`, `687babc`, `1f3a261` · v0.3.1 `1f3a261`, `10e304f`, `8eff1fa`, `0db126f`, `f245aa5`, `0515ed7` · v0.3.2 `f7a6fca`, `06ba4d8`, `9ff2940` · v0.4.1 (in progress) / v0.4.2 `bb1106a`, `bb6a6d9`, `f7aea9a`, `975c9ab`, `2279a8f`, `ca646f2` · v0.4.3 `6ca379b`, `83fb409`, `74bd889`, `2f45b85`, `b468a7a`, `c0b871a`
- **Active milestone:** `TODO.md` → `v0.5.1` Remote Rule Updates & Rule-List Protection (user 2026-12-05). `v0.4.1` parked: only Safari left, waits for the user's Mac; v0.4.2 and v0.4.3 released 2026-12-05.
- **Current focus:** v0.5.1 — first the `[DECISION]` on rule-list protection (`TODO.md` v0.5.1). Firefox parity done and verified by the user (DNR, page counter + badge, block page both modes, element hiding); no open bugs except B-02.
- **Version numbers:** `package.json` `0.4.3` (= last release) is the single source, injected into every built manifest (AD-01).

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

1. **v0.5.1 `[DECISION]` rule-list protection** (`TODO.md` v0.5.1) — read AD-04, AD-05, AD-06, AD-11, AD-13 first; give options + trade-offs + recommendation, then wait. The decision shapes the remaining v0.5.1 items: signed remote rule updates as data, category lists, no browsing data leaving the device (new ADR for endpoint + payload).
2. **v0.4.1 Safari (when the user's Mac is ready):** `npm ci`, `npm run build:safari`, Xcode conversion, checks in `TODO.md` v0.4.1. v0.5.2 / v0.5.3 not scheduled.

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** the v0.5.1 `[DECISION]` (after the options are presented); Mac for Safari (v0.4.1).
- **Open decisions (not scheduled before v0.5.x):** rule-list protection — `TODO.md` v0.5.1 `[DECISION]`; lists outgrowing `storage.sync` — `TODO.md` v0.5.3 `[DECISION]`.
- **Known gaps** (documented or intended, not implemented — never "verify" these): AD-04, AD-05 Status lines; `TODO.md` v0.3.1, v0.4.3, v0.5.3 *Large Lists & Device Sync*.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it; the repo is public, the token is only in the local `.git/config` (user, 2026-12-05, re-confirmed).
  - B-04 won't fix (user, 2026-12-04).
  - B-02 known issue, later version, not scheduled (user, 2026-12-05).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **Uncommitted touched files (release 0.4.2 + 0.4.3):** `package.json`, `package-lock.json` (`version` `0.4.1` → `0.4.3`), `CHANGELOG.md` ([0.4.2], [0.4.3] release entries), `TODO.md` (v0.4.2, v0.4.3 sections removed; v0.5.0 marked In Progress), `docs/session_handoff.md`. Commit: `git add -A && git commit -m "release 0.4.2 + 0.4.3: CHANGELOG entries, version 0.4.3, TODO cleaned, handoff next queue" -m "<trailer>" && git push`.
- **Verified (2026-12-05, v0.4.3, last code change `2f45b85`):** `npm test` 8 suites / 191 passed; `npm run lint` 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`); webpack build of all 4 targets to `/tmp` (AD-13 permission sets, author / homepage / gecko id); `web-ext lint` (Firefox) 0 errors, 1 warning `COINMINER_USAGE_DETECTED` (known false positive, AD-11); Chrome build after the bump → manifest `version` `0.4.3`. User (Windows, Chrome + Firefox): Babel 8 build and tests, popup footer version, new gecko id `vi-safety@vitec`, Options page toggles / lists, popup page count, blocking, block page — all passed.
- **Failed / not possible here:** `npm run build:all` in the VM (`dist/` cannot be deleted → webpack `clean` EPERM; build to `/tmp` with `--output-path` instead; user builds on Windows); several builds in one VM call can exceed the 180 s limit — one or two targets per call; a transient `globby` resolve error in one edge build (passed on retry); Firefox / Safari checks are manual (user); `gh` has no access to the repo (read the public GitHub API with WebFetch instead); `easylist.to` unreachable (lists come from `raw.githubusercontent.com`); `@eyeo/abp2dnr` needs a native build (pure-JS `createConverter` used, AD-11).
- **Exact next edit or command:** user — commit the release (command above). Next session: read AGENTS.md, this file, then `TODO.md` v0.5.1 and the ADRs in §3 item 1; present the rule-list protection options (`[DECISION]`) and wait — no code before the decision. Safari (v0.4.1) when the Mac is ready: `npm ci`, then `npm run build:safari`, then `xcrun safari-web-extension-converter dist/safari` (choose the bundle ID; replace the `README.md` placeholder `com.yourorg.vi-safety`), then the checks in `TODO.md` v0.4.1.
