# Session Handoff — Vi-Safety Extension

> **Rule:** every line must be true right now. **Overwrite, never append.** Soft cap **120 lines**.
> Reference decisions and bugs by ID (`AD-xx`, `B-xx`) — never copy their descriptions here. History → `CHANGELOG.md`, decisions → `docs/architecture.md`, open bugs → `TODO.md`.
> **Source of truth:** the repository on disk; copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Active Pointer

- **Project:** `vi-safety-extension` | **Targets:** Chrome, Edge, Safari (MV3) · Firefox (MV2)
- **Branch:** `main` | **Last release:** `v0.5.2` (2026-12-08, `CHANGELOG.md` [0.5.2]); last commit `522ee4b` (ViGuard rename)
- **Release commits:** v0.2.2 `83abc59` · v0.2.3 `aaf90cc`, `95d7fa4`, `21b920f` · v0.2.4 `a62e4b4`, `687babc`, `1f3a261` · v0.3.1 `1f3a261`, `10e304f`, `8eff1fa`, `0db126f`, `f245aa5`, `0515ed7` · v0.3.2 `f7a6fca`, `06ba4d8`, `9ff2940` · v0.4.1 (in progress) / v0.4.2 `bb1106a`, `bb6a6d9`, `f7aea9a`, `975c9ab`, `2279a8f`, `ca646f2` · v0.4.3 `6ca379b`, `83fb409`, `74bd889`, `2f45b85`, `b468a7a`, `c0b871a`, `8282a6a` · v0.5.1 `75ebb91`, `2c333c1`, `aabc96c`, `cdcd8f0`, `6c4dd54`, `3456b06`, `194b29f` · v0.5.2 `c939596`, `e258af0`, `fb414b5`
- **Active milestone:** v0.4.1 close-out — B-19 Firefox parity (user 2026-12-08; plan in `TODO.md` v0.4.1). Then v0.5.3 (plan first).
- **Current focus:** B-19 Firefox parity — shared `src/shared/serial-queue.js` for both backgrounds. Safari converted app works (Xcode, `com.vitec.viguardext`, user 2026-12-08); B-19–B-24 closed (B-23 not reproduced); open bugs: B-02.
- **Version numbers:** `package.json` `0.5.2` (= last release) is the single source, injected into every built manifest (AD-01).

---

## 2. Last Measured Verification Baseline (2026-12-08, Node 22)

| Check | Command (`cmd.exe`) | Measured result |
| :--- | :--- | :--- |
| Tests | `npm test` | 11 suites, **304 passed**, no `test.failing` left (VM, 2026-12-08) |
| Coverage | `npm run test:coverage` | threshold met: 99.45 % lines, 97.87 % branches, 100 % functions (VM, 2026-12-08) |
| Lint | `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) (2026-12-08) |
| Format | `npm run format:check` | clean (2026-12-08) — CI gate since `6c4dd54`; `.githooks/pre-commit` checks staged files (CRLF, ESLint, Prettier) |
| Build | `npm run build:all` | VM: webpack build of all 4 targets (2026-12-08); `web-ext lint` 0 errors (1 known AD-11 warning). User build pending |
| End-to-end | headless Chrome 158 (VM) | AD-14 flow against the live list — AD-14 Status |

---

## 3. Next Queue (execute in order)

1. **Before release (v0.4.1):** done — rename, icons, Xcode conversion, Safari API check, B-21 / B-23 closed (`TODO.md` v0.4.1). Optional: `extensionPath` check (8 list rules). The store description names unimplemented features — fix before the first store submission.
2. **Now:** B-19 Firefox parity — code done; Firefox manual check (user, `TODO.md` v0.4.1 Verify), then commit.
3. **Then:** v0.5.3 (plan first); possible follow-up B-22 option B (no category re-attempt while the fallback is active — no `TODO.md` item yet).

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

- **Uncommitted touched files (B-19 parity, 2026-12-08):** `src/shared/serial-queue.js` (new), `src/background/service-worker.js`, `src/background/background.firefox.js`, `tests/unit/serial-queue.test.js` (new), `tests/unit/background.firefox.test.js`, `AGENTS.md`, `docs/architecture.md`, `CHANGELOG.md`, `TODO.md`, this file. `docs/qa/index.html` is the user's own.
- **Verified (2026-12-08):** automated (VM, Node 22) — 290 tests (B-20 `parseBadgeCount` +3), lint 0 errors (2 old warnings), `format:check` clean, Safari webpack build to `/tmp`; B-22 tests fail on the pre-fix worker, the B-23 test fails with two queues (2 calls in flight). Manual (user, Safari 26 on macOS 26): B-19 fixed (`2b87320`, badge 79, Edge re-check passed); `requestDomains` loads and blocks (allowlist rule, test `block` rule); remote lists download and verify (malware 67,312, phishing 238,270); B-22 fallback — warning *category rules were not kept by the browser*, `vi_category_fallback: true`, `example.org` added to the stored phishing list → block page with `category=phishing`, warnings / Phishing toggles behave as expected. Real host (user 2026-12-08): `0-105.com` (Tempest malware list) → VI Safety block page; the page shows no category (finding → `TODO.md` v0.5.3).
- **Not possible here (VM):** `npm run build:all` (`dist/` cannot be deleted → webpack `clean` EPERM; build one target to `/tmp` with `node node_modules/webpack-cli/bin/cli.js --config webpack.config.js --env target=<t> --output-path /tmp/<t>`); `npx prettier` misbehaves — use `node node_modules/prettier/bin/prettier.cjs --check …`; run Jest from a copy outside `mnt/` (`node_modules` symlinked); no CA bundle (HTTPS fetches run in the cloud container); `gh` has no repo access.
- **macOS sessions:** commands are **zsh**, not `cmd.exe` (AGENTS.md §1); repo `/Users/macbook_air/__PROJECTS/proj_vi_safety/vi-safety-extension`. Safari: Settings → Developer → *Add Temporary Extension…* → `dist/safari`; after `npm run build:safari` press *Reload*. Background console: Develop → Web Extension Background Content → VI Safety. `phishing-test.vi-safety.example` cannot test the Safari fallback (no DNS → no page → no content script); add a resolving host to the stored list from the background console instead (`TODO.md` v0.4.1 B-22).
- **Exact next edit or command:** user — `npm run build:all`, then the Firefox manual check (`npm run fx:run`, `TODO.md` v0.4.1 B-19 parity Verify); on pass: tick the item, commit. Then v0.5.3 (plan first).
