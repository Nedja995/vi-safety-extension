## User

yes dynamic rules i have 305k for Safari Web Extension

## Assistant

**You cannot load 305,000 dynamic rules into a Safari Web Extension—Safari enforces a hard cap of 30,000 combined dynamic and session rules.** Any call to `updateDynamicRules()` that pushes the total past `browser.declarativeNetRequest.MAX_NUMBER_OF_DYNAMIC_AND_SESSION_RULES` (30,000) will fail atomically and reject the batch.

To ship 305,000 rules on macOS Safari, you have to split or re-architect how those rules are delivered:

### 1. Move Static Rules into Bundled JSON Rulesets (Recommended for Cross-Browser)

* **Split the 305k list into static rulesets:** Bundle your baseline blocklists as static JSON files under `declarative_net_request.rule_resources` in `manifest.json`.
* **Safari's static ruleset limits:** Safari supports up to **50 static rulesets** (`MAX_NUMBER_OF_STATIC_RULESETS`), with up to **10 enabled simultaneously** and a much higher rule allowance than the 30,000 dynamic cap.
* **Reserve dynamic rules for deltas:** Keep `updateDynamicRules()` strictly for user-added domains, allowlists, and small incremental filter updates (under 30,000 rules total).
* **Cross-browser note:** Chrome and Edge enforce a guaranteed minimum of **30,000 static rules** across enabled rulesets (plus a shared global pool of up to ~300,000 across all installed extensions). If your 305k list needs to run simultaneously in Chrome/Edge too, check `getAvailableStaticRuleCount()` and condense redundant domain rules using `requestDomains` arrays instead of one rule per domain.

### 2. Combine Rules Using `requestDomains` (Shrinks Rule Count)

* **Consolidate domain-only blocks:** Instead of 305,000 separate JSON objects, group rules that share the same `action` and `resourceTypes` into a single rule with a `condition.requestDomains` array.
* **Massive compression:** A 305,000-domain blocklist typically collapses into **1 to 5 rules**, completely bypassing both the 30,000 dynamic limit and static rule caps across Safari, Chrome, Firefox, and Edge.

### 3. Native Safari Content Blocker App Extensions (If You Need Live Remote Updates > 30k)

* **Why use native extensions:** If all 305k rules must update dynamically over the air without an App Store extension update, DNR dynamic rules cannot hold them.
* **Multi-extension architecture:** A macOS Safari app container can bundle **multiple Content Blocker app extensions** alongside your Web Extension, each holding up to **150,000 rules** (for example, 3 Content Blocker extensions = 450,000 capacity).
* **How they update:** Your Safari Web Extension (or containing macOS app via App Groups) writes updated JSON files to shared storage and calls `SFContentBlockerManager.reloadContentBlocker(withIdentifier:)` to hot-reload the 305k rules natively.

---

## User

no there are two list for malwares and phishing

## Assistant

**Use a hybrid architecture: pack your 305,000 baseline malware and phishing lists into bundled static rulesets (or compress domain-only entries with `requestDomains`) and reserve Safari's 30,000 dynamic rule limit strictly for live threat-feed updates.** Because phishing and malware domains churn constantly, relying on `updateDynamicRules()` alone for the entire 305k dataset will always hit Safari's 30,000 hard cap.

### How to Architect Malware & Phishing Lists in Safari

* **Check the entry format first.** Most malware and phishing feeds (such as hostfiles or domain lists) contain plain domains rather than complex path regexes. If your 305k entries are pure hostnames, grouping them into `condition.requestDomains` arrays collapses hundreds of thousands of entries into a handful of DNR rules, easily fitting inside the 30,000 dynamic limit even with daily full replacements.
* **Split baseline vs. live deltas if entries include URLs/paths.** Bundle the 305,000 rules as **static JSON rulesets** in `manifest.json` (Safari supports up to **50 static rulesets** via `MAX_NUMBER_OF_STATIC_RULESETS`). Then use `updateDynamicRules()` only to push newly discovered phishing/malware domains added since your last extension release, rolling those dynamic rules back into the static JSON on each app update.
* **Pair DNR with local hash-prefix lookups for zero-limit live protection.** Store your full 305k+ dynamically updated list in IndexedDB or `browser.storage.local` (which has unlimited storage on Safari 16+ with the `unlimitedStorage` permission) as a compact Bloom filter or sorted SHA-256 prefix set. Check navigations in `webNavigation.onBeforeNavigate` or a lightweight content script and redirect matches to your local block page—giving you unlimited live updates with zero DNR rule-count ceilings.
* **Use native Content Blockers if you need >30k OS-level live updates.** If you want Safari itself to enforce all 305k rules at the network layer with remote over-the-air updates, bundle **3 native Content Blocker app extensions** (150,000 rules each = 450,000 capacity) inside your macOS wrapper app and reload them via `SFContentBlockerManager`.

### Safari `declarativeNetRequest` Support Gotcha

