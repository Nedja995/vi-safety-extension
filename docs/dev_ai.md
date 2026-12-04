# AI Workflow & Context Setup Guide

How to load project context cleanly across **Claude**, **Google AI / Gems**, **Google AI Studio**, **Gemini CLI**, and **VS Code extensions** without duplicating rules or wasting tokens.

---

## 1. Documentation Map

| File                          | Audience          | Purpose                                                                                     |
| :---------------------------- | :---------------- | :------------------------------------------------------------------------------------------ |
| **`AGENTS.md`**               | All AI Assistants | Primary rulebook: tech stack, folder boundaries, MV3/MV2 rules, and boot instructions.      |
| **`CLAUDE.md` & `GEMINI.md`** | IDE / CLI Agents  | 1-line pointers (`Read AGENTS.md and docs/session_handoff.md before starting any work.`).   |
| **`docs/session_handoff.md`** | All AI Assistants | **Rolling active state (max 150 lines).** Overwrite when tasks finish—never append history. |
| **`docs/architecture.md`**    | AI & Architects   | Permanent Architecture Decision Records (`AD-01` through `AD-07`).                          |
| **`TODO.md`**                 | AI & Humans       | Active milestones (`0.2.x`, `0.3.x`, newest-first) and open bugs.                           |
| **`CHANGELOG.md`**            | Humans & Releases | Completed version history and verified tests.                                               |
| **`README.md`**               | Human Developers  | Setup, `npm run` scripts, VS Code tasks, Safari Xcode packaging, and store submission.      |

---

## 2. Global System Instruction (Copy-Paste Into AI Settings)

```markdown
You are a senior software engineer.
- Write clean, strongly typed code with zero placeholder stubs.
- Prioritize performance, fail-open safety, and clear architectural boundaries.
- Environment: Windows (`cmd.exe`) / VS Code. Give single-line commands.
- Always check `AGENTS.md` and `docs/session_handoff.md` in the workspace root before writing code.
```

---

## 3. How to Load Context by Platform

| Platform                                   | Setup & New Session Steps                                                                                                                                                                               |
| :----------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Claude Code / Gemini CLI / Sixth**       | **Automatic.** Reads `AGENTS.md`, `CLAUDE.md`, or `GEMINI.md` from the root folder automatically.                                                                                                       |
| **Claude Desktop / Claude Projects**       | Add **`AGENTS.md`**, **`docs/architecture.md`**, and **`docs/session_handoff.md`** to **Project Knowledge**. Leave `CHANGELOG.md` and `README.md` out to save tokens.                                   |
| **Google AI Studio**                       | Paste Section 2 into **System Instructions**. Attach **`AGENTS.md`**, **`docs/architecture.md`**, and **`docs/session_handoff.md`** (plus the specific `src/` file you are editing) in your first turn. |
| **Google AI / Gemini Gems**                | Paste Section 2 + **`AGENTS.md`** into **Gem Instructions**. Upload **`docs/architecture.md`** and **`docs/session_handoff.md`** into **Knowledge**. Replace `session_handoff.md` after each milestone. |
| **Fresh Browser Chat (Long Thread Reset)** | Attach **`AGENTS.md`** and **`docs/session_handoff.md`** (plus `TODO.md` if picking the next task) and prompt: *"Read these files and let's start the next task."*                                      |

---

## 4. End-of-Task Maintenance Checklist

Before closing a coding session or committing a sub-version (`v0.2.x`):

1. Run verification: `npm test`, `npm run lint`, and `npm run build:all`.
2. Move completed items from `TODO.md` into `CHANGELOG.md` under `[0.2.x]`.
3. Overwrite `docs/session_handoff.md` with the new active state (keep under 150 lines).
4. Record any new permanent architectural/permission rules in `docs/architecture.md`.
