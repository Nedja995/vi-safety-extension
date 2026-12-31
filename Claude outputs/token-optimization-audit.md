# Token Optimization Audit — vi-safety-extension

Date: 2026-12-31 · Commit: `81c084c` · Estimate: ~4 characters per token

## Current cost

Every session loads automatically about **5.7k tokens**:

- `CLAUDE.md` / `GEMINI.md` → `@AGENTS.md` (~4.1k) → `@.agents/HANDOFF.md` (~1.6k)

A typical task then reads:

- `.agents/architecture.md` (~10.3k)
- `TODO.md` (~2.1k)
- `docs/QA/SKILL.md` (~4.1k)

That is roughly **22k tokens before reading any code**. About a third can go without losing facts.

## File sizes

| File | Bytes | ~Tokens | Loaded |
| :--- | ---: | ---: | :--- |
| `AGENTS.md` | 16,325 | 4,081 | every session |
| `.agents/HANDOFF.md` | 6,297 | 1,574 | every session |
| `.agents/architecture.md` | 41,294 | 10,323 | per task (ADRs of touched files) |
| `TODO.md` | 8,573 | 2,143 | planning tasks |
| `docs/QA/SKILL.md` | 16,230 | 4,057 | QA tasks |
| `CHANGELOG.md` | 85,241 | 21,310 | not loaded (regressions only) |
| `README.md` | 20,175 | 5,043 | not loaded |
| `CLAUDE.md`, `GEMINI.md`, Copilot, Cursor rules | < 250 each | < 60 each | pointers only |

## Biggest savings, ranked

| # | Where | Problem | Fix | Saves |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `.agents/architecture.md` (41 KB) | 24 *(Changed …)* notes take 6 KB and the *Status* blocks take 14 KB — mostly dated verification stories (96 dates in the file). That history already lives in `CHANGELOG.md`. | Keep each Status line to *Implemented / Partial: <gaps>*; move the stories to `CHANGELOG.md`; keep only the latest change note per ADR. | ~4–5k per task that reads the ADRs |
| 2 | `docs/QA/SKILL.md` (16 KB) | 4.9 KB is pure spaces that line up table columns (Prettier format-on-save) — almost a third of the file. | Add `*.md` to `.prettierignore` (or disable Markdown format-on-save) and remove the padding once. | ~1.2k each time QA is read |
| 3 | `.agents/HANDOFF.md` (every session) | *Release commits* line (592 B) repeats every hash since v0.2.2 (in `CHANGELOG.md` already). §5 *Verified (2026-12-08)* is stale. *Not possible here (VM)* and *macOS sessions* (~1 KB) are permanent environment facts, not current state. | Remove the commit list and the stale line; move the VM and macOS notes into a skill loaded only for those sessions. | ~0.6k every session |
| 4 | `AGENTS.md` (every session) | Boot steps appear twice (quote line + *Mandatory Boot Sequence*). §2 lists each folder's files in the tree and again in the bullets (`src/shared/` twice). §4 carries 4 old *(Changed …)* notes. | Keep one boot block and one file listing; move the notes to `CHANGELOG.md`. | ~0.8k every session |
| 5 | Skills (`.agents/skills/`) | `qa-capture/SKILLS.md` is empty and misnamed (agents look for `SKILL.md`); `RAEDME.md` is misspelled. Skills save tokens only when they load on demand — broken names prevent that. | Rename them. Make QA a real skill (e.g. `.agents/skills/qa/SKILL.md` with a one-line description) so the 16 KB QA manual loads only for QA work. | ~4k on every non-QA task that would otherwise read it |
| 6 | Optional: split the ADRs | AD-05 (7.9 KB) and AD-14 (6.1 KB) are large; a popup change still loads all 15 ADRs. | One file per ADR (e.g. `.agents/adr/AD-05.md`), index kept in `AGENTS.md`. | Worth it only after #1 |

### ADR sizes (`.agents/architecture.md`)

| ADR | Bytes |
| :--- | ---: |
| AD-05 Browser-Native Network & Overlay Blocking | 7,870 |
| AD-14 Remote Rule Updates & Rule-List Protection | 6,121 |
| AD-10 Extension Block Page | 4,248 |
| AD-11 Third-Party Filter Lists & Licensing | 3,306 |
| AD-01 Single-Repo, Webpack Build per Target | 2,704 |
| AD-09 Host Matching Semantics | 2,354 |
| AD-12 Element Hiding | 2,278 |
| AD-13 Permissions Policy | 1,928 |
| AD-07 Test-First Quality Gate | 1,908 |
| AD-04 Cross-Browser Storage & Polyfill | 1,642 |
| AD-16 Browser Tests (Playwright) | 1,594 |
| AD-02 Strict Execution Context Separation | 1,464 |
| AD-06 Fail-Open Safety & Zero Telemetry | 1,187 |
| AD-08 Node.js Toolchain Baseline | 781 |
| AD-03 Stateless Service Worker Lifecycle | 750 |

## Already fine

- `.ignore` hides the 4.7 MB of rule JSON (`src/rules/easylist.json`, `easyprivacy.json`, `cosmetic.json`) and `package-lock.json` from ripgrep; `.gitignore` covers `dist/`, `coverage/`, `test-results/`.
- `CHANGELOG.md` and `README.md` are not loaded automatically; the rules already say to skip them.
- Jest is quiet since 2026-12-31 (`silent: true`): a green run costs a few lines.
- Configs and manifests are small (under 1k tokens each) and read only when touched.
- `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/core.mdc` are one-line pointers.

## Suggested order

1. **#2 and #5** together with the planned `docs/QA/SKILL.md` / `docs/QA/TODO.md` work.
2. **#3 and #4** — small edits that pay off on every session.
3. **#1** — the largest saving, but it rewrites decision text; review carefully.
