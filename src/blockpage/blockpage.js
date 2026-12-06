/**
 * @fileoverview Block page (AD-10) — redirect target for a blocklisted page:
 * MV3 `declarativeNetRequest`, Firefox MV2 `webRequest` (B-12). The original URL
 * arrives in the fragment (`#<url>`); `?plain` (Firefox, warnings OFF) hides the actions;
 * `?category=<id>` marks a page blocked by a remote-list category (AD-14).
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
} from '../shared/rules.js';
import { storageGet } from '../shared/storage.js';

const api = typeof browser !== 'undefined' ? browser : chrome;

const $host = document.getElementById('blocked-host');
const $btnBack = /** @type {HTMLButtonElement} */ (document.getElementById('btn-back'));
const $btnAllow = /** @type {HTMLButtonElement} */ (document.getElementById('btn-allow'));
const $error = document.getElementById('error');
const $actions = document.getElementById('actions');

const query = new URLSearchParams(location.search);
const isPlain = query.has(BLOCK_PAGE_PLAIN_PARAM);
const category = query.get(BLOCK_PAGE_CATEGORY_PARAM);
$actions.hidden = isPlain;

/** @type {{ url: string, host: string } | null} */
let blocked = null;

/** Read the fragment and redraw — also on `hashchange`, which does not reload the page. */
function render() {
  blocked = parseBlockedUrl(location.hash);
  $host.textContent = blocked?.host ?? 'Unknown site';
  $btnAllow.disabled = !blocked;
  $error.textContent = '';
  if (blocked) leaveIfNoLongerBlocked(blocked);
}

/**
 * F5 on this page reloads the page itself, not the site. Go back to the site
 * when it would no longer be redirected to this page mode (allowed, unblocked,
 * category OFF, protection OFF, or the warning setting switched). Stay when the settings cannot be read — the redirect rule
 * may still exist, and leaving would loop.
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

render();
window.addEventListener('hashchange', render);

$btnBack.addEventListener('click', () => history.back());

$btnAllow.addEventListener('click', async () => {
  $btnAllow.disabled = true;
  $error.textContent = '';
  let response;
  try {
    response = await api.runtime.sendMessage({ action: MSG.ALLOW_SITE, host: blocked.host });
  } catch (err) {
    response = { ok: false, error: err.message };
  }
  if (!response?.ok) {
    $error.textContent = response?.error ?? 'Not saved';
    $btnAllow.disabled = false;
    return;
  }
  location.replace(blocked.url);
});
