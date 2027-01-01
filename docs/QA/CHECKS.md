# QA — Browser Checks

> Rules — which checks a change needs, who runs them, safety with malicious hosts: `.agents/skills/qa/SKILL.md`. Refer to a check by its ID (`QA-B1`); never copy its steps.

## 1. Checks

**Local** = covered by `npm run test:e2e` in Chromium (**Local, Firefox** = by `npm run test:e2e:firefox`); other browsers as **Auto** or ✋ by hand. **Auto** = has run automated in a Claude session (`qa` skill §2, 2026-12-31). **✋ Hand** = by hand, not automated yet.

### QA-A — Ads and trackers

| ID | Do | Expect | Mode |
| :--- | :--- | :--- | :--- |
| QA-A1 | Open `https://adblock.turtlecute.org` | Counter and score near the baseline (§2) | Auto |
| QA-A2 | Open `https://adblock-tester.com`, wait 20 s | 100 points out of 100 | Auto |
| QA-A3 | Open a news site and `https://www.speedtest.net` | No ad banners, page works, counter > 0 | Auto |
| QA-A4 | Site toggle OFF on QA-A1, reload | Counter 0; toggle ON + reload → baseline again | Auto |

### QA-B — Block page

| ID | Do | Expect | Mode |
| :--- | :--- | :--- | :--- |
| QA-B1 | Open a malware host (`0-105.com`) | _Malware Site Blocked_, reason, hint, **Go Back** only | Local |
| QA-B2 | Open a phishing host | _Phishing Site Blocked_, reason, hint, **Go Back** only | Local |
| QA-B3 | Open a subdomain of a listed host | Block page | Local |
| QA-B4 | F5 on the block page | Stays | Local |
| QA-B5 | **Go Back** | Previous page | Local |
| QA-B6 | Open the bad link in a new tab | Button is **Close Tab** and closes the tab | Local |
| QA-B7 | Open a host from your own blocklist | _Site Blocked_ — _You blocked this site in ViGuard settings._ | Local |
| QA-B8 | Remove that host in Options while its block page is open | Page goes to the site without F5 | Local |
| QA-B9 | Warnings OFF, open a listed host | Chrome / Edge: the browser's own error page. Firefox: block page without button and hint | Local |
| QA-B10 | Turn the Malware category, then protection, OFF while a malware block page is open (**automated only** — `qa` skill §3) | Page goes to the site in one step — no block-page reload (B-25 fix) | Local |
| QA-B11 | Add `[::1]` and `example.org` to your own blocklist, open `http://[::1]/`, then `example.org`. Repeat with warnings OFF, then with `[::1]` on the allowlist | Block page for both; warnings OFF as in QA-B9; `[::1]` on the allowlist is not blocked | Local |
| QA-B12 | `example.com` on your allowlist, `example.org` on your blocklist: open `example.com`, then `example.org` in the same tab | Block page (B-36, Firefox) | Local, Firefox |

### QA-P — Popup

| ID | Do | Expect | Mode |
| :--- | :--- | :--- | :--- |
| QA-P1 | Normal site | **ACTIVE**, **PROTECTED** (blue), counter | Local |
| QA-P2 | On a malware / phishing block page | **BLOCKED · MALWARE** / **BLOCKED · PHISHING** (red), site toggle ON in amber | Local |
| QA-P3 | Site toggle OFF on a block page (own blocklist host by hand — `qa` skill §3) | Page goes to the site without F5; **UNPROTECTED**; _Allowed_ +1 | Local |
| QA-P4 | Site toggle ON, reload (listed host in an automated run) | Block page again. By hand: OFF removed the host from your blocklist, so the site stays open and shows **PROTECTED** | Local |
| QA-P5 | Master toggle OFF, then ON | **INACTIVE**, **UNPROTECTED**, site toggle locked; ON → blocks again | Local |
| QA-P6 | `chrome://extensions` / `about:` page | Host `—`, grey locked toggle | Local |
| QA-P7 | Note _Total blocked_, open a page with ads, open the popup again, restart the browser | Total grows and is still there after the restart. Safari: no _Total blocked_ row | Local (without the restart) |

### QA-O — Options

| ID | Do | Expect | Mode |
| :--- | :--- | :--- | :--- |
| QA-O1 | Open Options, turn the popup site toggle OFF on another tab, then add `example.org` to the blocklist without F5 | Both entries are kept (B-26) | Local |
| QA-O2 | Add and remove hosts in both lists, reload Options | Lists as entered | Local |
| QA-O3 | Switch every toggle, reload Options | Toggles as set | Local |

