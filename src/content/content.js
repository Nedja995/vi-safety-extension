/**
 * @fileoverview Content script — runs at document_start in all frames.
 * Injects a safety overlay when the background signals a blocked page,
 * and performs lightweight DOM-level keyword scanning.
 */

import { MSG } from '../shared/constants.js';
import { shouldShowOverlay } from '../shared/rules.js';

const OVERLAY_ID = 'vi-safety-overlay';

// ─── Init ─────────────────────────────────────────────────────────────────────

(async () => {
  // Only act on top-level frame
  if (window.self !== window.top) return;

  // Element hiding (AD-12): the background inserts the stylesheet; nothing to wait for.
  sendMessage({ action: MSG.INJECT_COSMETIC }).catch(() => {});

  let response;
  try {
    response = await sendMessage({ action: MSG.GET_STATE });
  } catch {
    return; // Extension context invalidated or not ready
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

  const overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.setAttribute('role', 'alertdialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Site blocked by VI Safety');
  overlay.innerHTML = `
    <div class="vi-overlay-card">
      <div class="vi-overlay-icon" aria-hidden="true">🛡️</div>
      <h1 class="vi-overlay-title">Site Blocked</h1>
      <p class="vi-overlay-host">${escapeHtml(host)}</p>
      <p class="vi-overlay-desc">
        This site has been blocked by <strong>VI Safety</strong>.
      </p>
      <div class="vi-overlay-actions">
        <button id="vi-btn-back" class="vi-btn vi-btn-primary">Go Back</button>
        <button id="vi-btn-allow" class="vi-btn vi-btn-secondary">Allow This Site</button>
      </div>
    </div>
  `;

  // Prevent the page from rendering beneath overlay
  document.documentElement.style.overflow = 'hidden';
  // B-06: at document_start <body> may not exist yet; <html> always does.
  document.documentElement.append(overlay);

  document.getElementById('vi-btn-back')?.addEventListener('click', () => history.back());
  document.getElementById('vi-btn-allow')?.addEventListener('click', async () => {
    await sendMessage({ action: MSG.ALLOW_SITE, host });
    overlay.remove();
    document.documentElement.style.overflow = '';
    location.reload();
  });
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  );
}
