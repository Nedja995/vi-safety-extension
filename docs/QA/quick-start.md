# Quick start — commands

Each command stands alone: copy one, run it in the project folder (`cmd.exe`). What every script does: `README.md` → *npm scripts*.

```cmd
cd /d F:\__STORAGE\__PROJECTS_F\vi-safety-extension
```

## Install

After a clone or a changed `package-lock.json` — exactly the locked packages; a package installed by hand is gone afterwards:

```cmd
npm ci
```

Test browser for the Chromium tests, once per Playwright version:

```cmd
npm run test:e2e:install
```

Firefox tests need no install step: geckodriver is downloaded on the first run.

## Automated tests

Unit tests, a few seconds:

```cmd
npm test
```

All gates before a commit (lint, format, unit tests, four builds; no browser):

```cmd
npm run verify
```

Browser tests in Chromium, about two minutes:

```cmd
npm run test:e2e
```

Browser tests in Firefox, under a minute:

```cmd
npm run test:e2e:firefox
```

## Try it yourself in Firefox

Starts Firefox with the extension, for looking around — not a test:

```cmd
npm run fx:run
```

## ✋ By hand

What is left and which release needs it: `docs/QA/CHECKS.md` (rows marked ✋) and `docs/QA/TODO.md`.
