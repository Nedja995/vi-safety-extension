# QA — Browser Test Manual

> **Owner of:** which browser checks exist, when to run them, how to run them safely, expected results (`AGENTS.md` §4).
> **Not here:** results (`CHANGELOG.md` → _Verification_), open bugs and plans (`TODO.md`), clean build and clean browser profile (`README.md` → _Clean testing_).
> Refer to a check by its ID (`QA-B1`), never copy its steps.

---

## 1. Which checks for which change

Run only the row that matches the change. All browsers and all checks only before a release.

| Changed                                               | Checks                 | Browsers                      |
| :---------------------------------------------------- | :--------------------- | :---------------------------- |
| Docs, tests, tooling, comments                        | none — unit gates only | —                             |
| `src/blockpage/`, block texts in `src/_locales/`      | QA-B                   | Chrome + Firefox              |
| `src/popup/`                                          | QA-P                   | Chrome + Firefox + Safari     |
| `src/options/`, `src/shared/storage.js`               | QA-O                   | Chrome + Firefox              |
| `src/background/service-worker.js`                    | QA-B, QA-P, QA-R       | Chrome + Edge + Safari        |
| `src/background/background.firefox.js`                | QA-B, QA-P, QA-R       | Firefox                       |
| `src/shared/` rule or list code, `src/manifest/`      | QA-A, QA-B, QA-R       | Chrome + Firefox + Safari     |
| `src/content/`, `src/rules/` (`npm run rules:update`) | QA-A                   | Chrome + Firefox              |
| Release                                               | all                    | Chrome, Edge, Firefox, Safari |

Unit gates always run first: `npm run verify`

## 2. Who runs them

| Way                                                                                                        | Browsers                                           | State                                                                                                                                                                    |
| :--------------------------------------------------------------------------------------------------------- | :------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Claude session** — ask _"run the browser checks for this change (`docs/TODO.md`)"_                       | Chrome, Edge, Firefox (Linux builds)               | Works; done 2026-12-31 for the checks marked **Auto** or **Local** below. For Edge and Firefox the scripts are not in the repo, so a new session has to write them again |
| **Local command** — `npm run test:e2e` (AD-16); also GitHub → _Actions_ → _Browser Tests_ → _Run workflow_ | Chromium with `dist/chrome`                        | Checks marked **Local** below. Screenshots: `test-results/`                                                                                                              |
| **By hand**                                                                                                | Safari always; the rest for checks marked **Hand** | —                                                                                                                                                                        |

Safari has no automated way here: every Safari check is by hand on the Mac.

## 3. Safety — malicious hosts

- Opening a listed host while protection is ON is safe: the browser redirects to the block page before it contacts the site.
- **By hand, never turn protection, the site toggle or a category OFF on a real malware / phishing host** — the page then opens the real site. Use your own blocklist entry (`example.org`) for those checks.
- Automated runs map the listed hosts to a local server (`127.0.0.1`), so the real site is never contacted, not even when a check fails.
- Take the hosts from the current `lists.json`: entries come and go.

## 4. Checks

**Local** = covered by `npm run test:e2e` in Chromium; other browsers as **Auto** or by hand. **Auto** = has run automated in a Claude session (§2, 2026-12-31). **Hand** = not automated yet.

### QA-A — Ads and trackers

| ID    | Do                                               | Expect                                         | Mode |
| :---- | :----------------------------------------------- | :--------------------------------------------- | :--- |
| QA-A1 | Open `https://adblock.turtlecute.org`            | Counter and score near the baseline (§5)       | Auto |
| QA-A2 | Open `https://adblock-tester.com`, wait 20 s     | 100 points out of 100                          | Auto |
| QA-A3 | Open a news site and `https://www.speedtest.net` | No ad banners, page works, counter > 0         | Auto |
| QA-A4 | Site toggle OFF on QA-A1, reload                 | Counter 0; toggle ON + reload → baseline again | Hand |

### QA-B — Block page

