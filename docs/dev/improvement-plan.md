# Improvement plan — development environment

For tools, tests and clean-up only. Product tasks and bugs are in `docs/QA/TODO.md`.
One step = one prompt = one commit. `[DECISION]` = Ned decides first.

## Done (2027-01-02)

- [x] `npm run test:all` and the VS Code task *Test: All*
- [x] `.nvmrc` (Node 24) for PC and Mac
- [x] `launch.json`: two dead entries removed, two repaired
- [x] Playwright extension recommended in VS Code
- [x] CI runs the unit tests on Windows and macOS too (first run on GitHub still to be seen)
- [ ] Test agent: written; move it once: `move docs\dev\test-runner.md .claude\agents\`

## Step 1 — Clean commands (small)

- [ ] Remove the duplicates listed in [`commands.md`](commands.md) §5
- [ ] `[DECISION]` `scripts/package.js`: make `npm run package` work, or delete it

## Step 2 — Clean project (small)

- [ ] `.agents/skills/qa-capture/`: two empty files. Delete, or build the skill
- [ ] `docs/QA/drafts.md` and `Claude outputs/`: old notes. Delete
- [ ] `docs/showcae/` → `docs/showcase/` (spelling)
- [ ] `docs/archive/*.docx` (marketing text): remove from the repo if it was not meant to be public

## Step 3 — Update packages (medium, one at a time)

Dependabot has 9 branches waiting. After each one: `npm run test:all`.

- [ ] GitHub actions (4 branches), low risk
- [ ] Prettier, webpack, low risk
- [ ] `web-ext` 8 → 10, `webpack-cli` 5 → 7, ESLint 9 → 10: read the change notes first
- [ ] Jest 29 → 30

## Step 4 — More automatic browser tests (medium)

- [ ] `npm run test:e2e:edge`: the same 30 tests in Edge (they all passed there once, 2027-01-01)
- [ ] Firefox: move more checks from `docs/QA/CHECKS.md` into `tests/e2e/firefox/`. First the malware and phishing block pages
- [ ] Firefox tests on GitHub, in `browser-tests.yml`

## Step 5 — Safari, separately on the Mac

Safari stays as it is, because it works.

- [ ] Try `safaridriver` with a temporary extension (Safari 18.4 or later). If it works: `npm run test:e2e:safari`
- [ ] Improvements from `docs/QA/TODO.md` → *Safari*

## Proposals, not decided

| Idea | For | Against |
| :--- | :--- | :--- |
| Work on a branch per task, merge when CI is green | `main` always works | One more step for a single developer |
| Read-only review agent | Finds mistakes the writing agent misses | More tokens per task |
| TypeScript checks through JSDoc (`checkJs`) | Finds wrong types without rewriting the code | A first round of warnings to fix |
