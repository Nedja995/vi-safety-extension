# ViGuard — Product Specification

> **What the product does today**: every feature, screen, text and setting a user can meet. Written from the code on 2026-12-31 (`package.json` 0.5.2 plus the unreleased v0.5.3 and *Small Fixes* work).
> **Owner of user-visible behaviour** (`AGENTS.md` §4). How and why it is built: `.agents/architecture.md` (`AD-xx`). Bugs and plans: `docs/QA/TODO.md`. Browser checks: `docs/QA/CHECKS.md`.
> **Do not remove or change a feature, button or text listed here without the user's explicit decision.** A change to the product updates this file in the same commit.

**Status words:** *Works* — in the code. *Partial* — works with the gap named. *No effect* — visible or stored, but does nothing. *Not built* — does not exist.

---

## 1. Product

| | |
| :--- | :--- |
| Store name | ViGuard — Ad, Tracker & Malware Blocker |
| Short name | ViGuard |
| Publisher | ViTec |
| Licence | Own code MIT; filter lists CC BY-SA 3.0 (AD-11) |
| Browsers | Chrome, Edge, Safari (Manifest V3); Firefox 128 or newer (Manifest V2) |
| Language | English only |
| Account, server, payment | None |

ViGuard blocks ads, trackers, malware sites and phishing sites, hides leftover ad boxes, and lets the user allow or block single sites.

### Parts

| Part | What it is | Code |
| :--- | :--- | :--- |
| Popup | Small window behind the toolbar icon: state, two toggles, two counters, total | `src/popup/` |
| Toolbar badge | Number on the icon: requests blocked on the page | both backgrounds |
| Block page | Full page shown instead of a blocked site | `src/blockpage/` |
| Block overlay | Cover drawn over a loaded page, for the rare case the block page cannot handle | `src/content/` |
| Settings page (Options) | All settings and both user lists | `src/options/` |
| Background | Applies the rules, downloads the lists, answers the other parts | `src/background/` |
| Filter lists | Shipped ad / tracker rules and hiding selectors | `src/rules/` |
| Remote lists | Malware and phishing domains, downloaded | `vi-safety-lists` repository (AD-14) |

---

## 2. Feature list

| ID | Feature | Status | Details |
| :--- | :--- | :--- | :--- |
| F-01 | Ad blocking (EasyList) | Works | §3.1 |
| F-02 | Tracker blocking (EasyPrivacy) | Works | §3.1 |
| F-03 | Hiding of ad elements | Partial | §3.2 — top page only, no procedural filters |
| F-04 | Malware site blocking | Partial | §3.3 — Safari: pages only |
| F-05 | Phishing site blocking | Partial | §3.3 — Safari: pages only |
| F-06 | Adult, Gambling, Violence categories | **No effect** | §3.3 — toggles are saved, no list exists |
| F-07 | Automatic list updates, signed | Works | §3.4 |
| F-08 | Allowlist | Works | §4 |
| F-09 | Blocklist | Works | §4 |
| F-10 | Block page | Works | §5 |
| F-11 | Block overlay with **Go Back** and **Allow This Site** | Works | §6 |
| F-12 | Popup | Works | §7 |
| F-13 | Blocked-request counter, badge and total | Partial | §8 — an estimate on Firefox; no total on Safari |
| F-14 | Settings page | Works | §9 |
| F-15 | Settings sync between devices | Works | §10 — through the browser's own sync |
| F-16 | Light and dark appearance | Works | §11 — follows the system, no setting |
| F-17 | Privacy: no data collection | Works | §12 |

---

## 3. Protection

### 3.1 Ads and trackers (F-01, F-02)

- Requests to ad and tracker addresses are blocked by the browser itself, before they are sent. About 13,000 shipped rules, EasyList and EasyPrivacy.
- Some ad scripts and videos are replaced by an empty file, so the page does not break. Safari ignores this replacement (AD-05).
- These lists change only with a new extension version.
- A third list, `block_rules`, holds two example domains and has no practical effect.
- There is no separate on / off for ads or trackers: only the master toggle or the allowlist turns them off.

### 3.2 Element hiding (F-03)

- Empty ad boxes are hidden with a stylesheet from the same lists: general selectors plus those for the current site.
- Active only on `http` / `https` pages, with protection ON and the site not allowlisted.
- A toggle or allowlist change takes effect on the next page load.
- Not covered: content inside frames, procedural filters and scriptlets (AD-12).

### 3.3 Categories (F-04, F-05, F-06)

| Category | Default | Effect |
| :--- | :--- | :--- |
| Malware | ON | Blocks sites on the malware list |
| Phishing | ON | Blocks sites on the phishing list |
| Adult | OFF | None — no list |
| Gambling | OFF | None — no list |
| Violence | OFF | None — no list |

- A listed domain covers its subdomains.
- Opening a listed site shows the block page (§5). Files that other pages load from a listed domain are blocked silently.
- **Safari:** the lists are too large for its rule limit, so ViGuard checks each page as it loads and then moves to the block page. The site starts loading first, and files from listed domains are not blocked (AD-14).

