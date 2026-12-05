/** @fileoverview Shared constants across all extension contexts. */

export const EXTENSION_NAME = 'VI Safety';
export const EXTENSION_VERSION = '1.0.0';

/** Storage keys — centralised to prevent typo-driven bugs. */
/** User-facing message when a settings write fails (B-13). */
export const STORAGE_WRITE_ERROR = 'Not saved — browser storage limit reached';

export const STORAGE_KEYS = {
  ENABLED: 'vi_enabled',
  ALLOWLIST: 'vi_allowlist',
  BLOCKLIST: 'vi_blocklist',
  CATEGORIES: 'vi_categories',
  SHOW_WARNINGS: 'vi_show_warnings',
  BLOCK_COUNT: 'vi_block_count',
  THEME: 'vi_theme',
};

/** MV3 static ruleset id — must match `declarative_net_request.rule_resources[].id` in the MV3 manifests. */
export const STATIC_RULESET_ID = 'block_rules';

/** Category IDs for content filtering. */
export const CATEGORIES = {
  MALWARE: 'malware',
  PHISHING: 'phishing',
  ADULT: 'adult',
  GAMBLING: 'gambling',
  VIOLENCE: 'violence',
};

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
  [STORAGE_KEYS.BLOCK_COUNT]: 0,
  [STORAGE_KEYS.THEME]: 'system',
};

/** Message action types passed between contexts. */
export const MSG = {
  GET_STATE: 'GET_STATE',
  SET_ENABLED: 'SET_ENABLED',
  ALLOW_SITE: 'ALLOW_SITE',
  BLOCK_SITE: 'BLOCK_SITE',
  UPDATE_CATEGORIES: 'UPDATE_CATEGORIES',
  SITE_BLOCKED: 'SITE_BLOCKED',
  GET_STATS: 'GET_STATS',
};
