/**
 * @fileoverview Options page controller.
 */

import { STORAGE_KEYS, CATEGORIES, DEFAULTS, MSG } from '../shared/constants.js';
import { getSettingsOrThrow, updateSettings } from '../shared/storage.js';
import {
  removeFromList,
  normaliseHost,
  allowHost,
  blockHost,
  coveringEntry,
} from '../shared/rules.js';

const api = typeof browser !== 'undefined' ? browser : chrome;

// ─── DOM refs ─────────────────────────────────────────────────────────────────

const $enabled = /** @type {HTMLInputElement} */ (document.getElementById('opt-enabled'));
const $warnings = /** @type {HTMLInputElement} */ (document.getElementById('opt-warnings'));
const $categoriesList = document.getElementById('categories-list');
const $allowInput = /** @type {HTMLInputElement} */ (document.getElementById('allowlist-input'));
const $allowAdd = document.getElementById('allowlist-add');
const $allowItems = document.getElementById('allowlist-items');
const $blockInput = /** @type {HTMLInputElement} */ (document.getElementById('blocklist-input'));
const $blockAdd = document.getElementById('blocklist-add');
const $blockItems = document.getElementById('blocklist-items');
const $saveStatus = document.getElementById('save-status');
const $btnReset = document.getElementById('btn-reset');

// Category display labels
const CATEGORY_LABELS = {
  [CATEGORIES.MALWARE]: { label: 'Malware', desc: 'Harmful software distribution' },
  [CATEGORIES.PHISHING]: { label: 'Phishing', desc: 'Credential theft attempts' },
  [CATEGORIES.ADULT]: { label: 'Adult', desc: 'Explicit content' },
  [CATEGORIES.GAMBLING]: { label: 'Gambling', desc: 'Online gambling sites' },
  [CATEGORIES.VIOLENCE]: { label: 'Violence', desc: 'Graphic violent content' },
};

let _settings = null;

// ─── Init ─────────────────────────────────────────────────────────────────────

(async () => {
  try {
    _settings = await getSettingsOrThrow();
    render(_settings);
    bindEvents();
  } catch (err) {
    console.error('[ViGuard] Options failed to load:', err);
    $saveStatus.textContent = 'Settings could not be loaded — reopen this page.';
  }
})();

// ─── Render ───────────────────────────────────────────────────────────────────

function render(s) {
  $enabled.checked = s[STORAGE_KEYS.ENABLED];
  $warnings.checked = s[STORAGE_KEYS.SHOW_WARNINGS];

  // Categories
  const cats = s[STORAGE_KEYS.CATEGORIES];
  $categoriesList.replaceChildren(
    ...Object.entries(CATEGORY_LABELS).map(([id, { label, desc }]) =>
      createCategoryRow(id, label, desc, cats[id])
    )
  );

  renderList($allowItems, s[STORAGE_KEYS.ALLOWLIST], 'allowlist');
  renderList($blockItems, s[STORAGE_KEYS.BLOCKLIST], 'blocklist');
}

/**
 * One category toggle row, built with DOM calls (no `innerHTML` — AMO review).
 * @param {string} id - category id, stored in `data-cat`
 * @param {string} label
 * @param {string} desc
 * @param {boolean} checked
 * @returns {HTMLLabelElement}
 */
function createCategoryRow(id, label, desc, checked) {
  const labelText = document.createElement('span');
  labelText.className = 'category-label';
  labelText.textContent = label;
  const descText = document.createElement('span');
  descText.className = 'category-desc';
  descText.textContent = desc;
  const info = document.createElement('div');
  info.className = 'category-info';
  info.append(labelText, descText);

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.dataset.cat = id;
  input.checked = Boolean(checked);
  const thumb = document.createElement('span');
  thumb.className = 'toggle-thumb';
  const track = document.createElement('span');
  track.className = 'toggle-track';
  track.append(thumb);
  const toggle = document.createElement('label');
  toggle.className = 'toggle';
  toggle.append(input, track);

  const row = document.createElement('label');
  row.className = 'category-row';
  row.append(info, toggle);
  return row;
}

function renderList(container, list, type) {
  container.replaceChildren();
  if (!list.length) {
    const li = document.createElement('li');
    li.className = 'domain-list-empty';
    li.textContent = 'No entries yet.';
    container.appendChild(li);
    return;
  }
  list.forEach((host) => {
    const li = document.createElement('li');
    li.className = 'domain-list-item';
    const name = document.createElement('span');
    name.className = 'domain-name';
    name.textContent = host;
    const btn = document.createElement('button');
    btn.className = 'btn-remove';
    btn.dataset.host = host;
    btn.dataset.type = type;
    btn.setAttribute('aria-label', `Remove ${host}`);
    btn.textContent = '✕';
    li.append(name, btn);
    container.appendChild(li);
  });
}

