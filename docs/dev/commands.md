# All commands in one place

State: 2027-01-02. Owner of each command is the file it lives in; this page is only the map.

**Three commands are enough for most days:** `npm test` while you work, `npm run verify` before a commit, `npm run test:all` before a push or release.

## 1. By purpose

"Runs by itself" = nobody has to start it.

| Purpose | `package.json` (`npm run …`) | VS Code task | Runs by itself |
| :--- | :--- | :--- | :--- |
| **Install** | | | |
| Packages + test browser | `npm ci`, then `test:e2e:install` | Setup: Install All | CI (packages) |
| Turn on the git hook | `prepare` | — | after every `npm ci` / `npm install` |
| **Build** | | | |
| One browser | `build:chrome` · `build:edge` · `build:firefox` · `build:safari` | Build: Chrome · Edge · Firefox · Safari | CI, all four |
| All four | `build:all` | Build: All Targets | inside `verify` |
| Rebuild Chrome on every save | `watch` | Watch: Chrome (webpack) | — |
| Delete `dist/` | `clean` | Clean dist/ | — |
| **Check code** | | | |
| ESLint | `lint` · `lint:fix` | Lint | git hook, CI |
| Prettier | `format:check` · `format` | Format: Check | git hook, CI |
| Firefox store rules | `fx:lint` | — | CI |
| **Test** | | | |
| Unit tests | `npm test` · `test:watch` · `test:coverage` | Test | CI on Windows, macOS, Linux |
| Browser tests, Chromium | `test:e2e` | Test: Browsers | GitHub, on a `v*` tag |
| Browser tests, Firefox | `test:e2e:firefox` | Test: Firefox | — |
| Before a commit | `verify` = lint + format + unit tests + 4 builds | Verify: All | — |
| **Everything** | `test:all` = `verify` + both browser tests (about 4 min) | Test: All | — |
| **Try by hand** | | | |
| Firefox with ViGuard | `fx:run` | Run: Firefox (web-ext) | — |
| **Data and release** | | | |
| New EasyList / EasyPrivacy | `rules:update` | Rules: Update filter lists | — |
| Icons from the SVG | `icons` | Generate Icons | — |
| Firefox package | `fx:build` | — | — |

## 2. Debugging (`.vscode/launch.json`, F5)

| Entry | For |
| :--- | :--- |
| Debug: Chrome Extension | Chrome with its own test profile. First time only: load `dist/chrome` by hand at `chrome://extensions` (*Load unpacked*), because normal Chrome ignores the load flag |
| Debug: Edge Extension | Same code as Chrome. Loads ViGuard by itself (the flag worked in Edge 159 on Linux) |
| Debug: Firefox Extension | Needs the *Debugger for Firefox* extension |
| Debug: Jest Tests | Breakpoints in unit tests |
| Debug: Browser Tests (Playwright) | Watch the tests click in a real window |
| Debug: Browser Tests (Playwright UI) | Pick single tests, step back and forth, rerun on save |
| Debug: Firefox Tests (Selenium) | Breakpoints in `tests/e2e/firefox/smoke.js` |

## 3. Automatic

| Where | File | When | What |
| :--- | :--- | :--- | :--- |
| Git hook | `.githooks/pre-commit` | every commit | line endings, ESLint, Prettier; only on the files you commit |
| GitHub | `.github/workflows/ci.yml` | push to `main`, pull request | lint, format, unit tests, 4 builds, Firefox store check |
| GitHub | `.github/workflows/browser-tests.yml` | `v*` tag, or *Run workflow* by hand | Chromium browser tests + screenshots |
| GitHub | `.github/workflows/check-line-endings.yml` | push to `main`, pull request | no Windows line endings |
| GitHub | `.github/dependabot.yml` | Mondays | update branches for npm packages and actions |

## 4. Scripts started directly

| File | For | State |
| :--- | :--- | :--- |
| `scripts/build.js`, `build-rules.js`, `generate-icons.js` | behind the `npm run` commands | used |
| `scripts/package.js` | store packages | ⚠ no `npm run` command, and its package `archiver` is not installed |
| `docs/QA/tools/get-working-malicious-sites.sh` | find a live malware and phishing host | needs bash + `dig`, so not `cmd.exe` |
| `docs/QA/tools/get-working-malware-site.sh` | same, malware only | ⚠ covered by the one above |

## 5. What to clean up

Tasks are in [`improvement-plan.md`](improvement-plan.md).

| Found | Proposal |
| :--- | :--- |
| `build` is the same as `build:chrome` | keep one |
| `build:webpack` and its VS Code task bypass the normal build | remove both |
| Build and icon tasks call `node scripts/…`, the others call `npm run …` | always `npm run`, so a command changes in one place |
| `scripts/package.js` has no command | add `npm run package`, or delete it |
| Two shell scripts do the same job | keep one |