### 3.4 List updates (F-07)

- Malware and phishing lists are downloaded after install, then checked every 12 hours; also at browser start or extension update when the last successful check is older than 12 hours.
- Each download carries a signature. A list that is unsigned, damaged or not newer is refused, and the last good list stays active.
- Before the first successful download no malware or phishing site is blocked.
- There is no "update now" button and no display of the list version.

---

## 4. Allowlist and blocklist (F-08, F-09)

| | Allowlist | Blocklist |
| :--- | :--- | :--- |
| Meaning | Nothing is blocked on this site | This site is always blocked |
| Effect when opened | Ads, trackers, malware, phishing and hiding are all off there | Block page (§5) |
| Effect on other pages | A frame showing the site is also exempt | Files from the site are blocked on every page |
| Added from | Popup site toggle OFF, overlay **Allow This Site**, Settings | Settings only |
| Removed from | Popup site toggle ON, Settings **✕** | Settings **✕**, or allowing the site |

- **The allowlist always wins** — over the blocklist, the categories and the filter lists.
- An entry covers the site and all its subdomains. `www.` is ignored: `www.example.com` is stored as `example.com`.
- Adding a site to one list removes the same entry from the other.
- Input may be a full address or a name; only the host is kept. IPv4, bracketed IPv6 and single names such as `localhost` are accepted. Wildcards are not (AD-09).
- Size limit: about 400 sites per list. Beyond it, saving fails with a message (§9).
- A subdomain of an allowlisted site cannot be protected or blocked on its own. Settings stores the blocklist entry and says that the allowlist wins.

---

## 5. Block page (F-10)

Shown instead of a blocked site while *Show block warning page* is ON. The blocked site is never contacted, except on Safari for category sites (§3.3).

**Contents, top to bottom:** ViGuard icon, title, blocked host, reason, button, hint.

| Why blocked | Title | Reason |
| :--- | :--- | :--- |
| Malware list | Malware Site Blocked | This site is on a malware list. It may try to install harmful software on your device. |
| Phishing list | Phishing Site Blocked | This site is on a phishing list. It may try to steal your passwords or payment details. |
| User's blocklist | Site Blocked | You blocked this site in ViGuard settings. |
| Unknown category | Site Blocked | This site has been blocked by ViGuard. |

- **Button:** one only. **Go Back** returns to the previous page; when the tab has none, it is **Close Tab**.
- **Hint:** "To open it anyway, turn off protection for this site in the ViGuard toolbar menu."
- **No "Allow" button here** (user decision 2026-12-17). The way through is the popup site toggle.
- **F5** keeps the block page while the site is still blocked.
- **Leaves by itself** to the site when the user allows it, removes it from the blocklist, turns the category off or turns protection off. This takes up to a few seconds, until the browser has applied the change.
- When the address cannot be read, the host shows *Unknown site*.

**With *Show block warning page* OFF:** Chrome, Edge and Safari block without the ViGuard page and show the browser's own error page. Firefox has no such error page, so it shows the same block page without button and hint.

---

## 6. Block overlay (F-11)

A dark cover over the page, with scrolling locked.

- **When:** a site on the user's blocklist loaded because the browser rules could not be applied (rare). Normally every blocked site, IPv6 addresses included, gets the block page.
- **Needs:** protection ON, *Show block warning page* ON, site not allowlisted.
- **The page underneath still loads and runs**, unlike with the block page.

| Part | Content |
| :--- | :--- |
| Icon | 🛡️ |
| Title | Site Blocked |
| Host | The blocked address |
| Text | This site has been blocked by **ViGuard**. |
| Button 1 | **Go Back** — previous page; **Close Tab** when the tab has none |
| Button 2 | **Allow This Site** — moves the site from the blocklist to the allowlist and reloads the page |

- **Both buttons stay** (user decision 2026-12-31).
- **Allow This Site** gives no feedback while it works; the page reloaded after about 2 seconds when measured.
- **Leaves by itself** when the site is allowed or unblocked, or protection is turned off.

---

## 7. Popup (F-12)

360 px wide, opened with the toolbar icon. State labels are shown in capitals.

| Row | Content |
| :--- | :--- |
| Header | Icon, *ViGuard*, master state, **master toggle** |
| Location | Current host, site state, **site toggle** |
| Counters | *Blocked on this page* · *Allowed* (number of sites on the allowlist) |
| Total | *Total blocked* (§8); not on Safari |
| Footer | **⚙ Settings** · version |

### Master toggle — all protection

| State | Label | Colour | Effect |
| :--- | :--- | :--- | :--- |
| ON | Active | Blue | Everything in §3 and §4 applies |
| OFF | Inactive | Red | Nothing is blocked or hidden anywhere; the site toggle is locked. Lists and settings are kept |
| Popup still loading | … | Grey | Both toggles locked |
| Background does not answer | Unavailable | Grey | Both toggles locked |

### Site toggle — the current site

