---
name: skill-authoring
description: Standardizes creating, auditing, and refactoring modular AI agent skills (`SKILL.md`). Trigger when creating a new skill, adding helper scripts to a workflow, or converting bloated `AGENTS.md` procedures into on-demand skills.
---

# AI Skill Authoring Standard (`SKILL.md`)

## Core Concepts & Architecture

* **Skill (`SKILL.md`):** A self-contained directory (`<skill-name>/SKILL.md` + optional `scripts/` and `templates/`) encapsulating a repeatable workflow.
* **Progressive Disclosure:** Keep YAML frontmatter (`name`, `description`) concise and trigger-focused so agents load the full body only when a matching task occurs.
* **MECE Boundary:** Global invariants belong in `AGENTS.md`; active repo state belongs in `docs/session_handoff.md`; step-by-step repeatable procedures belong in `SKILL.md`.
* **Programmatic Tool Use:** Offload deterministic parsing, validation, builds, or test runs to bundled scripts (`scripts/*.py`, `scripts/*.sh`) instead of relying on LLM text simulation.

## Required Directory Layout

```text
.agents/skills/<skill-name>/
├── SKILL.md          # Frontmatter triggers + concise procedural steps (< 200 lines)
├── scripts/          # Optional deterministic CLI scripts (Python, Bash, Node)
└── templates/        # Optional static output templates (Markdown, JSON, CSV)
```

## Authoring Rules

1. **Frontmatter Triggers:** Write `description` as concrete trigger conditions (action verbs + file types or tools), not a generic summary.
2. **Deterministic Execution:** Always specify exact single-line verification commands (`zsh` on macOS, `cmd.exe` on Windows) and expected exit criteria.
3. **Zero Duplication:** Reference `AGENTS.md` or `.aiagent/architecture.md` by path instead of copying architectural rules into the skill.
4. **Token Discipline:** Keep `SKILL.md` under 200 lines; move large schemas or boilerplate into `templates/`.

## Verification Checklist

* [ ] YAML frontmatter contains valid `name` (kebab-case) and trigger-oriented `description`.

* [ ] Any referenced script in `scripts/` is executable, uses standard libraries where possible, and supports `--help`.
* [ ] No duplicate rules copied from `AGENTS.md` or `docs/session_handoff.md`.
