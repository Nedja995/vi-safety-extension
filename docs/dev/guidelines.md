# Working with AI on ViGuard — guidelines

Advice for Ned. The rules the AI must follow are in `AGENTS.md`.

## 1. The pipeline

| Step | Who | What |
| :-- | :--- | :--- |
| 1. Task | You | One task, in the form below |
| 2. Plan | AI | Short plan in `docs/QA/TODO.md`. A `[DECISION]` stops here until you answer |
| 3. Code | AI | A failing test first, then the change |
| 4. Test | AI or test agent | `npm run test:all` |
| 5. Docs | AI | `CHANGELOG.md`, `TODO.md`, `HANDOFF.md` in the same change |
| 6. Look | You | `git status` and `git diff`: only the files you expect? |
| 7. Commit | You | One task = one commit, then push |
| 8. Check | GitHub | CI green? |

## 2. A good prompt

```text
Task:    Fix B-40.
Done:    A second message in Settings stays visible for the full 2 seconds.
Do not:  change other Settings code.
Then:    run npm run test:all and give me the commit command.
```

| Instead of | Write |
| :--- | :--- |
| "fix it" | "fix B-40" |
| "what to do?" | "give me the next task from HANDOFF.md and wait" |
| Five questions in one message | One task. Put the others in `TODO.md` |
| "test everything" | "run `npm run test:all` and show only failures" |

## 3. Rules that save trouble

1. **One chat per project, one task per chat** where possible. Start new with: *"Read AGENTS.md and .agents/HANDOFF.md, then do item 1."*
2. **Only one agent edits the repo at a time.** Others read and test.
3. **Commit after every green task.** Then a bad change costs one `git restore`, not an evening.
4. **Check the folder before a git command.** The prompt must show `vi-safety-extension`.
5. **Use `git add -u`** for changed files and name new files yourself. `git add -A` also takes images and drafts, and this repo is public.
6. **Red test = stop.** Never let the AI change a test only to make it pass. Ask why it fails.
7. **Ask for proof:** command, result, and what was *not* tested.
8. **Write decisions down** (`AD-xx`), so that no chat asks twice.

## 4. Which Claude for what

| | Claude Desktop + Filesystem extension | Claude Code (*Code* tab in Claude Desktop) |
| :--- | :--- | :--- |
| Reads and changes files | Yes | Yes |
| Searches inside files | Names only; it has to open files | Yes, reads only the matching lines |
| Runs `npm` and tests | No, not with that extension alone | Yes, on your PC |
| Uses the test agent | No | Yes |
| Tokens for code work | Usually more | Usually less |
| Good for | Questions, plans, texts | Coding and testing |

The "tokens" row is reasoning, not a measurement on this project.

**Save tokens:** a new chat per task, name the file you mean, ask for failures only, turn off extensions you do not use in that chat.

## 5. The test agent

File: `.claude/agents/test-runner.md`. It runs all tests, changes nothing and reports.

1. Open the project in Claude Code (*Code* tab), folder `vi-safety-extension`.
2. If it was already open when the file was added, start a new session.
3. Write one of these:

```text
Use the test-runner agent.
Use the test-runner agent, only Firefox.
Use the test-runner agent on my last change. Then fix what failed, one bug at a time.
```

It needs `npm ci` and `npm run test:e2e:install` once on that computer. It runs on your PC, so the tests are local. What Claude reads, such as the test output, still goes to Anthropic, like in every chat.
**Without any AI:** `npm run test:all` does the same tests.

## 6. Where things are

| Question | File |
| :--- | :--- |
| What do I do next? | `.agents/HANDOFF.md` §3 |
| What is planned or broken? | `docs/QA/TODO.md` |
| How do I improve my tools? | [`improvement-plan.md`](improvement-plan.md) |
| Which command? | [`commands.md`](commands.md) |
| How does the project work? | [`project-overview.md`](project-overview.md) |
| Why is it built like this? | `.agents/architecture.md` |
