# Vi-Safety Extension — Session Handoff & Active State

> **AI Entry Point:** Read `AGENTS.md` first, then this file. **Every line here must be true today** — rewrite what changed when a sub-version closes; history goes to `CHANGELOG.md`, decisions to `docs/architecture.md`, bugs to `TODO.md`. Soft limit 300 lines; past ~400, move the decision log to `docs/decisions.md`.
> **Source of truth:** the repository on disk. Copies of this file elsewhere (Claude Project knowledge, Gemini Gems) may be stale.

---

## 1. Where We Are

- **Project:** `vi-safety-extension` (Cross-browser Content Safety & Blocker Extension)
- **Targets:** Chrome (MV3), Edge (MV3), Safari (MV3), Firefox (MV2)
- **Current Version:** `v0.2.3` released 2026-12-05 (`CHANGELOG.md` [0.2.3]; B-13 `storage.sync` only, fail-open guards AD-06, service-worker restart and quota checks passed); **`v0.2.4` in progress** — B-14 (Edge popup shrinks after Allow/Block) fixed 2026-12-05, uncommitted, Edge re-test pending (`CHANGELOG.md` [Unreleased]); next: §3.
- **Stack:** Node.js ≥ 20 (22 LTS), JavaScript (ES2022+ ESM), Webpack, Jest (`--experimental-vm-modules`), ESLint, Prettier, `web-ext`.
- **Version numbers:** docs use `0.2.x`; `package.json`, manifests and `EXTENSION_VERSION` still say `1.0.0` (Known Gap).

---

## 2. Verification Baseline (measured 2026-12-05, Node 22)

| Command (`cmd.exe`) | Result |
| :--- | :--- |
| `npm test` | 2 suites, **31 passed**, no `test.failing` left |
| `npm run test:coverage` | threshold met: 95 % lines, 81 % branches, 93 % functions |
| `npm run lint` | 0 errors, 2 warnings (`options.js`: unused `MSG`, `api`) |
| `npm run build:all` | all 4 targets build; each `dist/<target>/` has `_locales/`, `rules/`, `assets/icons/` |

---

## 3. Next Active Tasks

Active sub-version: **`TODO.md` → v0.2.4 — Automated Jest Unit Tests**. Work only from there (do not copy task lists into this file).

**Start the next session here, in this order:**

1. **`rules.test.js` gap audit against AD-09:** list which AD-09 rules have no test yet (e.g. port/path/query/fragment dropped, IDN → punycode, IPv4/IPv6, single-label hosts, only one leading `www.` stripped, `site.studio` vs `testsite.studio`), then add only those tests.
2. **`storage.test.js`:** the TODO item says "item removal", but `storage.js` has no remove function (lists are rewritten via `storageSet`) — propose rewording to what the code does, user decides; then add what is missing (e.g. `updateSettings`, multi-key round trip).
3. **Close v0.2.4:** `CHANGELOG.md` `[Unreleased]` → `[0.2.4] - <date>`, move v0.2.4 out of `TODO.md`, update this file; user commits.

**Kept for later (user, 2026-12-05):** B-02 known issue, not scheduled (subdomain already covered; misleading "Saved ✓") · B-12 Firefox block page → v0.4.1. Waiting on the user: Edge re-test of B-14 (popup keeps its size after Allow / Block / toggle).

**Bug plan:** v0.2.2 = B-01 ✅, B-03 ✅, B-06 ✅, B-07 ✅ (released) · B-11 closed (not reproducible) · v0.2.3 = B-13 ✅ (released) · v0.2.4 = B-14 ✅ · v0.3.1 = B-05, B-08, B-09 · v0.4.1 = B-12 · B-02 known issue (later) · B-04 won't-fix · B-10 fixed. Details: `TODO.md` → Open Bugs Register.

**Open user items (outside the code):** the git `origin` URL embeds a GitHub token — **user decision 2026-12-05: keep it until the repo is made public** (`TODO.md` v0.4.3); do not raise it again before then. Release commits: v0.2.2 `83abc59`; v0.2.3 = `aaf90cc`, `95d7fa4` and the release commit closing v0.2.3.

---

## 4. Known Gaps (documented or intended, not implemented — do not "verify" these)