// ─── Events ───────────────────────────────────────────────────────────────────

function bindEvents() {
  $enabled.addEventListener('change', () => {
    const enabled = $enabled.checked;
    save(() => ({ [STORAGE_KEYS.ENABLED]: enabled }));
  });
  $warnings.addEventListener('change', () => {
    const showWarnings = $warnings.checked;
    save(() => ({ [STORAGE_KEYS.SHOW_WARNINGS]: showWarnings }));
  });

  $categoriesList.addEventListener('change', (e) => {
    const input = /** @type {HTMLInputElement} */ (e.target);
    const { checked } = input;
    const cat = input.dataset.cat;
    if (!cat) return;
    save((stored) => ({
      [STORAGE_KEYS.CATEGORIES]: { ...stored[STORAGE_KEYS.CATEGORIES], [cat]: checked },
    }));
  });

  $allowAdd.addEventListener('click', () => addEntry('allowlist'));
  $allowInput.addEventListener('keydown', (e) => e.key === 'Enter' && addEntry('allowlist'));
  $blockAdd.addEventListener('click', () => addEntry('blocklist'));
  $blockInput.addEventListener('keydown', (e) => e.key === 'Enter' && addEntry('blocklist'));

  document.addEventListener('click', (e) => {
    const btn = /** @type {HTMLElement} */ (e.target);
    if (!btn.matches('.btn-remove')) return;
    removeEntry(btn.dataset.host, btn.dataset.type);
  });

  $btnReset.addEventListener('click', async () => {
    if (!window.confirm('Reset all settings to defaults?')) return;
    try {
      await updateSettings(DEFAULTS);
    } catch (err) {
      flash(err.message);
      return;
    }
    _settings = { ...DEFAULTS };
    render(_settings);
    flash('Reset to defaults.');
  });
}

async function addEntry(type) {
  const input = type === 'allowlist' ? $allowInput : $blockInput;
  const raw = input.value.trim();
  if (!raw) return;
  const host = normaliseHost(raw);
  if (!host) {
    flash('Invalid site — enter one domain, e.g. example.com');
    return;
  }
  const update = type === 'allowlist' ? allowHost : blockHost;
  const key = type === 'allowlist' ? STORAGE_KEYS.ALLOWLIST : STORAGE_KEYS.BLOCKLIST;
  let covering = null;
  let allowedBy = null;
  const saved = await save((stored) => {
    covering = coveringEntry(host, stored[key]);
    const { allowlist, blocklist } = update(
      host,
      stored[STORAGE_KEYS.ALLOWLIST],
      stored[STORAGE_KEYS.BLOCKLIST]
    );
    if (type === 'blocklist') allowedBy = coveringEntry(host, allowlist);
    return { [STORAGE_KEYS.ALLOWLIST]: allowlist, [STORAGE_KEYS.BLOCKLIST]: blocklist };
  });
  if (!saved) return;
  input.value = '';
  if (allowedBy) {
    // B-33: the allowlist wins (AD-09).
    flash(`Still opens — ${allowedBy} is on the allowlist`);
  } else if (covering) {
    // B-02: nothing was added.
    flash(
      normaliseHost(covering) === host ? 'Already on the list' : `Already covered by ${covering}`
    );
  }
}

async function removeEntry(host, type) {
  const key = type === 'allowlist' ? STORAGE_KEYS.ALLOWLIST : STORAGE_KEYS.BLOCKLIST;
  await save((stored) => ({ [key]: removeFromList(host, stored[key]) }));
}

/**
 * Persist a change; the page state changes only after a successful write. The change is
 * computed from freshly read settings — the popup or a synced device may have changed
 * them since this page was opened (B-26).
 * @param {(stored: object) => object} change - stored settings → partial update
 * @returns {Promise<boolean>} `true` when saved
 */
async function save(change) {
  let updated;
  try {
    const stored = await getSettingsOrThrow();
    const partial = change(stored);
    await updateSettings(partial);
    updated = { ...stored, ...partial };
  } catch (err) {
    render(_settings); // revert toggles to the stored state
    flash(err.message);
    return false;
  }
  _settings = updated;
  render(_settings);
  flash('Saved ✓');
  return true;
}

function flash(msg) {
  $saveStatus.textContent = msg;
  setTimeout(() => ($saveStatus.textContent = ''), 2000);
}