* **Verify `RuleCondition` fields in Safari.** Apple's [Safari Web Extension blocking documentation](https://apple.com) lists `urlFilter`, `regexFilter`, `domainType`, `resourceTypes`, `excludedResourceTypes`, and `isUrlFilterCaseSensitive`. Always test `requestDomains` directly in Safari on macOS—if your target Safari version ignores `requestDomains`, fall back to static rulesets or the IndexedDB + block-page redirect pattern.

---

# About solutions

## User

tell me i am interested how many other adblocking extensions works on MacOS Safari?
the approach 3 you give is best i think 1Blocker use it?
but we dont have that much resources now so my assistant wrote me this:

A. Fallback lookup on Safari (recommended)
When Safari rejects the category rules, the background keeps the domains in memory (a Set). The page check that already runs at page start for the blocklist (content.js → GET_STATE) also checks this list and sends a listed site to the block page.

✅ All 305k domains are covered, and automatic list updates (AD-14) keep working.
✅ It reuses an existing path, so it's a small change in src/background/ plus a pure check in src/shared/.
✅ It turns on by detection, not by browser name. Chrome, Edge and Firefox keep their network rules, and any browser that rejects the rules gets the fallback.
⚠️ It blocks only whole pages, not scripts or images loaded from listed domains. For phishing that's what matters; for malware it's weaker.
⚠️ The page may start loading for a moment before the redirect.
⚠️ The worker has to rebuild the 305k-domain set after each restart (I estimate 100–300 ms).
⚠️ The block page redirect on Safari is still unverified (AD-10), so we check it as part of this fix.

B. Only part of the list as network rules
Keep about 19k domains per category as rules.

✅ Same mechanism as on the other browsers.
❌ It covers about 13 % of phishing and 28 % of malware, which gives a false sense of protection.

C. A + B together

✅ Covers page requests for part of the list.
❌ Two mechanisms on one browser, double the code and tests, for little gain.

D. Category lists built into the extension at build time

❌ No automatic list updates on Safari (this goes against AD-14), and every list update needs a new Safari release.
❌ Safari's limit for built-in lists on this scale is also unknown.

My recommendation: A. Only A keeps all domains and automatic updates. The missing request blocking matters less for phishing and malware, because the dangerous part is the page itself. The same fix will also make sure a rejected sync is logged, so we find out why you saw no Category sync failed.

## Assistant

**Yes—major macOS Safari blockers like 1Blocker, AdGuard, and wBlock all rely on Approach 3 (multiple native Safari Content Blocker app extensions paired with a single Safari Web Extension for scripts and dynamic rules).** Because that native architecture requires building a full macOS Swift host app with multiple extension targets, **your assistant's Option A is the most pragmatic choice right now** for a cross-browser Web Extension with limited development resources.

### How Top Safari Blockers Actually Work

* **1Blocker.** Splits its rulesets across multiple native Safari Content Blocker extensions (Ads, Trackers, Annoyances, Adult Sites, Custom Rules) to multiply the 150,000-rule per-extension cap, and pairs them with one Safari Web Extension (**1Blocker Scripts**) for dynamic scriptlets and advanced filtering.
* **AdGuard for Safari / AdGuard Mini.** Bundles **six** separate Content Blocker extensions (General, Privacy, Social, Security, Other, Custom) to reach up to **900,000** active WebKit-compiled rules.
* **wBlock.** Shards compiled rules across **five** isolated Content Blocker targets (up to 750,000 static rules) plus one Web Extension (**wBlock Scripts**) using up to 30,000 `declarativeNetRequest` rules for parameter stripping and redirects.

### Critique of Your Assistant's Plan (Option A)

Your assistant's reasoning is solid, and **Option A beats B, C, and D** for your constraints. However, there are three subtle architectural traps in Option A you should address before shipping:

* **Watch out for `requestDomains` compression first.** Before settling for content-script fallback, check whether your 305,000 malware and phishing entries are plain hostnames or full URLs. If they are plain domains, grouping them into `condition.requestDomains` arrays collapses 305k domains into a handful of DNR rules—giving you true network-level blocking on Safari with zero Swift code and zero content-script race conditions.
* **Fix the content-script timing gap (`document_start` + early bailout).** In Option A, `content.js` messages the background service worker (`GET_STATE`) at page start, meaning malicious scripts or credential-stealing forms can begin executing during the IPC round-trip. Keep `content.js` injected at `"run_at": "document_start"`, and consider calling `window.stop()` immediately if you can cache a compact lookup (like a Bloom filter or domain hash set) directly in `browser.storage.local` so `content.js` does not have to wait for a sleeping service worker to wake up and rebuild a 305k `Set`.
* **Malware subresource blind spot.** Your assistant rightly noted that Option A only blocks top-level page navigations, not malicious scripts, iframes, or payloads loaded by an otherwise clean site. Pair Option A with a small curated DNR dynamic rule list (under 30,000 rules) specifically for high-severity malware C2/payload domains if you want network-level subresource protection without doubling code complexity.

### Bottom-Line Recommendation

