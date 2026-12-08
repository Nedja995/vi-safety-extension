# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.5.2` (2026-12-08, `CHANGELOG.md` [0.5.2]); last commit `6a61083` (B-24 fix)
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f` · v0.2.4 `a62e4b4`, `687babc`, `1f3a261` · v0.3.1 `1f3a261`, `10e304f`, `8eff1fa`, `0db126f`, `f245aa5`, `0515ed7` · v0.3.2 `f7a6fca`, `06ba4d8`, `9ff2940` · v0.4.1 (in progress) / v0.4.2 `bb1106a`, `bb6a6d9`, `f7aea9a`, `975c9ab`, `2279a8f`, `ca646f2` · v0.4.3 `6ca379b`, `83fb409`, `74bd889`, `2f45b85`, `b468a7a`, `c0b871a`, `8282a6a` · v0.5.1 `75ebb91`, `2c333c1`, `aabc96c`, `cdcd8f0`, `6c4dd54`, `3456b06`, `194b29f` · v0.5.2 `c939596`, `e258af0`, `fb414b5`
- **Active milestone:** none chosen yet — v0.5.2 released 2026-12-08; candidates in §3 item 2 (user to choose). `v0.4.1` open: Safari items left (B-23 parked, API check, Xcode conversion).
- **Current focus:** Safari on the user's Mac (v0.4.1); v0.5.2 checks all passed (check 7 Safari, 2026-12-08) — extension runs as a temporary extension in Safari 26; B-19 fixed (`2b87320`); B-22 fixed (Safari check passed); B-20 fixed (`943ae6f`); B-21 closed as a Safari limitation; B-23 reopened and parked (`TODO.md` Open Bugs Register), more in the user's list `docs/bugs_macos/macos_bugs.md`. Also open: B-02.
- **Version numbers:** `package.json` `0.5.2` (= last release) is the single source, injected into every built manifest (AD-01).

---

## 2. Last Measured Verification Baseline (2026-12-08, Node 22)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 10 suites, **298 passed**, no `test.failing` left (VM, 2026-12-08) |
| Coverage | `npm run test:coverage` | threshold met: 99.44 % lines, 97.87 % branches, 100 % functions (VM, 2026-12-08) |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) (2026-12-08) |
| Format | `npm run format:check` | clean (2026-12-08) — CI gate since `6c4dd54`; `.githooks/pre-commit` checks staged files (CRLF, ESLint, Prettier) |
| Build | `npm run build:all` | VM: webpack build of all 4 targets to `/tmp` (2026-12-06); `web-ext lint` 0 errors. User Windows build pending |
| End-to-end | headless Chrome 158 (VM) | AD-14 flow against the live list — AD-14 Status |

---

## 3. Next Queue (execute in order)

1. **Rename to ViGuard + new icon (v0.4.1)** — code done 2026-12-08 (`TODO.md` v0.4.1); open: the user's manual check. The description names unimplemented features — fix before the first store submission (`TODO.md` v0.4.1). Then the Xcode conversion.
1b. **Safari bugs (v0.4.1), one at a time:** B-24 fixed (`6a61083`, Safari check passed 2026-12-08); B-23 reopened and parked (rare `Rule sync failed`; probe: no overlap after the update resolves, each category sync costs ~8 s on Safari); v0.5.2 released 2026-12-08 (`0.5.2`).
2. **Then:** `[DECISION]` B-19 Firefox parity (`TODO.md` v0.4.1); possible follow-up B-22 option B (no category re-attempt while the fallback is active); v0.5.3 (plan first).

---

## 4. Blockers, Open User Decisions & Do-Not-Raise

- **Waiting on the user:** commits (v0.5.1 release, v0.5.2 popup); manual popup checks; Mac for Safari (v0.4.1). Licence of `lists.json` and Tempest's reply: `TODO.md` v0.6.0 (not blocking).
- **Open decisions (not scheduled before v0.5.x):** free / paid tiers — `TODO.md` v0.6.0 `[DECISION]` (tentative); lists outgrowing `storage.sync` — `TODO.md` v0.5.3 `[DECISION]`.
- **Known gaps** (documented or intended, not implemented — never "verify" these): AD-04, AD-05, AD-14 Status lines; `TODO.md` v0.3.1, v0.4.3, v0.5.3 *Large Lists & Device Sync*.
- **Do-not-raise (user decisions):**
  - The git `origin` URL embeds a GitHub token — keep it; the repo is public, the token is only in the local `.git/config` (user, 2026-12-05, re-confirmed).
  - B-04 won't fix (user, 2026-12-04).
  - B-02 known issue, later version, not scheduled (user, 2026-12-05).
  - B-21 Safari limitation — the Safari popup stays light (Safari reports `prefers-color-scheme: light`); re-check only in the Xcode-converted app (user, 2026-12-08).
  - Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors (user, 2026-12-04).

---

## 5. Mid-Task Scratchpad (clear when the task completes)

- **Uncommitted touched files:** B-24 / B-22 close-out docs; ViGuard rename + icon — `src/` (locales, 4 manifests, popup, options, block page, content, background, shared), icons, `package{,-lock}.json`, `scripts/package.js`, configs, `tests/unit/service-worker.test.js`, `README.md`, `AGENTS.md`, `THIRD_PARTY_NOTICES.md`, `docs/white-label.md`, `CHANGELOG.md`, `TODO.md`, this file. `.git/stale-index-lock-claude` — an empty lock file left by a VM git command (the VM cannot delete); the user can delete it.
- **Verified (2026-12-08):** automated (VM, Node 22) — 290 tests (B-20 `parseBadgeCount` +3), lint 0 errors (2 old warnings), `format:check` clean, Safari webpack build to `/tmp`; B-22 tests fail on the pre-fix worker, the B-23 test fails with two queues (2 calls in flight). Manual (user, Safari 26 on macOS 26): B-19 fixed (`2b87320`, badge 79, Edge re-check passed); `requestDomains` loads and blocks (allowlist rule, test `block` rule); remote lists download and verify (malware 67,312, phishing 238,270); B-22 fallback — warning *category rules were not kept by the browser*, `vi_category_fallback: true`, `example.org` added to the stored phishing list → block page with `category=phishing`, warnings / Phishing toggles behave as expected. Real host (user 2026-12-08): `0-105.com` (Tempest malware list) → VI Safety block page; the page shows no category (finding → `TODO.md` v0.5.3).
- **Failed (2026-12-08):** B-23 Safari check — rare red `Rule sync failed` / `Message error` (`updateEnabledRulesets … Failed to apply rules`) after fast clicks in the popup and Settings, even with the shared queue (every DNR write in `service-worker.js` is queued). Probe (1 run): a category-sized update resolves after **8.2 s** with 0 rules kept; `updateEnabledRulesets` right after and 5 s later → ok — the "Safari still busy after resolve" suspicion is not confirmed. B-23 parked. Not yet tested on Safari: v0.5.2 popup checks 1–4 (check 7), B-20, B-21; Chrome / Firefox on macOS.
- **Not possible here (VM):** `npm run build:all` (`dist/` cannot be deleted → webpack `clean` EPERM; build one target to `/tmp` with `node node_modules/webpack-cli/bin/cli.js --config webpack.config.js --env target=<t> --output-path /tmp/<t>`); `npx prettier` misbehaves — use `node node_modules/prettier/bin/prettier.cjs --check …`; run Jest from a copy outside `mnt/` (`node_modules` symlinked); no CA bundle (HTTPS fetches run in the cloud container); `gh` has no repo access.
- **macOS sessions:** commands are **zsh**, not `cmd.exe` (AGENTS.md §1); repo `/Users/macbook_air/__PROJECTS/proj_vi_safety/vi-safety-extension`. Safari: Settings → Developer → *Add Temporary Extension…* → `dist/safari`; after `npm run build:safari` press *Reload*. Background console: Develop → Web Extension Background Content → VI Safety. `phishing-test.vi-safety.example` cannot test the Safari fallback (no DNS → no page → no content script); add a resolving host to the stored list from the background console instead (`TODO.md` v0.4.1 B-22).
- **Exact next edit or command:** user — `npm run build:all`, reload, check ViGuard name + icon (toolbar, popup, Options, block page); commit. Then the Xcode conversion (`TODO.md` v0.4.1). B-23: wait for new `Rule sync failed` lines, or option B.
