/**
 * @fileoverview Popup controller.
 * Communicates with the background service worker to render
 * current state and dispatch user actions.
 */

import { MSG } from '../shared/constants.js';
import { countBlockedRequests, parseBadgeCount } from '../shared/dynamic-rules.js';

const api = typeof browser !== 'undefined' ? browser : chrome;

// ─── DOM refs ─────────────────────────────────────────────────────────────────

const $toggleEnabled = /** @type {HTMLInputElement} */ (document.getElementById('toggle-enabled'));
const $masterLabel = document.getElementById('master-label');
const $toggleSite = /** @type {HTMLInputElement} */ (document.getElementById('toggle-site'));
const $siteLabel = document.getElementById('site-label');
const $siteHost = document.getElementById('site-host');
const $statBlocked = document.getElementById('stat-blocked');
const $statBlockedLabel = document.getElementById('stat-blocked-label');
const $statAllowed = document.getElementById('stat-allowed');
const $totalRow = document.getElementById('total-row');
const $statTotal = document.getElementById('stat-total');
const $btnOptions = document.getElementById('btn-options');
const $footerVer = document.getElementById('footer-version');

// ─── Init ─────────────────────────────────────────────────────────────────────

$footerVer.textContent = `v${api.runtime.getManifest().version}`;

refresh();

/**
 * Fetch state from the background and redraw. Used instead of
 * `location.reload()`, which re-renders the popup at a smaller scale in Edge (B-14).
 */
async function refresh() {
  const state = await sendMsg({ action: MSG.GET_STATE });
  if (state?.ok === false) {
    renderUnavailable(state.error);
    return;
  }
  const stats = await sendMsg({ action: MSG.GET_STATS });
  renderState(state, stats);
  await Promise.all([renderBlockedTotal(), renderPageBlockCount(state)]);
}

/**
 * Total of blocked requests (AD-05). Asked for after the first render, so a slow storage
 * read never delays the toggles. No answer (Safari, unreadable) → the row stays hidden.
 */
async function renderBlockedTotal() {
  const { blockedTotal } = await sendMsg({ action: MSG.GET_BLOCKED_TOTAL });
  $totalRow.hidden = blockedTotal === undefined;
  $statTotal.textContent = blockedTotal?.toLocaleString('en') ?? '';
}

/**
 * MV3 (B-09, AD-05): requests blocked on the current tab, from the browser's
 * rule matches — `activeTab` is granted by the toolbar click, so no
 * `declarativeNetRequestFeedback` is needed. Firefox has no `getMatchedRules`:
 * it shows the background's estimate (`pageBlockCount`, `request-counter.js`).
 * Safari rejects `getMatchedRules` (`activeTab` not granted) but fills the badge:
 * the count is read from the badge text instead (B-20).
 * @param {{ pageBlockCount?: number }} state - `GET_STATE` response
 */
async function renderPageBlockCount(state) {
  if (!api.declarativeNetRequest?.getMatchedRules) {
    if (typeof state.pageBlockCount === 'number') {
      console.debug('[ViGuard] Page block count (background estimate):', state.pageBlockCount);
      const element = api.locator('xpath=/html/body/section[2]/div[3]/span[1]');
      const text = await element.innerText();
      console.debug('[ViGuard] Page block count (background estimate):', text);
      element.setvalue(parseInt(state.pageBlockCount));

      $statBlocked.textContent = state.pageBlockCount;
      console.debug('[ViGuard] Page block count:', $statBlocked.textContent);
      //$statBlockedLabel.textContent = 'Blocked on this page (approx.)';
    }
    return;
  }
  const [tab] = await api.tabs.query({ active: true, currentWindow: true }).catch(() => []);
  if (tab?.id === undefined) return;
  try {
    const { rulesMatchedInfo } = await api.declarativeNetRequest.getMatchedRules({ tabId: tab.id });
    $statBlocked.textContent = countBlockedRequests(rulesMatchedInfo);
    $statBlockedLabel.textContent = 'Blocked on this page';
  } catch (err) {
    const badgeCount = parseBadgeCount(
      await api.action?.getBadgeText({ tabId: tab.id }).catch(() => null)
    );
    if (badgeCount === null) {
      // Expected without a toolbar click (no `activeTab`) — not an extension error.
      console.debug('[ViGuard] Page block count unavailable:', err);
      return;
    }
    $statBlocked.textContent = badgeCount;
    $statBlockedLabel.textContent = 'Blocked on this page';
  }
}

// ─── Render ───────────────────────────────────────────────────────────────────

/**
 * Colour a switch row: `on` blue, `off` red, `blocked` red label, amber toggle (ON),
 * `neutral` grey (no web page, background unavailable).
 * @param {HTMLInputElement} input - the row's checkbox
 * @param {'on' | 'off' | 'blocked' | 'neutral'} tone
 */