| ID     | Do                                                                                                          | Expect                                                                                   | Mode  |
| :----- | :---------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------- | :---- |
| QA-B1  | Open a malware host (`0-105.com`)                                                                           | _Malware Site Blocked_, reason, hint, **Go Back** only                                   | Local |
| QA-B2  | Open a phishing host                                                                                        | _Phishing Site Blocked_, reason, hint, **Go Back** only                                  | Local |
| QA-B3  | Open a subdomain of a listed host                                                                           | Block page                                                                               | Local |
| QA-B4  | F5 on the block page                                                                                        | Stays                                                                                    | Local |
| QA-B5  | **Go Back**                                                                                                 | Previous page                                                                            | Local |
| QA-B6  | Open the bad link in a new tab                                                                              | Button is **Close Tab** and closes the tab                                               | Local |
| QA-B7  | Open a host from your own blocklist                                                                         | _Site Blocked_ — _You blocked this site in ViGuard settings._                            | Local |
| QA-B8  | Remove that host in Options while its block page is open                                                    | Page goes to the site without F5                                                         | Local |
| QA-B9  | Warnings OFF, open a listed host                                                                            | Chrome / Edge: the browser's own error page. Firefox: block page without button and hint | Local |
| QA-B10 | Turn the Malware category, then protection, OFF while a malware block page is open (**automated only**, §3) | Page goes to the site in one step; today it reloads first (B-25)                         | Auto  |

### QA-P — Popup

| ID    | Do                                                               | Expect                                                                                                              | Mode  |
| :---- | :--------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------ | :---- |
| QA-P1 | Normal site                                                      | **ACTIVE**, **PROTECTED** (blue), counter                                                                           | Local |
| QA-P2 | On a malware / phishing block page                               | **BLOCKED · MALWARE** / **BLOCKED · PHISHING** (red), site toggle ON in amber                                       | Local |
| QA-P3 | Site toggle OFF on a block page (own blocklist host by hand, §3) | Page goes to the site without F5; **UNPROTECTED**; _Allowed_ +1                                                     | Local |
| QA-P4 | Site toggle ON, reload (listed host in an automated run)         | Block page again. By hand: OFF removed the host from your blocklist, so the site stays open and shows **PROTECTED** | Local |
| QA-P5 | Master toggle OFF, then ON                                       | **INACTIVE**, **UNPROTECTED**, site toggle locked; ON → blocks again                                                | Local |
| QA-P6 | `chrome://extensions` / `about:` page                            | Host `—`, grey locked toggle                                                                                        | Hand  |

### QA-O — Options

| ID    | Do                                                                                                              | Expect                       | Mode  |
| :---- | :-------------------------------------------------------------------------------------------------------------- | :--------------------------- | :---- |
| QA-O1 | Open Options, turn the popup site toggle OFF on another tab, then add `example.org` to the blocklist without F5 | Both entries are kept (B-26) | Local |
| QA-O2 | Add and remove hosts in both lists, reload Options                                                              | Lists as entered             | Local |
| QA-O3 | Switch every toggle, reload Options                                                                             | Toggles as set               | Hand  |

### QA-R — Remote lists (AD-14)

| ID    | Do                                                           | Expect                                                                                           | Mode                                 |
| :---- | :----------------------------------------------------------- | :----------------------------------------------------------------------------------------------- | :----------------------------------- |
| QA-R1 | Fresh install, wait 10 s, open a malware and a phishing host | Both blocked; dynamic rules 10–13 exist                                                          | Local                                |
| QA-R2 | Background console after QA-R1                               | No `Rule sync failed`, no `Category sync failed`; no fallback warning in Chrome / Edge / Firefox | Auto (Chrome, Edge; Firefox by hand) |
| QA-R3 | Phishing category OFF, then ON                               | Rules 12 / 13 go, then return                                                                    | Hand                                 |
| QA-R4 | Safari: open a listed host after ≥ 1 min idle                | Block page after ~1–2 s (B-22, B-24)                                                             | Hand                                 |

## 5. Baseline (2026-12-31)

Chrome 159, Edge 159, Firefox 162 on Linux; list version 202612301935. Numbers of live sites drift: a small change is normal, a large drop means a problem in the build or the environment.

