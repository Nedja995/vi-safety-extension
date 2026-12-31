# AI Workflow — Context Loading, Session Resets & Model Switching

How to work across **Claude**, **Google AI / Gems**, **Google AI Studio**, **Gemini CLI**, **Sixth**, **Cursor**, **Copilot** and other VS Code extensions without losing context or creating contradicting docs. Which file owns which fact: `AGENTS.md` §4.

---

## 1. Context Loading Matrix

| Work type | Load | Skip |
| :--- | :--- | :--- |
| Routine bugfix / feature | `AGENTS.md` + `docs/session_handoff.md` + ADRs covering the touched files + target source files | `README.md`, `CHANGELOG.md` |
| Architecture / schema / storage / permission change | `AGENTS.md` + `docs/session_handoff.md` + all of `.aiagent/architecture.md` | `README.md`, `CHANGELOG.md` |
| Planning / picking the next task | `AGENTS.md` + `docs/session_handoff.md` + `TODO.md` | `README.md`, `CHANGELOG.md` |
| Investigating a regression | the above + search `CHANGELOG.md` for the bug ID (Closed Bugs Register) | — |

### 1b. Per Platform

| Platform | Setup & new session |
| :--- | :--- |
| **Claude Code / Gemini CLI** | **Automatic** — `CLAUDE.md` / `GEMINI.md` import `AGENTS.md` and `docs/session_handoff.md`. |
| **Sixth** | **Automatic** — reads `AGENTS.md` from the root folder. |
| **Cursor / Copilot** | **Automatic** — `.cursor/rules/core.mdc`, `.github/copilot-instructions.md`. |
| **Claude Desktop / Claude Projects** | §2b. With folder access the assistant reads the docs from disk — no Project knowledge uploads. |
| **Google AI Studio** | Paste §2 into **System Instructions**. Attach `AGENTS.md`, `.aiagent/architecture.md` and `docs/session_handoff.md` (plus the specific `src/` file you are editing) in the first turn. |
| **Google AI / Gemini Gems** | Paste §2 + `AGENTS.md` into **Gem Instructions**. Upload `.aiagent/architecture.md` and `docs/session_handoff.md` into **Knowledge**; replace them after each sub-version (§3 Case 1, step 4). |
| **Fresh browser chat (long thread reset)** | Attach `AGENTS.md` and `docs/session_handoff.md` (plus `TODO.md` if picking the next task) and use the §3 Case 1 prompt. |

---

## 2. Universal System Instruction

Paste into a Gem, Google AI Studio or ChatGPT custom instructions:

```text
Role: senior software engineer.
- Read AGENTS.md and docs/session_handoff.md before touching any file; follow them exactly.
- Write clean, strongly typed code with zero placeholder stubs or speculative helpers.
- Prioritize performance, fail-open safety and clear architectural boundaries.
- Environment: Windows (cmd.exe) / VS Code. Give single-line commands.
- Docs Describe Code: never claim behaviour exists or is verified without reading the code and running the verification commands.
- Items marked [DECISION]: give options with trade-offs and a recommendation, then wait for approval.
- Name exact file paths; every change updates the owning doc per AGENTS.md §4.
```

---

## 2b. Claude Project Setup (claude.ai / Claude desktop)

- **Name:** `Vi-Safety Extension`
- **Description:** cross-browser content safety extension (MV3 + Firefox MV2), JavaScript / webpack / Jest — repo `D:\__STORAGE\__DEV\__PROJECTS\vi-safety-extension`
- **Instructions** (Project → Instructions), paste:

```text
# Project
- Repository root on disk: D:\__STORAGE\__DEV\__PROJECTS\vi-safety-extension
- GitHub: https://github.com/Nedja995/vi-safety-extension.git
- Environment: Windows cmd.exe, VS Code. Give single-line commands.

# Rules
- Before any code: read AGENTS.md and docs/session_handoff.md from the repository on disk. The repository is the source of truth; uploaded copies may be stale.
- Follow AGENTS.md exactly: module boundaries, quality gates, doc sync rule (§4), scope (handoff §3 only).
- Write clean, strongly typed code with zero placeholder stubs; prioritize performance, fail-open safety and clear architectural boundaries.
- Docs Describe Code: never claim behaviour exists or is verified without reading the code and running the verification commands.
- Items marked [DECISION]: give options with trade-offs and a recommendation, then wait for approval.
- Minimal, strictly scoped changes; no speculative helpers; name exact file paths.
- The user commits and pushes; never commit unless asked.
```

- **Folder access:** Claude desktop → add the repository folder to the chat (`+` → Add folder).
- **Project knowledge:** upload nothing. Only without folder access: upload `AGENTS.md` and `docs/session_handoff.md`, and re-upload them after every sub-version.
- **Memory:** each Claude Project keeps its own memory; the docs, not the memory, are the record.

---

## 3. Protocol A — Starting a New Chat

### Case 1: clean boundary (end of a sub-version)

1. Run `npm test`, `npm run test:coverage`, `npm run lint`, `npm run build:all`; write the measured numbers into `docs/session_handoff.md` §2.
2. Sync docs per `AGENTS.md` §4: `CHANGELOG.md` `[Unreleased]` → `[0.x.y] - date`; completed tasks out of `TODO.md`; closed bug rows → `CHANGELOG.md` Closed Bugs Register; ADR Status lines current; new lessons → `AGENTS.md` §5 Pitfalls.
3. Overwrite `docs/session_handoff.md` (≤ 120 lines; §5 empty).
4. Commit (user). Where copies are uploaded (Gems, AI Studio), replace the changed docs.
5. New chat prompt:

```text
Read AGENTS.md and docs/session_handoff.md. Summarize the active state in 3 bullets, then start item #1 in §3.
```

### Case 2: emergency mid-task reset (context full, answers degrading)

Paste into the old chat before leaving it:

```text
Stop coding. Update ONLY docs/session_handoff.md §5: uncommitted touched files, what was verified, what failed, and the exact next edit or command. Keep the file under 120 lines.
```

Then open a new chat with the Case 1 prompt.

---

## 4. Protocol B — Switching Models or Providers

- **Architect → Builder:** use the strongest reasoning model for ADRs, `[DECISION]` items, bug reproduction tests and review; use a faster model or CLI agent for clearly specified items in handoff §3.
- **Cross-provider audit** after a large change — new session on a different provider with only `AGENTS.md`, `.aiagent/architecture.md` and the `git diff`:

```text
Audit this diff strictly against AGENTS.md and .aiagent/architecture.md. Report only violated boundaries, missing safety guards, untested edge cases, or docs that no longer match the code.
```
