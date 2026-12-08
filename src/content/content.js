/**
 * @fileoverview Content script — runs at document_start in all frames.
 * Injects a safety overlay when the background signals a blocked page,
 * and performs lightweight DOM-level keyword scanning.
 */

import { MSG } from '../shared/constants.js';
import { shouldShowOverlay } from '../shared/rules.js';
import { retryAsync } from '../shared/retry.js';

const OVERLAY_ID = 'vi-safety-overlay';

/** B-24: a cold Safari worker needs ~1 s to load the category lists before it answers. */
const GET_STATE_RETRY = { attempts: 4, delayMs: 500 };

// ─── Init ─────────────────────────────────────────────────────────────────────

(async () => {
  // Only act on top-level frame
  if (window.self !== window.top) return;

  // Element hiding (AD-12): the background inserts the stylesheet; nothing to wait for.
  sendMessage({ action: MSG.INJECT_COSMETIC }).catch(() => {});

  let response;
  try {
    response = await retryAsync(() => sendMessage({ action: MSG.GET_STATE }), GET_STATE_RETRY);
  } catch {
    return; // Fail open (AD-06): context invalidated, or the worker never answered
  }

  // B-22: a page in a category list while the browser rejects the category rules.
  if (response?.redirect) {
    location.replace(response.redirect);
    return;
  }
  if (shouldShowOverlay(response)) showBlockOverlay(response.host);
})();

// ─── Messaging ────────────────────────────────────────────────────────────────

function sendMessage(msg) {
  return new Promise((resolve, reject) => {
    const api = typeof browser !== 'undefined' ? browser : chrome;
    api.runtime.sendMessage(msg, (res) => {
      if (api.runtime.lastError) return reject(api.runtime.lastError);
      resolve(res);
    });
  });
}

// ─── Block Overlay ────────────────────────────────────────────────────────────

function showBlockOverlay(host) {
  if (document.getElementById(OVERLAY_ID)) return;

  const overlay = createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.setAttribute('role', 'alertdialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Site blocked by VI Safety');

  const icon = createElement('div', 'vi-overlay-icon', '🛡️');
  icon.setAttribute('aria-hidden', 'true');
  const desc = createElement('p', 'vi-overlay-desc', 'This site has been blocked by ');
  desc.append(createElement('strong', '', 'VI Safety'), '.');
  const btnBack = createElement('button', 'vi-btn vi-btn-primary', 'Go Back');
  const btnAllow = createElement('button', 'vi-btn vi-btn-secondary', 'Allow This Site');
  const actions = createElement('div', 'vi-overlay-actions');
  actions.append(btnBack, btnAllow);
  const card = createElement('div', 'vi-overlay-card');
  card.append(
    icon,
    createElement('h1', 'vi-overlay-title', 'Site Blocked'),
    createElement('p', 'vi-overlay-host', host), // textContent — no HTML escaping needed
    desc,
    actions
  );
  overlay.append(card);

  // Prevent the page from rendering beneath overlay
  document.documentElement.style.overflow = 'hidden';
  // B-06: at document_start <body> may not exist yet; <html> always does.
  document.documentElement.append(overlay);

  btnBack.addEventListener('click', () => history.back());
  btnAllow.addEventListener('click', async () => {
    await sendMessage({ action: MSG.ALLOW_SITE, host });
    overlay.remove();
    document.documentElement.style.overflow = '';
    location.reload();
  });
}

/**
 * Create an element without `innerHTML` — page text never becomes markup.
 * @param {string} tag
 * @param {string} [className]
 * @param {string} [text]
 * @returns {HTMLElement}
 */
function createElement(tag, className = '', text = '') {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}