| Site                              | Without extension | With ViGuard | Popup counter Chrome / Edge / Firefox |
| :-------------------------------- | :---------------- | :----------- | :------------------------------------ |
| `adblock.turtlecute.org`          | 5–8 of 130        | 82 of 130    | 79 / 79 / 79                          |
| `adblock-tester.com`              | 38 / 100          | 100 / 100    | 28 / 29 / 45                          |
| `canyoublockit.com/extreme-test/` | —                 | —            | 11 / 11 / 20                          |
| `independent.co.uk`               | —                 | —            | 38 / 38 / 40                          |
| `edition.cnn.com`                 | —                 | —            | 21 / 21 / 24                          |
| `speedtest.net`                   | —                 | —            | 7 / 7 / 8                             |

The Firefox counter is an estimate (AD-05), so compare Firefox only with Firefox.

## 6. QA Notes common base

- Always run the ad sites once **without** the extension: a filtered network fakes "blocked" results. (?)
- Open the popup with a real click on the toolbar icon. `action.openPopup()` does not grant `activeTab`, so the counter shows 0 although the badge is right.
- Firefox: the popup toggles were clicked by script (`element.click()`), because the panel closed on a mouse click in the test display. The click itself stays a check by hand.
- Read the score from the result element: the adblock-tester page also contains "90/100" in its advertising text.
- Wait until dynamic rules 10–13 exist before opening a listed host: without the downloaded list every QA-B category check fails for the wrong reason.
- Prove a new test on a build that still has the bug: it must fail there (done for QA-O1 / B-26).

## 7. Full test — checklist (release)

All checks (§4) in every browser. Tick per browser; write the results to `CHANGELOG.md` → _Verification_.

### 7.1 Prepare the environment (once per round)

- [ ] Clean build and clean browser profile: `README.md` → _Clean testing_ (steps 1 and 2)
- [ ] Computer: nothing else filters the traffic during the test — VPN / DNS filter, antivirus web shield, iCloud Private Relay (Mac). A filtered network fakes "blocked" results (§6). Turn them back on after the round
- [ ] Browser's own site protection OFF for the test, ON again after it — otherwise it can block a listed host before ViGuard and the check proves nothing:
  - Chrome: `chrome://settings/security` → _Safe Browsing_ → _No protection_
  - Edge: `edge://settings/privacy` → _Security_ → _Microsoft Defender SmartScreen_ OFF
  - Firefox: `about:preferences#privacy` → _Security_ → _Block dangerous and deceptive content_ OFF
  - Safari: _Settings → Security_ → _Warn when visiting a fraudulent website_ OFF
- [ ] Hosts for QA-B / QA-R from the current `lists.json` (§3); your own test host for the blocklist: `example.org`
- [ ] Safety rule §3 read: by hand, never turn protection, the site toggle or a category OFF on a real malware / phishing host

### 7.2 Run (repeat per browser)

| Step                                                      | Checks                   | Chrome | Edge | Firefox | Safari |
| :-------------------------------------------------------- | :----------------------- | :----: | :--: | :-----: | :----: |
| 1. Lists loaded first (§6)                                | QA-R1, QA-R2             |  [ ]   | [ ]  |   [ ]   |  [ ]   |
| 2. Ads and trackers, compare with §5                      | QA-A1 – QA-A4            |  [ ]   | [ ]  |   [ ]   |  [ ]   |
| 3. Block page (QA-B10 automated only, §3)                 | QA-B1 – QA-B9            |  [ ]   | [ ]  |   [ ]   |  [ ]   |
| 4. Popup (QA-P3 / QA-P4 with your own blocklist host, §3) | QA-P1 – QA-P6            |  [ ]   | [ ]  |   [ ]   |  [ ]   |
| 5. Options                                                | QA-O1 – QA-O3            |  [ ]   | [ ]  |   [ ]   |  [ ]   |
| 6. Remote lists                                           | QA-R3; Safari also QA-R4 |  [ ]   | [ ]  |   [ ]   |  [ ]   |

### 7.3 After the round

- [ ] Browser site protection and computer security back ON (7.1)
- [ ] `example.org` and other test hosts removed from the allowlist / blocklist
- [ ] Results and any new bug (`TODO.md` → Open Bugs Register) written down