### QA-R — Remote lists (AD-14)

| ID | Do | Expect | Mode |
| :--- | :--- | :--- | :--- |
| QA-R1 | Fresh install, wait 10 s, open a malware and a phishing host | Both blocked; dynamic rules 10–13 exist | Local |
| QA-R2 | Background console after QA-R1 | No `Rule sync failed`, no `Category sync failed`; no fallback warning in Chrome / Edge / Firefox | Auto |
| QA-R3 | Phishing category OFF, then ON | Rules 12 / 13 go, then return | Local |
| QA-R4 | Safari: open a listed host after ≥ 1 min idle | Block page after ~1–2 s (B-22, B-24) | ✋ Hand |

## 2. Baseline (2027-01-01)

Chrome 159, Edge 159, Firefox 162 on Linux; list version 202612311952. Numbers of live sites drift: a small change is normal, a large drop means a problem in the build or the environment.

| Site | Without extension | With ViGuard | Popup counter Chrome / Edge / Firefox |
| :--- | :--- | :--- | :--- |
| `adblock.turtlecute.org` | 5–6 of 130 | 82 of 130 | 79 / 79 / 79 |
| `adblock-tester.com` | 38–43 / 100 | 100 / 100 | 26 / 26 / 45 |
| `canyoublockit.com/extreme-test/` | — | — | 11 / 11 / 20 |
| `independent.co.uk` | — | — | 29 / 29 / 42 |
| `edition.cnn.com` | — | — | 21 / 21 / 24 on 2026-12-31; on 2027-01-01 the site refused the test computer, with and without ViGuard |
| `speedtest.net` | — | — | 7 / 7 / 8 |

The Firefox counter is an estimate (AD-05), so compare Firefox only with Firefox.

## 3. Full test — checklist (release)

All checks (§1) in every browser. Tick per browser; write the results to `CHANGELOG.md` → _Verification_.

### 3.1 Prepare the environment (once per round)

- [ ] Clean build and clean browser profile: `README.md` → _Clean testing_ (steps 1 and 2)
- [ ] Computer: nothing else filters the traffic during the test — VPN / DNS filter, antivirus web shield, iCloud Private Relay (Mac). A filtered network fakes "blocked" results (`qa` skill §4). Turn them back on after the round
- [ ] Browser's own site protection OFF for the test, ON again after it — otherwise it can block a listed host before ViGuard and the check proves nothing:
  - Chrome: `chrome://settings/security` → _Safe Browsing_ → _No protection_
  - Edge: `edge://settings/privacy` → _Security_ → _Microsoft Defender SmartScreen_ OFF
  - Firefox: `about:preferences#privacy` → _Security_ → _Block dangerous and deceptive content_ OFF
  - Safari: _Settings → Security_ → _Warn when visiting a fraudulent website_ OFF
- [ ] Hosts for QA-B / QA-R from the current `lists.json` (`qa` skill §3); your own test host for the blocklist: `example.org`
- [ ] Safety rule read (`qa` skill §3): by hand, never turn protection, the site toggle or a category OFF on a real malware / phishing host

### 3.2 Run (repeat per browser)

| Step | Checks | Chrome | Edge | Firefox | Safari |
| :--- | :--- | :---: | :---: | :---: | :---: |
| 1. Lists loaded first (`qa` skill §4) | QA-R1, QA-R2 | [ ] | [ ] | [ ] | [ ] |
| 2. Ads and trackers, compare with §2 | QA-A1 – QA-A4 | [ ] | [ ] | [ ] | [ ] |
| 3. Block page (QA-B10 automated only) | QA-B1 – QA-B9, QA-B11, QA-B12 | [ ] | [ ] | [ ] | [ ] |
| 4. Popup (QA-P3 / QA-P4 with your own blocklist host) | QA-P1 – QA-P7 | [ ] | [ ] | [ ] | [ ] |
| 5. Options | QA-O1 – QA-O3 | [ ] | [ ] | [ ] | [ ] |
| 6. Remote lists | QA-R3; Safari also QA-R4 | [ ] | [ ] | [ ] | [ ] |

### 3.3 After the round

- [ ] Browser site protection and computer security back ON (3.1)
- [ ] `example.org` and other test hosts removed from the allowlist / blocklist
- [ ] Results and any new bug (`docs/QA/TODO.md` → Open Bugs Register) written down
