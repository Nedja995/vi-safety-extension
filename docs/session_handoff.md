# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.4.3` (2026-12-05, `CHANGELOG.md` [0.4.3], with [0.4.2]); last commit `e031cc3`
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f` · v0.2.4 `a62e4b4`, `687babc`, `1f3a261` · v0.3.1 `1f3a261`, `10e304f`, `8eff1fa`, `0db126f`, `f245aa5`, `0515ed7` · v0.3.2 `f7a6fca`, `06ba4d8`, `9ff2940` · v0.4.1 (in progress) / v0.4.2 `bb1106a`, `bb6a6d9`, `f7aea9a`, `975c9ab`, `2279a8f`, `ca646f2` · v0.4.3 `6ca379b`, `83fb409`, `74bd889`, `2f45b85`, `b468a7a`, `c0b871a`, `8282a6a`
- **Active milestone:** `TODO.md` → `v0.5.1` Remote Rule Updates & Rule-List Protection (user 2026-12-05). `v0.4.1` parked: only Safari left, waits for the user's Mac; v0.4.2 and v0.4.3 released 2026-12-05.
- **Current focus:** v0.5.1 — remote lists implemented in the extension (AD-14, 2026-12-06, uncommitted); `vi-safety-lists` live (Pages, signature verified). Next: user build + manual checks on Chrome and Firefox. No open bugs except B-02.
- **Version numbers:** `package.json` `0.4.3` (= last release) is the single source, injected into every built manifest (AD-01).

---

## 2. Last Measured Verification Baseline (2026-12-06, Node 22)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 9 suites, **265 passed**, no `test.failing` left |
| Coverage | `npm run test:coverage` | threshold met: 98.88 % lines, 97.56 % branches, 100 % functions |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| Build | `npm run build:all` | VM: webpack build of all 4 targets to `/tmp` (2026-12-06); `web-ext lint` 0 errors. User Windows build pending |
| End-to-end | headless Chrome 158 (VM) | AD-14 flow against the live list — AD-14 Status |

---

## 3. Next Queue (execute in order)

1. **v0.5.1 verify** (`TODO.md` v0.5.1 *Verify*): user — `npm run build:all` on Windows, manual checks on Chrome and Firefox (list arrives after install, phishing / malware page → block page with category, F5 stays, category OFF / allowlist → loads, offline start keeps the list). Firefox with ~305k `requestDomains` is unverified. Then close v0.5.1 (CHANGELOG release entry, version bump — user decides).
2. **v0.4.1 Safari (when the user's Mac is ready):** `npm ci`, `npm run build:safari`, Xcode conversion, checks in `TODO.md` v0.4.1. v0.5.2 / v0.5.3 not scheduled.

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** commit of the v0.5.1 code; Windows build + manual checks (v0.5.1); confirm the `lists.json` data licence (all rights reserved, assumption); Tempest Solutions' reply about their licence (asked by the user); Mac for Safari (v0.4.1).
- **Open decisions (not scheduled before v0.5.x):** free / paid tiers — `TODO.md` v0.6.0 `[DECISION]` (tentative); lists outgrowing `storage.sync` — `TODO.md` v0.5.3 `[DECISION]`.
- **Known gaps** (documented or intended, not implemented — never "verify" these): AD-04, AD-05, AD-14 Status lines; `TODO.md` v0.3.1, v0.4.3, v0.5.3 *Large Lists & Device Sync*.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it; the repo is public, the token is only in the local `.git/config` (user, 2026-12-05, re-confirmed).
  - B-04 won't fix (user, 2026-12-04).
  - B-02 known issue, later version, not scheduled (user, 2026-12-05).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **Uncommitted touched files (v0.5.1 remote lists, 2026-12-06):** `src/shared/{constants,storage,remote-lists,dynamic-rules,rules}.js`, `src/background/{service-worker,background.firefox}.js`, `src/blockpage/blockpage.js`, `src/manifest/manifest.{chrome,edge,firefox,safari}.json`, `tests/unit/{remote-lists,service-worker,background.firefox,dynamic-rules,rules,storage}.test.js`, `docs/architecture.md`, `TODO.md`, `CHANGELOG.md`, `README.md`, `docs/session_handoff.md`. Commit: `git add -A && git commit -m "v0.5.1: remote lists (AD-14) - signed malware + phishing lists, category rules, alarms; block page category" -m "<trailer>" && git push`. Also left: `dist/e2e-chrome.tar.gz` (git-ignored test copy of the Chrome build — delete it).
- **Verified (2026-12-06, remote lists):** see §2 and AD-14 Status. `prettier --check` failures in `service-worker.js`, the manifests, `options.js`, `popup.js`, `rules.js`, `block_rules.json` are pre-existing (`format:check` is not a gate); the new / changed code is formatted.
- **Failed / not possible here:** `npm run build:all` in the VM (`dist/` cannot be deleted → webpack `clean` EPERM; build to `/tmp` with `--output-path` instead; user builds on Windows); several builds in one VM call can exceed the 180 s limit — one or two targets per call; a transient `globby` resolve error in one edge build (passed on retry); Firefox / Safari checks are manual (user); `gh` has no access to the repo (read the public GitHub API with WebFetch instead); `easylist.to` unreachable (lists come from `raw.githubusercontent.com`); `@eyeo/abp2dnr` needs a native build (pure-JS `createConverter` used, AD-11).
- **Exact next edit or command:** user — commit (command above), then `npm run build:all`, load `dist/chrome` and `dist/firefox`, run the manual checks in `TODO.md` v0.5.1 *Verify*. Safari (v0.4.1) when the Mac is ready: `npm ci`, `npm run build:safari`, `xcrun safari-web-extension-converter dist/safari` (choose the bundle ID; replace the `README.md` placeholder `com.yourorg.vi-safety`), then the checks in `TODO.md` v0.4.1.
