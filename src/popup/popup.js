/**
 * @fileoverview Popup controller.
 * Communicates with the background service worker to render
 * current state and dispatch user actions.
 */

import { MSG } from '../shared/constants.js';
import { countBlockedRequests } from '../shared/dynamic-rules.js';

const api = typeof browser !== 'undefined' ? browser : chrome;

// ─── DOM refs ─────────────────────────────────────────────────────────────────

const $toggleEnabled = /** @type {HTMLInputElement} */ (document.getElementById('toggle-enabled'));
const $statusDot     = document.getElementById('status-dot');
const $statusText    = document.getElementById('status-text');
const $siteHost      = document.getElementById('site-host');
const $btnAllow      = document.getElementById('btn-allow');
const $btnBlock      = document.getElementById('btn-block');
const $statBlocked   = document.getElementById('stat-blocked');
const $statBlockedLabel = document.getElementById('stat-blocked-label');
const $statAllowed   = document.getElementById('stat-allowed');
const $btnOptions    = document.getElementById('btn-options');
const $footerVer     = document.getElementById('footer-version');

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
  await renderPageBlockCount(state);
}

/**
 * MV3 (B-09, AD-05): requests blocked on the current tab, from the browser's
 * rule matches — `activeTab` is granted by the toolbar click, so no
 * `declarativeNetRequestFeedback` is needed. Firefox has no `getMatchedRules`:
 * it shows the background's estimate (`pageBlockCount`, `request-counter.js`).
 * @param {{ pageBlockCount?: number }} state - `GET_STATE` response
 */
async function renderPageBlockCount(state) {
  if (!api.declarativeNetRequest?.getMatchedRules) {
    if (typeof state.pageBlockCount === 'number') {
      $statBlocked.textContent = state.pageBlockCount;
      $statBlockedLabel.textContent = 'Blocked on this page (approx.)';
    }
    return;
  }
  try {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) return;
    const { rulesMatchedInfo } = await api.declarativeNetRequest.getMatchedRules({ tabId: tab.id });
    $statBlocked.textContent = countBlockedRequests(rulesMatchedInfo);
    $statBlockedLabel.textContent = 'Blocked on this page';
  } catch (err) {
    console.warn('[VI Safety] Page block count unavailable:', err);
  }
}

// ─── Render ───────────────────────────────────────────────────────────────────

function renderState(state, stats) {
  const { enabled, host, isBlocked, isAllowed } = state;

  $toggleEnabled.checked = enabled;
  $siteHost.textContent  = host || '—';
  $statBlocked.textContent = '0'; // replaced by renderPageBlockCount()
  $statAllowed.textContent = (stats?.allowlist?.length ?? 0);

  $statusDot.className = 'status-dot';
  if (!enabled) {
    $statusDot.classList.add('disabled');
    $statusText.textContent = 'Disabled';
  } else if (isBlocked) {
    $statusDot.classList.add('blocked');
    $statusText.textContent = 'Site Blocked';
  } else {
    $statusDot.classList.add('active');
    $statusText.textContent = isAllowed ? 'Allowed (manual)' : 'Protected';
  }

  $btnAllow.disabled = !host || isAllowed;
  $btnBlock.disabled = !host || isBlocked;
}

/** Fail-open view when the background cannot answer (AD-06). */
function renderUnavailable(error) {
  $statusDot.className = 'status-dot disabled';
  $statusText.textContent = 'Unavailable';
  $statusText.title = error ?? '';
  $toggleEnabled.disabled = true;
  $btnAllow.disabled = true;
  $btnBlock.disabled = true;
}

// ─── Events ───────────────────────────────────────────────────────────────────

$toggleEnabled.addEventListener('change', async () => {
  const res = await sendMsg({ action: MSG.SET_ENABLED, value: $toggleEnabled.checked });
  if (!res?.ok) {
    $toggleEnabled.checked = !$toggleEnabled.checked;
    $statusText.textContent = res?.error ?? 'Not saved';
    return;
  }
  await refresh();
});

$btnAllow.addEventListener('click', async () => {
  const host = $siteHost.textContent;
  if (!host || host === '—') return;
  const res = await sendMsg({ action: MSG.ALLOW_SITE, host });
  if (!res?.ok) {
    $statusText.textContent = res?.error === 'Invalid host' ? 'Invalid site' : (res?.error ?? 'Not saved');
    return;
  }
  await refresh();
});

$btnBlock.addEventListener('click', async () => {
  const host = $siteHost.textContent;
  if (!host || host === '—') return;
  const res = await sendMsg({ action: MSG.BLOCK_SITE, host });
  if (!res?.ok) {
    $statusText.textContent = res?.error === 'Invalid host' ? 'Invalid site' : (res?.error ?? 'Not saved');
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
