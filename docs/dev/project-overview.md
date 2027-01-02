# ViGuard — short overview

Checked against the repo on 2027-01-02. Details: `AGENTS.md`, `.agents/architecture.md`, `docs/QA/`.

## 1. The 4 extensions

One code base, one build per browser. The **browser itself** blocks, from rules we give it (`declarativeNetRequest`), so ViGuard never has to read the traffic. Our code manages the rules, the lists, the popup, Settings and the block page.

| | Chrome | Edge | Firefox | Safari |
| :--- | :--- | :--- | :--- | :--- |
| Manifest | V3 | V3, same code as Chrome | V2, own background file | V3, same code as Chrome |
| Background | Sleeps, wakes on events | Same | Always running | Sleeps, wakes on events |
| Ads and trackers | ✅ | ✅ | ✅ | ✅, 8 replacement rules do not work |
| Malware / phishing page | Blocked before it loads | Same | Same | Checked while it loads |
| Files from malware / phishing domains | ✅ blocked | ✅ | ✅ | ❌ not blocked |
| Blocked on this page | Exact | Exact | Estimate, some counted twice (B-39) | Read from the badge |
| Total blocked | ✅ | ✅ | ✅ estimate | ❌ |
| Main limit | 30,000 guaranteed list rules (we use about 13,100) | Same | Allowing a site takes about 2 s | About 40,000 domains in dynamic rules |

Safari stays as it is, because it works. Its improvements are done separately on the Mac. Open tasks for all four: `docs/QA/TODO.md`.

## 2. Product stack — what ViGuard is made of

"Stack" = the technologies inside the product you ship. The tools you only use while building it are in §4.

**Example: you open a news site with an ad from `taboola.com`.**

1. ViGuard has given the browser a rule before: *block files from ad servers*. The rule comes from **EasyList**.
2. The page asks for the ad. The **browser itself** compares it with the rule and blocks it. Our code does not run for that.
3. ViGuard's **content script** asks the **background** to hide the empty ad box with **CSS**.
4. You click the icon. The **popup** (HTML, CSS, JavaScript) shows how many requests were blocked.
5. You switch the site off. The choice goes into **browser storage**, and the background updates the rules.

| Part | We use | In the example |
| :--- | :--- | :--- |
| Language | JavaScript (ES2022 modules), HTML, CSS; no UI framework | steps 3 to 5 |
| Blocking | Browser rules (`declarativeNetRequest`) | step 2 |
| Ad and tracker lists | EasyList, EasyPrivacy, converted with `@eyeo/webext-ad-filtering-solution` | step 1 |
| Malware and phishing lists | Own signed `lists.json` on GitHub Pages, checked every 12 hours | the same way, for dangerous sites |
| Storage | `storage.sync` (settings, your lists), `storage.local` (downloaded lists, total) | step 5 |
| Firefox compatibility | `webextension-polyfill` | the same code works in Firefox |
| Server | None. The only request is the signed list | nothing about you is sent |

## 3. Testing

**Can we test everything automatically? Almost: everything except Safari, and only part of Firefox and Edge with your own commands.**

| Test | Tool | Command | State |
| :--- | :--- | :--- | :--- |
| Logic | Jest | `npm test` | 394 tests |
| Code style | ESLint, Prettier | inside `npm run verify` | ✅ |
| UI in Chromium | Playwright | `npm run test:e2e` | 30 tests |
| UI in Firefox | Selenium + Node test runner | `npm run test:e2e:firefox` | 2 tests; the other checks ran once with a temporary script |
| UI in Edge | Playwright | none yet | All 30 passed once with a temporary script |
| UI in Safari | none | none | ❌ by hand on the Mac |
| Firefox store check | `web-ext lint` | `npm run fx:lint` | Runs on GitHub too |

**All at once:** `npm run test:all` (about 4 minutes). **Missing:** an Edge command, more Firefox tests, a Safari try-out.

## 4. Development tools

| For | We use |
| :--- | :--- |
| Runtime, packages | Node.js 22 or 24, npm |
| Build | webpack + Babel, `scripts/build.js` |
| Icons | `sharp` (SVG to PNG) |
| Firefox run and package | `web-ext` |
| Editor | VS Code: tasks, debug configurations, recommended extensions |
| Git | Pre-commit hook (line endings, ESLint, Prettier) |
| GitHub Actions | On push: lint, unit tests (Windows, macOS, Linux), 4 builds, Firefox check. Browser tests: started by hand or by a `v*` tag |
| Updates | Dependabot, 9 update branches waiting |
| AI | Claude, Gemini and Copilot, all reading `AGENTS.md` |
| Docs | `AGENTS.md` (rules), `HANDOFF.md` (now), `TODO.md` (next), `architecture.md` (why), `CHANGELOG.md` (done) |

## 5. VS Code on Windows and macOS

Set up for both: npm commands, tasks, debugging, one Node version (`.nvmrc`), and unit tests on both systems on GitHub.

- Only on the Mac: packaging and testing Safari.
- Not in `cmd.exe`: the two shell scripts in `docs/QA/tools/`.
- Chrome debugging needs one manual step the first time: [`commands.md`](commands.md) §2.

## 6. Where tests run

Tests are normal commands. They need no agent, and they run on your PC.

| Where | Private? | Good for |
| :--- | :--- | :--- |
| **Your PC**, `npm run …` | ✅ Most private. Test sites are faked on your PC; only the signed list and the test tools are downloaded | Every day |
| **Claude's cloud workspace** | Private to your account, but the code leaves your PC | Browsers you do not have, long checks |
| **GitHub Actions** | ❌ The repo is public, so the code and the test logs are public too | A neutral second check after a push |

## More

- [`commands.md`](commands.md): every command, grouped
- [`guidelines.md`](guidelines.md): working with AI, and the test agent
- [`improvement-plan.md`](improvement-plan.md): what to improve, in order
