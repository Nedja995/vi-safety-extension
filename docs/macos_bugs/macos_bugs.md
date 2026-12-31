# MacOS Safari bugs

1. White color instead dark

2. console log posle refresha stranice:
'''[Warning] [VI Safety] Page block count unavailable: (popup.js, line 1)
Error: Invalid call to declarativeNetRequest.getMatchedRules(). The 'activeTab' permission has not been granted by the user for the tab.
'''

'''
[Error] [VI Safety] Message error:
Error: Invalid call to declarativeNetRequest.updateDynamicRules(). Failed to add dynamic rules. Rule 1 does not have a unique ID.
 (anonymous function) (service-worker.js:1:8789)
'''
[Error] [VI Safety] Message error:
Error: Invalid call to declarativeNetRequest.updateDynamicRules(). Failed to add dynamic rules. Rule 1 does not have a unique ID.
 (anonymous function) (service-worker.js:1:8789)
'''

<https://www.google.com/search?q=%5BVI+Safety%5D+Message+error%3A+%28background%2Fservice-worker.js%3A1%3A8788%29&client=safari&hs=JinB&sca_esv=4fb69bcad1b2e27a&rls=en&sxsrf=AKL5yDjvQWzfNJ73kuh-WX8UaC8BLNlWSA%3A1796581096018&ei=6KYVa8NEyKjFzw-V4NXhCg&biw=1168&bih=959&ved=2ahUKEwjD2KaQsr-YAxVIVPEDHRVwNawQ4dUDegQIBxAM&uact=5&oq=%5BVI+Safety%5D+Message+error%3A+%28background%2Fservice-worker.js%3A1%3A8788%29&gs_lp=Egxnd3Mtd2l6LXNlcnAiQFtWSSBTYWZldHldIE1lc3NhZ2UgZXJyb3I6IChiYWNrZ3JvdW5kL3NlcnZpY2Utd29ya2VyLmpzOjE6ODc4OClIjgpQAFgAcAB4AJABAJgBlQSgAZUEqgEDNS0xuAEDyAEA-AEC-AEBmAIAoAIAmAMAkgcAoAcMsgcAuAcAwgcAyAcAgAgB&sclient=gws-wiz-serp&mstk=AUtExfCSs_8rYSUVJCNsO6O4MRlc2T6Ddid-Xdy6lNPaOCmVy7QKzm6k0lsQkR81A7F6Bh-jzGaEHEFzORZp8Lt_qN8j252u-ZDUQ43ZzNfuXV_mMIhPF6PAH1pyiQ2ev_weLr4W7tqPBEgmHJHf6r_DCZEVpkK3-wsQFwMEMMeCTf4czfS2zjUdOXiWr6Mm8bMle802UFHdgjgiVLgEvM3wkA00XPrvKLqnHwrzClaHUhYJ0ErDQg18RNi7YbzNCZNmtMqJOX5EBYgz_WrenI4w4E8u8YbzwtGbCfgX5TRBc2JmBLJcqNc6ZbJ8qfVoycZkgpvFUC53xdu5Vw&csuir=1&aioh=3&aep=154&mtid=NqcVa9GFFoONi-gP6cnAgQw&lns_mode=cvst&elids=CK2I273k8en1kgEQARgBIhA_yN_U9mJCn6LzBYOPG-n1MoIBIgJlbigOQnQKLmxmZS1kdW1teTo2NjAwYWRlNS0xYWU1LTQ0ZWUtOWQ5MC05OTUxZjdhNTExMTESQgpAL2Jucy9lbi9ib3JnL2VuL2Jucy9sZW5zLWZyb250ZW5kLWFwaS9wcm9kLmxlbnMtZnJvbnRlbmQtYXBpLzE3MVoECgJlbjijr6jus7-YA1AAaglpbWFnZS9wbmc%2CCKnK2PbGvdeTnwEQARgBIhAXEPJYzMe_mGxjIXcQEh04MoIBIgJlbigOQnQKLmxmZS1kdW1teTo2NjAwYWRlNS0xYWU1LTQ0ZWUtOWQ5MC05OTUxZjdhNTExMTESQgpAL2Jucy9lbi9ib3JnL2VuL2Jucy9sZW5zLWZyb250ZW5kLWFwaS9wcm9kLmxlbnMtZnJvbnRlbmQtYXBpLzE3MVoECgJlbjihr6jus7-YA1AAaglpbWFnZS9wbmc%2CCKq6tfWtoc3tnQEQARgBIhDsLspZLpTPXJ6IMYQb0gjIMoIBIgJlbigOQnQKLmxmZS1kdW1teTo2NjAwYWRlNS0xYWU1LTQ0ZWUtOWQ5MC05OTUxZjdhNTExMTESQgpAL2Jucy9lbi9ib3JnL2VuL2Jucy9sZW5zLWZyb250ZW5kLWFwaS9wcm9kLmxlbnMtZnJvbnRlbmQtYXBpLzE3MVoECgJlbji4p6jus7-YA1AAaglpbWFnZS9wbmc%2CCM2ev8HpjqHzhwEQARgBIhC1_1EISu0rohpfqX-Rze2iMoIBIgJlbigOQnQKLmxmZS1kdW1teTo2NjAwYWRlNS0xYWU1LTQ0ZWUtOWQ5MC05OTUxZjdhNTExMTESQgpAL2Jucy9lbi9ib3JnL2VuL2Jucy9sZW5zLWZyb250ZW5kLWFwaS9wcm9kLmxlbnMtZnJvbnRlbmQtYXBpLzE3MVoECgJlbjigr6jus7-YA1AAaglpbWFnZS9wbmc%2CCOma94TM9PfGugEQARgBIhBKrBm3TXRQwDX_MnuRk2NSMoIBIgJlbigOQnQKLmxmZS1kdW1teTo2NjAwYWRlNS0xYWU1LTQ0ZWUtOWQ5MC05OTUxZjdhNTExMTESQgpAL2Jucy9lbi9ib3JnL2VuL2Jucy9sZW5zLWZyb250ZW5kLWFwaS9wcm9kLmxlbnMtZnJvbnRlbmQtYXBpLzE3MVoECgJlbjiir6jus7-YA1AAaglpbWFnZS9wbmc&udm=50#aof=1>

## Solutions

1. RuleSync bug:
'''md