| Gap | Where | Planned |
| :--- | :--- | :--- |
| MV3 user blocklist not enforced at network level — `updateDynamicRules` never called; only the content-script overlay blocks | `service-worker.js` | v0.3.1 |
| "Show block warning page" (`vi_show_warnings`) saved, never read — overlay always shows | `content.js` | v0.3.1 |
| Category toggles saved, never used for blocking | — | v0.3.x (decide data source) |
| `browser-polyfill.js` imported by nothing (AD-04) | `src/shared/` | — |
| Lists capped at ~400 domains each (`storage.sync` 8 KB per item); no device sync beyond the browser's own | `storage.js` | Later (`TODO.md`) |
| Versions `1.0.0` vs `0.2.x`; manifest placeholders (`Your Name`, `yourorg`, gecko id `vi-safety@yourorg.com`) | `package.json`, `src/manifest/*` | v0.4.0 |
| Unused MV3 permissions (`scripting`, `notifications`, `declarativeNetRequestWithHostAccess`) | `manifest.chrome.json` etc. | v0.4.0 |

---

## 5. Settled Decisions (Do Not Re-Debate)

| Decision | Date | Reason / Record |
| :--- | :--- | :--- |
| Single repo, flat `src/`; **no** `packages/` monorepo | 2026-12-04 | AD-01 |
| ~~Dual build (plain copy + webpack)~~ → **webpack build per target** | 2026-12-04 | Plain copy was always overwritten by webpack `clean: true` (AD-01) |
| ~~Locales in root `_locales/`~~ → **`src/_locales/`** (root copy removed); required build folders fail loudly | 2026-12-04 | One source (AD-01) |
| Firefox MV2 `webRequest` in `background.firefox.js`; MV3 `declarativeNetRequest` in `service-worker.js` | 2026-12-04 | AD-05 |
| Known bugs as `test.failing()` with bug ID + register entry | 2026-12-04 | AD-07 |
| Host matching semantics; single-label hosts (`localhost`, `testsite`) accepted | 2026-12-05 | User decision (AD-09) |
| ~~`storage.js` silent fallback to `local`~~ → **`storage.sync` only, visible write error, defaults on read error** (option A); lists in `local` + device sync later | 2026-12-05 | B-13, user decision (AD-04) |
| Node ≥ 20, CI 22.x / 24.x | 2026-12-04 | `cross-env@10` needs Node 20 (AD-08) |
| ~~`build.js` plain-copy fallback kept as unsupported~~ → **removed**; `build.js` = target runner only | 2026-12-04 | Unreachable and not a working build (AD-01) |
| Root `icons/`, `assets/` removed; all build inputs under `src/` (a `public/` folder is an open v0.4.3 decision) | 2026-12-04 | Referenced by nothing |
| ~~Handoff max 150 lines~~ → **soft 300 lines, every line true today** | 2026-12-04 | User: new sessions need full current context; the real risk is stale/historical content |
| No code obfuscation (store policies forbid it; minification only) | 2026-12-04 | Chrome Web Store / AMO policies (`TODO.md` v0.5.0) |
| Scaffold `src/utils/dom-utils.js` removed; `src/utils/` returns in v0.3.2 with cosmetic-filtering helpers + tests | 2026-12-04 | Unused, speculative, failed coverage (AD-02) |
| Keep the detailed `README.md` (VS Code tasks, Safari Xcode packaging, store submission); fix only factual errors | 2026-12-04 | User decision |
| Every change updates the docs it affects, in the same change | 2026-12-04 | User decision (`AGENTS.md` §4) |

---

## 6. Open Decisions (user decides; not scheduled before v0.5.0)

- **Rule-list protection** — proposal 2026-12-04: anything shipped in the package (incl. `block_rules.json`) is readable and obfuscation would get the extension rejected. Protect the *value* instead: a curated list delivered as signed remote data updates (allowed under MV3), legal protection (`LICENSE`, copyright, DMCA), optionally hashed domain lists for the overlay / Firefox path. `TODO.md` v0.5.0.

---

## 7. Working Method

1. Read `AGENTS.md` → this file → the active `TODO.md` sub-version → the exact source files.
2. Propose decisions with a recommendation before code; record accepted ones in §5.
3. Bug: `test.failing` first → fix → switch to `test` → `npm test`, `npm run lint`, `npm run build:all`.
4. Update docs per `AGENTS.md` §4, then one commit per sub-version (user commits).
5. Never put credentials in the repo. The existing token in the `origin` URL stays by user decision until the repo goes public (§3).
