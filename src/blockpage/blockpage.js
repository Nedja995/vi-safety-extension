/**
 * @fileoverview Block page (AD-10) — MV3 `declarativeNetRequest` redirect target
 * for a blocklisted page. The original URL arrives in the fragment (`#<url>`).
 */

import { MSG } from '../shared/constants.js';
import { parseBlockedUrl } from '../shared/rules.js';

const api = typeof browser !== 'undefined' ? browser : chrome;

const $host = document.getElementById('blocked-host');
const $btnBack = /** @type {HTMLButtonElement} */ (document.getElementById('btn-back'));
const $btnAllow = /** @type {HTMLButtonElement} */ (document.getElementById('btn-allow'));
const $error = document.getElementById('error');

/** @type {{ url: string, host: string } | null} */
let blocked = null;

/** Read the fragment and redraw — also on `hashchange`, which does not reload the page. */
function render() {
  blocked = parseBlockedUrl(location.hash);
  $host.textContent = blocked?.host ?? 'Unknown site';
  $btnAllow.disabled = !blocked;
  $error.textContent = '';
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