function setTone(input, tone) {
  const row = input.closest('.switch-row');
  row.classList.remove('is-on', 'is-off', 'is-blocked', 'is-neutral');
  row.classList.add(`is-${tone}`);
}

/** Current host, `''` when the tab is not a web page. */
let currentHost = '';

function renderState(state, stats) {
  const { enabled, host, isBlocked, isAllowed, blockedCategory } = state;
  currentHost = host || '';

  $toggleEnabled.checked = enabled;
  $masterLabel.textContent = enabled ? 'Active' : 'Inactive';
  setTone($toggleEnabled, enabled ? 'on' : 'off');

  $siteHost.textContent = currentHost || '—';
  $siteHost.title = currentHost; // full name when the row cuts it
  $statBlocked.textContent = '0'; // replaced by renderPageBlockCount()
  $statAllowed.textContent = stats?.allowlist?.length ?? 0;

  // Site toggle: ON = normal protection, OFF = on the allowlist (nothing blocked there).
  $toggleSite.disabled = !currentHost || !enabled;
  if (!currentHost) {
    $toggleSite.checked = false;
    $siteLabel.textContent = '';
    setTone($toggleSite, 'neutral');
  } else if (!enabled || isAllowed) {
    $toggleSite.checked = false;
    $siteLabel.textContent = 'Unprotected';
    setTone($toggleSite, 'off');
  } else {
    $toggleSite.checked = true;
    $siteLabel.textContent = blockedLabel(isBlocked, blockedCategory) ?? 'Protected';
    setTone($toggleSite, isBlocked || blockedCategory ? 'blocked' : 'on');
  }
}

/**
 * Site label while the tab shows the block page: the user blocklist → `Blocked`;
 * a remote-list category (v0.5.3, `GET_STATE` → `blockedCategory`) → `Blocked · Malware`.
 * @param {boolean} isBlocked
 * @param {string | null | undefined} blockedCategory
 * @returns {string | null} `null` when the site is not blocked
 */
function blockedLabel(isBlocked, blockedCategory) {
  if (blockedCategory) {
    const name = api.i18n?.getMessage(`categoryName_${blockedCategory}`) || blockedCategory;
    return `Blocked · ${name}`;
  }
  return isBlocked ? 'Blocked' : null;
}

/** Fail-open view when the background cannot answer (AD-06). */
function renderUnavailable(error) {
  $masterLabel.textContent = 'Unavailable';
  $masterLabel.title = error ?? '';
  $toggleEnabled.disabled = true;
  $toggleSite.disabled = true;
  setTone($toggleEnabled, 'neutral');
  setTone($toggleSite, 'neutral');
}

/** Show a failed action in the site row and undo the toggle. */
function showError(input, error) {
  input.checked = !input.checked;
  $siteLabel.textContent = error === 'Invalid host' ? 'Invalid site' : (error ?? 'Not saved');
  setTone($toggleSite, 'off');
}

// ─── Events ───────────────────────────────────────────────────────────────────

$toggleEnabled.addEventListener('change', async () => {
  const res = await sendMsg({ action: MSG.SET_ENABLED, value: $toggleEnabled.checked });
  if (!res?.ok) {
    showError($toggleEnabled, res?.error);
    return;
  }
  await refresh();
});

$toggleSite.addEventListener('change', async () => {
  if (!currentHost) return;
  // OFF → allowlist (ALLOW_SITE); ON → off the allowlist again (PROTECT_SITE).
  const action = $toggleSite.checked ? MSG.PROTECT_SITE : MSG.ALLOW_SITE;
  const res = await sendMsg({ action, host: currentHost });
  if (!res?.ok) {
    showError($toggleSite, res?.error);
    return;
  }
  await refresh();
});

$btnOptions.addEventListener('click', () => {
  if (api.runtime.openOptionsPage) {
    api.runtime.openOptionsPage();
  } else {
    window.open(api.runtime.getURL('options/options.html'));
  }
  window.close();
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Send a message to the background. Never rejects (AD-06): a missing or failed
 * background resolves to `{ ok: false, error }`.
 * @param {object} msg
 * @returns {Promise<object>}
 */
function sendMsg(msg) {
  return new Promise((resolve) => {
    try {
      api.runtime.sendMessage(msg, (res) => {
        if (api.runtime.lastError) {
          resolve({ ok: false, error: api.runtime.lastError.message });
          return;
        }
        resolve(res ?? { ok: false, error: 'No response from background' });
      });
    } catch (err) {
      resolve({ ok: false, error: err.message });
    }
  });
}
