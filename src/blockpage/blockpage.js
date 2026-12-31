/**
 * @fileoverview Block page (AD-10) — redirect target for a blocked page:
 * DNR rule 3 (user blocklist), the category rules (AD-14) and the Safari fallback (B-22).
 * The original URL arrives in the fragment (`#<url>`); `?plain` (Firefox, warnings OFF) hides
 * the actions and the hint; `?category=<id>` marks a page blocked by a remote-list category.
 * No way to continue from here (v0.5.3): the popup's site toggle OFF allows the site, and
 * this page then leaves on its own (`storage.onChanged`).
 */

import {
  MSG,
  STORAGE_KEYS,
  BLOCK_PAGE_PLAIN_PARAM,
  BLOCK_PAGE_CATEGORY_PARAM,
} from '../shared/constants.js';
import {
  parseBlockedUrl,
  isInList,
  isSiteBlocked,
  shouldStayOnBlockPage,
  blockReason,
} from '../shared/rules.js';
import { storageGet } from '../shared/storage.js';

const api = typeof browser !== 'undefined' ? browser : chrome;

const $title = document.getElementById('title');
const $host = document.getElementById('blocked-host');
const $desc = document.getElementById('desc');
const $hint = document.getElementById('hint');
const $btnBack = /** @type {HTMLButtonElement} */ (document.getElementById('btn-back'));
const $actions = document.getElementById('actions');

const query = new URLSearchParams(location.search);
const isPlain = query.has(BLOCK_PAGE_PLAIN_PARAM);
const category = query.get(BLOCK_PAGE_CATEGORY_PARAM);
const reason = blockReason(category);

/**
 * Localised text (`_locales/en/messages.json`); keeps the HTML text when the key is missing.
 * @param {string} key
 * @param {string} fallback
 * @returns {string}
 */
const t = (key, fallback) => api.i18n?.getMessage(key) || fallback;

$title.textContent = t(`blockTitle_${reason}`, $title.textContent);
document.title = `${$title.textContent} — ViGuard`;
$desc.textContent = t(`blockDesc_${reason}`, $desc.textContent);
$hint.textContent = t('blockHint', '');
$actions.hidden = isPlain;
$hint.hidden = isPlain;

// No previous page (link opened in a new tab): Back would do nothing — close the tab instead.
const canGoBack = history.length > 1;
$btnBack.textContent = canGoBack
  ? t('blockBtnBack', $btnBack.textContent)
  : t('blockBtnClose', 'Close Tab');

/** @type {{ url: string, host: string } | null} */
let blocked = null;

/** Read the fragment and redraw — also on `hashchange`, which does not reload the page. */
function render() {
  blocked = parseBlockedUrl(location.hash);
  $host.textContent = blocked?.host ?? 'Unknown site';
  if (blocked) leaveIfNoLongerBlocked(blocked);
}

/**
 * Go back to the site when it would no longer be redirected to this page mode (allowed,
 * unblocked, category OFF, protection OFF, or the warning setting switched) — on load,
 * F5 (which reloads this page, not the site) and every settings change. Stay when the
 * settings cannot be read — the redirect rule may still exist, and leaving would loop.
 * @param {{ url: string, host: string }} target
 */
async function leaveIfNoLongerBlocked(target) {
  const s = await storageGet(Object.values(STORAGE_KEYS));
  if (!(STORAGE_KEYS.ENABLED in s)) return;
  const state = {
    enabled: s[STORAGE_KEYS.ENABLED],
    isBlocked: isSiteBlocked(
      target.host,
      category,
      s[STORAGE_KEYS.BLOCKLIST] ?? [],
      s[STORAGE_KEYS.CATEGORIES]
    ),
    isAllowed: isInList(target.host, s[STORAGE_KEYS.ALLOWLIST] ?? []),
    showWarnings: s[STORAGE_KEYS.SHOW_WARNINGS],
  };
  if (!shouldStayOnBlockPage(state, isPlain)) location.replace(target.url);
}

/** Close this tab; `window.close()` when the tabs API cannot (AD-06: never throw). */
async function closeTab() {
  try {
    const tab = await api.tabs.getCurrent();
    await api.tabs.remove(tab.id);
  } catch {
    window.close();
  }
}

render();
window.addEventListener('hashchange', render);

/** Fallback check after a settings change when `RULES_APPLIED` never arrives (B-25). */
const RULES_APPLIED_FALLBACK_MS = 3000;
let fallbackTimer;

// Popup site toggle OFF, master toggle OFF, Options list / category changes → leave live,
// but only once the background has applied the rules (B-25): leaving on the storage change
// itself raced the rule removal, and the redirect brought the page back several times.
api.runtime.onMessage.addListener((msg) => {
  if (msg?.action !== MSG.RULES_APPLIED || !blocked) return;
  clearTimeout(fallbackTimer);
  leaveIfNoLongerBlocked(blocked);
});
api.storage.onChanged.addListener((changes) => {
  if (!blocked || !Object.values(STORAGE_KEYS).some((key) => key in changes)) return;
  clearTimeout(fallbackTimer);
  fallbackTimer = setTimeout(() => leaveIfNoLongerBlocked(blocked), RULES_APPLIED_FALLBACK_MS);
});

$btnBack.addEventListener('click', () => (canGoBack ? history.back() : closeTab()));
