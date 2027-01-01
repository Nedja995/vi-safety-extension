/** @fileoverview Shared constants across all extension contexts. */

export const EXTENSION_NAME = 'ViGuard';

/** Storage keys — centralised to prevent typo-driven bugs. */
/** User-facing message when a settings write fails (B-13). */
export const STORAGE_WRITE_ERROR = 'Not saved — browser storage limit reached';

/** User-facing message when the settings cannot be read before a change (B-28). */
export const STORAGE_READ_ERROR = 'Settings could not be read — try again';

export const STORAGE_KEYS = {
  ENABLED: 'vi_enabled',
  ALLOWLIST: 'vi_allowlist',
  BLOCKLIST: 'vi_blocklist',
  CATEGORIES: 'vi_categories',
  SHOW_WARNINGS: 'vi_show_warnings',
  THEME: 'vi_theme',
};

/** MV3 static ruleset ids — must match `declarative_net_request.rule_resources[].id` in the MV3 manifests. */
export const STATIC_RULESET_IDS = ['block_rules', 'easylist', 'easyprivacy'];

/**
 * Generated list rulesets (`scripts/build-rules.js`): rules that do not block
 * (`allow`, `allowAllRequests`, `modifyHeaders`) get ids from here up, so the
 * block counter can skip them (B-09).
 */
export const NON_BLOCKING_RULE_ID_MIN = 1_000_000;

/** Highest priority a generated list rule may have — the user's rules sit above it (AD-05). */
export const MAX_LIST_RULE_PRIORITY = 9_999;

/**
 * Query parameter of the plain block page (AD-10): Firefox redirects a blocklisted
 * page there when *"Show block warning page"* is OFF — no actions, like a browser error page (B-12).
 */
export const BLOCK_PAGE_PLAIN_PARAM = 'plain';

/** Category IDs for content filtering. */
export const CATEGORIES = {
  MALWARE: 'malware',
  PHISHING: 'phishing',
  ADULT: 'adult',
  GAMBLING: 'gambling',
  VIOLENCE: 'violence',
};

/**
 * Query parameter of the block page (AD-10, AD-14): the category whose remote list
 * redirected the page — the site is not on the user blocklist.
 */
export const BLOCK_PAGE_CATEGORY_PARAM = 'category';

/** `storage.local` keys (AD-04): the remote lists (AD-14) and the total of blocked requests (AD-05). */
export const LOCAL_KEYS = {
  /** Accepted list: `{ version, etag, categories: { <category id>: string[] } }`. */
  REMOTE_LISTS: 'vi_remote_lists',
  /** Time (ms) of the last successful check — kept apart, so a `304` does not re-apply the rules. */
  REMOTE_LISTS_CHECKED_AT: 'vi_remote_lists_checked_at',
  /** `true` while the browser rejects the category rules (B-22: Safari caps dynamic rules at ~40k domains) — pages are checked on load instead. */
  CATEGORY_FALLBACK: 'vi_category_fallback',
  /** Number of requests blocked since the installation — no hosts, never sent (AD-06). */
  BLOCKED_TOTAL: 'vi_blocked_total',
};

/** Blocked requests are collected this long before the total is written (AD-05). */
export const BLOCKED_TOTAL_DELAY_MS = 1000;

/** Signed remote lists (AD-14), built and published by the `vi-safety-lists` repository. */
export const REMOTE_LISTS_URL = 'https://nedja995.github.io/vi-safety-lists/lists.json';

/** ECDSA P-256 public key (JWK) that verifies `lists.json`; the private key exists only as a CI secret. */
export const REMOTE_LISTS_PUBLIC_KEY = Object.freeze({
  kty: 'EC',
  crv: 'P-256',
  x: 'Geom9zKtK_QkVG0xs9JIo91o1QqFPc8x9qO18yle-qU',
  y: 'uQBTxLy0hw4i-ghyn8v__sAsUEU8VIb_juhQDROKO0Q',
});

/** `alarms` name and period of the remote list check. */
export const REMOTE_LISTS_ALARM = 'vi_remote_lists';
export const REMOTE_LISTS_PERIOD_MINUTES = 720;

/** Categories whose domains come from the remote lists — the order fixes their dynamic rule ids. */
export const REMOTE_LIST_CATEGORIES = Object.freeze([CATEGORIES.MALWARE, CATEGORIES.PHISHING]);

/** Default settings applied on first install. */
export const DEFAULTS = {
  [STORAGE_KEYS.ENABLED]: true,
  [STORAGE_KEYS.ALLOWLIST]: [],
  [STORAGE_KEYS.BLOCKLIST]: [],
  [STORAGE_KEYS.CATEGORIES]: {
    [CATEGORIES.MALWARE]: true,
    [CATEGORIES.PHISHING]: true,
    [CATEGORIES.ADULT]: false,
    [CATEGORIES.GAMBLING]: false,
    [CATEGORIES.VIOLENCE]: false,
  },
  [STORAGE_KEYS.SHOW_WARNINGS]: true,
  [STORAGE_KEYS.THEME]: 'system',
};

/** Which rule sync a `RULES_APPLIED` message reports (B-25): the user lists or the remote categories. */
export const RULE_SCOPE = Object.freeze({ USER: 'user', CATEGORY: 'category' });

/** Message action types passed between contexts. */
export const MSG = {
  GET_STATE: 'GET_STATE',
  SET_ENABLED: 'SET_ENABLED',
  ALLOW_SITE: 'ALLOW_SITE',
  /** Take a site off the allowlist only — the popup's site toggle ON (v0.5.2). */
  PROTECT_SITE: 'PROTECT_SITE',
  BLOCK_SITE: 'BLOCK_SITE',
  UPDATE_CATEGORIES: 'UPDATE_CATEGORIES',
  SITE_BLOCKED: 'SITE_BLOCKED',
  GET_STATS: 'GET_STATS',
  /** Popup → background: `{ blockedTotal }`, missing on Safari (AD-05). */
  GET_BLOCKED_TOTAL: 'GET_BLOCKED_TOTAL',
  INJECT_COSMETIC: 'INJECT_COSMETIC',
  /** Overlay → background: close the sender's tab (B-30). */
  CLOSE_TAB: 'CLOSE_TAB',
  /** Background → extension pages: a rule sync has finished — `{ scope, settings }` (B-25). */
  RULES_APPLIED: 'RULES_APPLIED',
};