| Situation | Label | Toggle |
| :--- | :--- | :--- |
| Normal site | Protected | ON, blue |
| Allowlisted, or master OFF | Unprotected | OFF, red |
| On the user's blocklist | Blocked | ON, amber; label red |
| Block page of a category | Blocked · Malware / Blocked · Phishing | ON, amber; label red |
| No website | none, host `—` | OFF, grey, locked |

- **Turning it OFF** adds the site to the allowlist and removes it from the blocklist. An open block page then goes to the site.
- **Turning it ON** removes the site from the allowlist. On a subdomain of an allowlisted site it removes that entry, so the whole site is protected again. It does not put it back on the blocklist.
- A normal page keeps its current content until it is reloaded.
- When saving fails, the toggle returns and the site label shows the error.
- There is no button to block a site here (user decision 2026-12-06).

---

## 8. Counter and badge (F-13)

- The badge and *Blocked on this page* count requests blocked on the current page. They start again with each new page.
- *Total blocked* in the popup is the sum over all pages since the installation. It survives reloads and browser restarts, is written about a second after a request was blocked, and is refreshed each time the popup opens. On Chrome, Edge and Firefox another blocker's work can be included.
- The total is one number on this device: no sites, no dates, nothing sent. *Reset to Defaults* does not clear it.
- There is no history. Allowed requests do not count.

| Browser | Source for the page | Popup label | Total |
| :--- | :--- | :--- | :--- |
| Chrome, Edge | The browser's exact count | Blocked on this page | Yes |
| Safari | Read from the badge | Blocked on this page | No |
| Firefox | ViGuard's estimate; another blocker's work can be included | Blocked on this page (approx.) | Yes, from the estimate |

---

## 9. Settings page (F-14)

Opens in its own tab, from the popup or the browser's extension list. Every change is saved at once.

| Card | Control | Default | Effect |
| :--- | :--- | :--- | :--- |
| General | **Enable ViGuard** | ON | Same as the popup master toggle |
| General | **Show block warning page** | ON | ON: block page or overlay. OFF: see §5 |
| Filter Categories | **Malware**, **Phishing** | ON | §3.3 |
| Filter Categories | **Adult**, **Gambling**, **Violence** | OFF | No effect yet |
| Allowlist | Field, **Add** (or Enter), list with **✕** | Empty | §4 |
| Blocklist | Field, **Add** (or Enter), list with **✕** | Empty | §4 |
| Footer | **Reset to Defaults** | — | After a confirmation, resets every setting and **empties both lists** |

| Message | When |
| :--- | :--- |
| Saved ✓ | Change stored |
| Still opens — *site* is on the allowlist | The blocklist entry was stored, but the allowlist wins |
| Already covered by *site* · Already on the list | The list already covers the added site; nothing was added |
| Invalid site — enter one domain, e.g. example.com | Input is not a site |
| Not saved — browser storage limit reached | Saving failed |
| Settings could not be read — try again | Reading before a change failed; nothing is written |
| Settings could not be loaded — reopen this page. | Page could not start |
| Reset to defaults. | Reset done |
| No entries yet. | Empty list |

- A change made elsewhere is not shown until the page is reloaded, but it is never overwritten: each save starts from the stored settings.
- There is no import, export, search or bulk entry for the lists.

---

## 10. Stored data (F-15)

| Data | Where | Synced |
| :--- | :--- | :--- |
| Master toggle, warning setting, categories, allowlist, blocklist | `storage.sync` | Yes, when the user has browser sync turned on |
| Malware and phishing lists, last check time, Safari fallback marker, total of blocked requests | `storage.local` | No |

- Installing or updating keeps existing settings and fills in only missing ones.
- A stored `vi_theme` value exists, but nothing uses it.

---

## 11. Appearance (F-16)

- Popup, Settings and block page follow the system's light or dark mode. The overlay is always dark.
- There is no theme setting; one is planned (`docs/QA/TODO.md`).

---

## 12. Privacy and safety (F-17)

- No tracking, statistics or browsing data leave the device.
- One network request only: the download of the signed list from a fixed address, without cookies or browsing data (AD-06, AD-14).
- When ViGuard itself fails, pages load normally instead of breaking.
- Permissions and the reason for each: AD-13.

---

## 13. Browser differences

| | Chrome / Edge | Firefox | Safari |
| :--- | :--- | :--- | :--- |
| Ads, trackers, hiding | Yes | Yes | Yes, without replacement files |
| Malware / phishing pages | Blocked before loading | Blocked before loading | Checked while loading |
| Files from malware / phishing domains | Blocked | Blocked | Not blocked |
| Warning page OFF | Browser error page | Plain block page | User blocklist: browser block; categories: plain block page |
| Page counter | Exact | Estimate | From the badge |
| Total blocked | Yes | Yes, estimate | No |

---

## 14. Not built

Fingerprinting protection, Adult / Gambling / Violence lists, ads inside video streams, wildcard blocklist entries, statistics beyond the one total, theme setting, list import / export, languages other than English, parental control, free and paid versions. Plans, where they exist: `docs/QA/TODO.md`.

The store description already names fingerprinting, adult, gambling and violence. It must be corrected, or the features built, before publishing (`docs/QA/TODO.md` → *Publishing*).