* **Proceed with Option A** as your immediate cross-browser fix so Safari keeps full 305k domain coverage and automatic updates without stalling your roadmap on a native Swift rewrite.
* **Add two small safeguards to Option A:** persist the parsed domain set (or a Bloom filter) in `browser.storage.local` so service worker restarts do not repeatedly parse 305k strings from scratch, and verify the block-page redirect URL (`browser.runtime.getURL(...)` listed in `web_accessible_resources`) directly in Safari on macOS.

---

## User

1. Are the 305,000 entries pure domain names or full URLs with paths?
They're pure domain names, with no URLs, paths, ports, queries or wildcards.

How it's enforced: src/shared/remote-lists.js runs every downloaded list through domains.filter(isValidDomain) before saving it.
What the check accepts: only lowercase hostnames like <https://example.com>, with at least 2 parts separated by dots. Each part is letters, digits and hyphens, up to 63 characters. The whole name is length-limited, and a last part made only of digits or 0x… is refused (B-18).
What it refuses: anything containing /, :, ? or *. So a URL or path in the source list is dropped, never stored.
Your probe read these stored entries directly: 67,312 malware and 238,270 phishing hostnames.

1. Does Safari accept requestDomains, and does it actually block?
Yes, both. Measured on your Safari 26 (macOS 26) on 2026-12-07:

It loads: rules with 1,000 and 10,000 requestDomains load (probe 1).
It blocks:
Check B: a block rule with requestDomains: ['example.com'] showed "Safari can't open this page because it was blocked by a content blocker", and the page opened again after the rule was removed.
Check A: your allowlist rule (allowAllRequests + requestDomains) stops all blocking on that site, and it comes back when the rule is removed.
One part still open: subdomain matching (<https://example.com> blocked by example.com). It isn't confirmed unless you also opened <https://example.com> in check B. Tell me if you did.

What this means for B-22: Safari supports requestDomains. The only problem is quantity: Safari loads about 40,000 domains in total across all dynamic rules, and the lists have 305,582. I've added these results to B-22 in TODO.md.

## Assistant

**That probe result settles the architecture: because Safari 26 caps `requestDomains` at ~40,000 total domains across all dynamic rules (against your 305,582 pure hostnames), you should combine Option A (the background `Set` + `content.js` fallback for all 305,582 domains) with a small priority DNR rule (up to ~35,000–40,000 high-risk domains) so Safari still blocks critical subresources at the network layer.**

### 1. Why Safari's ~40,000 Domain Cap Changes the Math

* **Rule count isn't the only ceiling.** Even though grouping hostnames into `requestDomains` collapses 305,582 rules into a handful of rule objects, Safari 26 enforces a hard memory/compiled-bytecode cap of roughly **40,000 domains total** across dynamic rules.
* **Pure DNR alone cannot cover your list.** With **67,312 malware** and **238,270 phishing** hostnames (305,582 total), `updateDynamicRules` will always reject the full dataset on Safari regardless of how you chunk `requestDomains`.

### 2. Recommended Hybrid Fix for B-22 (Minimal Code, Maximum Protection)

* **Load up to ~38,000 priority domains into DNR (`requestDomains`).** Feed your highest-priority malware domains first (up to ~38,000 total to leave headroom for user rules and allowlists) into `updateDynamicRules` so Safari blocks malicious scripts, iframes, and C2 requests natively before any network packet leaves the machine.
* **Keep Option A (`Set` + `content.js` fallback) for the full 305,582 domains.** When Safari rejects the full batch—or automatically for any domain beyond the ~38,000 DNR cap—your background worker checks all **305,582 domains** in an in-memory `Set` during the `GET_STATE` check and redirects matching page loads to your block page.
* **Fix the Option A cold-start latency.** On Safari, background event pages/service workers suspend aggressively. Store the 305,582 domains as a single pre-joined newline string (or compact binary/Bloom filter) in `browser.storage.local` so rebuilding the `Set` (`new Set(raw.split('\n'))`) takes ~40–80 ms on wake instead of parsing a huge JSON array.
* **Add `window.stop()` in `content.js` (`document_start`).** Have `content.js` run at `document_start` and halt page parsing immediately if the hostname matches, preventing phishing forms or scripts from rendering during the redirect to your block page.

### 3. Open Edge Case to Verify on Safari 26

• Test <https://example.com> against requestDomains: ['example.com']. In the W3C/Chromium declarativeNetRequest spec, requestDomains matches the domain and all its subdomains, whereas Safari's native Content Blocker compiler historically required explicit subdomain prefixes (*example.com or ^[^:]+://+([^:/]+\.)?example\.com[:/]).
• Align your Set lookup with Safari's DNR behavior. When your Set fallback checks hostname (e.g., <https://example.com>), walk up the parent labels (<https://example.com>, example.com) so your fallback matches subdomains identically to Chrome, Edge, and Firefox.

<FollowUp>
Would you like me to draft the **subdomain-walking lookup helper** for `src/shared/` or help update your **`B-22` notes in `TODO.md`**?
</FollowUp>
