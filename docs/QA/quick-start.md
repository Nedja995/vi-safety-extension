# Quick start

## Install dev dependencies

- Install everything the browser tests need — the dev dependencies from `package-lock.json` (incl. `@playwright/test`, AD-16) and Playwright's Chromium:
  `cd /d F:\__STORAGE\__PROJECTS_F\vi-safety-extension && npm ci && npm run test:e2e:install`
  - Same as the VS Code task *Setup: Install All (npm ci + test browser)* (`.vscode/tasks.json`); the commands are `package.json` → `scripts`.
  - `npm ci` replaces `node_modules/` with exactly the lock file, so a package installed by hand (`npm i playwright`, `selenium-webdriver`) is gone afterwards — no uninstall needed. Never uninstall `@playwright/test`: `npm run test:e2e` runs on it.
