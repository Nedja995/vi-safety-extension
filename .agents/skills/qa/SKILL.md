---
name: qa
description: Use before running, writing or reviewing browser checks or Playwright tests (tests/e2e, docs/QA/CHECKS.md), and before any manual browser test of ViGuard — says which checks a change needs, who runs them, and the safety rules for malicious hosts.
---

# QA — Browser Test Rules

- **Check list** (IDs, steps, expected results, baseline, release checklist): `docs/QA/CHECKS.md`. Refer to a check by its ID (`QA-B1`); never copy its steps.
- **Not here:** results (`CHANGELOG.md` → *Verification*), open bugs and plans (`docs/QA/TODO.md`), clean build and clean profile (`README.md` → *Clean testing*), test tooling decision (AD-16).

## 1. Which checks for which change

Run only the row that matches the change. All browsers and all checks only before a release.

| Changed | Checks | Browsers |
| :--- | :--- | :--- |
| Docs, tests, tooling, comments | none — unit gates only | — |
| `src/blockpage/`, block texts in `src/_locales/` | QA-B | Chrome + Firefox |
| `src/popup/` | QA-P | Chrome + Firefox + Safari |
| `src/options/`, `src/shared/storage.js` | QA-O | Chrome + Firefox |
| `src/background/service-worker.js` | QA-B, QA-P, QA-R | Chrome + Edge + Safari |
| `src/background/background.firefox.js` | QA-B, QA-P, QA-R | Firefox |
| `src/shared/` rule or list code, `src/manifest/` | QA-A, QA-B, QA-R | Chrome + Firefox + Safari |
| `src/content/`, `src/rules/` (`npm run rules:update`) | QA-A | Chrome + Firefox |
| Release | all | Chrome, Edge, Firefox, Safari |

Unit gates always run first: `npm run verify`

## 2. Who runs them

Automated and by-hand checks are two separate things: `npm run test:e2e` never needs the user, and a check by hand is always marked ✋.

- **Automate first:** before giving the user a check by hand, run it yourself in a real browser if the session can (Firefox too).
- **✋ only when needed:** hand over only what cannot be automated (Safari, a physical click), and only if it can fail in a way the automated run would miss.
- **Report in two lists:** _Automated_ (command, result) and _✋ By hand_. Each ✋ item is one checkbox with the steps, the expected result, the risk in one line, and _blocks the commit_ or _before the release_. Nothing by hand → write "✋ By hand: nothing".

| Way | Browsers | State |
| :--- | :--- | :--- |
| **Claude session** — ask _"run the browser checks for this change (`docs/QA/CHECKS.md`)"_ | Chrome, Edge, Firefox (Linux builds) | Works; done 2026-12-31 for the checks marked **Auto** or **Local** in `docs/QA/CHECKS.md`. For Edge and Firefox the scripts are not in the repo, so a new session has to write them again |
| **Local command** — `npm run test:e2e` (AD-16); also GitHub → _Actions_ → _Browser Tests_ → _Run workflow_ | Chromium with `dist/chrome` | Checks marked **Local** in `docs/QA/CHECKS.md`. Screenshots: directly in `test-results/`, named `<check id>-<what>-<dark or light>.png` (`screenshotThemes`, `tests/e2e/extension-fixture.js`); listed at the end of the run |
| ✋ **By hand** | Safari always; the rest for checks marked **✋ Hand** | — |

Safari has no automated way here: every Safari check is by hand on the Mac.

## 3. Safety — malicious hosts

- Opening a listed host while protection is ON is safe: the browser redirects to the block page before it contacts the site.
- **By hand, never turn protection, the site toggle or a category OFF on a real malware / phishing host** — the page then opens the real site. Use your own blocklist entry (`example.org`) for those checks.
- Automated runs map the listed hosts to a local server (`127.0.0.1`), so the real site is never contacted, not even when a check fails.
- Take the hosts from the current `lists.json`: entries come and go.

## 4. Notes

- Run the ad sites once **without** the extension first: a filtered network (VPN, DNS filter, antivirus) fakes "blocked" results.
- Open the popup with a real click on the toolbar icon. `action.openPopup()` does not grant `activeTab`, so the counter shows 0 although the badge is right.
- Firefox: the popup toggles were clicked by script (`element.click()`), because the panel closed on a mouse click in the test display. The click itself is not automated; the Firefox counter does not depend on it (no `activeTab`, AD-05), so it is a ✋ check before a release only, not after every popup change.
- Read the score from the result element: the adblock-tester page also contains "90/100" in its advertising text.
- Wait until dynamic rules 10–13 exist before opening a listed host: without the downloaded list every QA-B category check fails for the wrong reason.
- Prove a new test on a build that still has the bug: it must fail there (done for QA-O1 / B-26).