Handoff Summary: Safari MV3 declarativeNetRequest Dynamic Rule Race Condition

1. Symptoms & Errors Observed

• Console & Extension UI Errors (Safari Web Inspector):
 • [VI Safety] Message error: Error: Invalid call to declarativeNetRequest.updateDynamicRules(). Failed to add dynamic rules. Rule 1 does not have a unique ID.
 • [VI Safety] Rule sync failed: Error: Invalid call to declarativeNetRequest.updateDynamicRules(). Failed to add dynamic rules. Rule 1 does not have a unique ID.
 • Minified bundle stack trace reference: (background/service-worker.js:1:8788) / (service-worker.js:1:8789).
• Trigger: Toggling per-site protection in the popup (ALLOW_SITE, PROTECT_SITE, BLOCK_SITE) in Safari MV3.

1. Root Cause

• Concurrent applyRules() execution: In src/background/service-worker.js, message handlers (ALLOW_SITE, PROTECT_SITE, BLOCK_SITE) write to chrome.storage.sync via storageSet() and immediately call await applyRules().
• Double trigger via storage.onChanged: Writing to storage.sync fires chrome.storage.onChanged, which invokes a second applyRules() call in parallel.
• Non-atomic WebKit bridge behavior: Unlike applyCategoryRules() (which already serialized updates via a categorySync promise chain), applyRules() was unqueued. While Chromium serializes overlapping updateDynamicRules IPC calls internally, Safari's WebKit declarativeNetRequest bridge executes overlapping calls out of order, causing the second call to fail when adding fixed rule ID 1 (USER_RULE_IDS.ALLOWLIST) while the first call is still in flight.
• Non-issues verified:
 • vi-safety-lists (scripts/build.mjs, scripts/lib.mjs) only outputs raw domain arrays and assigns no rule IDs (buildCategoryRules uses IDs 10+).
 • xcrun safari-web-extension-converter warnings (type and open_in_tab unsupported keys in manifest.json) are benign Safari manifest warnings and unrelated to DNR rule IDs.

1. Technical Solution Implemented

• src/background/service-worker.js:
 • Serialized applyRules() using a module-scoped promise queue (let userRuleSync = Promise.resolve()) wrapping syncUserRules(), matching the existing categorySync pattern.
 • Kept await applyRules() and await applyCategoryRules() inside onInstalled (reason === 'update') so synchronous post-update ruleset sync tests continue to pass, now safely guarded by the queue.
• tests/unit/service-worker.test.js:
 • Added a regression test (Safari regression: overlapping syncs never call updateDynamicRules concurrently) inside describe('AD-05: user-list dynamic rules') that introduces an async delay in updateDynamicRules and asserts maxInFlight === 1 and clean final dynamic rule state ([USER_RULE_IDS.ALLOWLIST]), restoring the original mock implementation in a finally block.
• Verification: All 9 Jest test suites (276/276 tests), ESLint, and npm run build:safari pass.

1. Scope Boundaries & Remaining Items

• Solved in this commit: Only the concurrent updateDynamicRules race condition (Rule 1 does not have a unique ID / [VI Safety] Rule sync failed / [VI Safety] Message error on ALLOW_SITE/PROTECT_SITE/BLOCK_SITE).
• Out of scope / Still open: Any remaining Safari-specific runtime or UI issues not caused by applyRules() concurrency (for example, Safari's handling of allowAllRequests dynamic rules, badge counting behavior, or other console warnings) remain separate tasks.
'''
