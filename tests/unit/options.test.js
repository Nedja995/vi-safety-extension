/**
 * @fileoverview Unit tests — options.js saves (mocked chrome, minimal DOM stub)
 * Run: npm test
 */

import { jest } from '@jest/globals';
import { DEFAULTS, STORAGE_KEYS } from '../../src/shared/constants.js';

// options.js reads the DOM and storage at module evaluation — both stubs must
// exist before the dynamic import below.
const mockStore = structuredClone(DEFAULTS);

/** Element stub: keeps its listeners so a test can fire them. */
const createStubElement = () => {
  const listeners = {};
  return {
    listeners,
    dataset: {},
    value: '',
    addEventListener: (type, listener) => (listeners[type] = listener),
    append: () => {},
    appendChild: () => {},
    replaceChildren: () => {},
    setAttribute: () => {},
  };
};
const elements = {};
const documentListeners = {};

globalThis.document = {
  getElementById: (id) => (elements[id] ??= createStubElement()),
  createElement: createStubElement,
  addEventListener: (type, listener) => (documentListeners[type] = listener),
};
globalThis.chrome = {
  storage: {
    sync: {
      get: jest.fn(async () => structuredClone(mockStore)),
      set: jest.fn(async (items) => Object.assign(mockStore, structuredClone(items))),
    },
  },
};
jest.spyOn(globalThis, 'setTimeout').mockImplementation(() => 0); // flash() timer

/** Let the pending storage calls finish. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

await import('../../src/options/options.js');
await settle();

beforeEach(() => {
  Object.assign(mockStore, structuredClone(DEFAULTS));
  jest.clearAllMocks();
});

// Options stays open while the popup or a synced device changes the settings.
describe('B-26: a save keeps changes made elsewhere while Options is open', () => {
  test('B-26: adding an entry keeps a site allowed from the popup', async () => {
    mockStore[STORAGE_KEYS.ALLOWLIST] = ['from-popup.example'];
    elements['blocklist-input'].value = 'bad.example';
    elements['blocklist-add'].listeners.click();
    await settle();
    expect(mockStore[STORAGE_KEYS.ALLOWLIST]).toEqual(['from-popup.example']);
    expect(mockStore[STORAGE_KEYS.BLOCKLIST]).toEqual(['bad.example']);
  });

  test('B-26: removing an entry keeps the other new entries', async () => {
    mockStore[STORAGE_KEYS.ALLOWLIST] = ['old.example', 'from-popup.example'];
    const target = {
      matches: () => true,
      dataset: { host: 'old.example', type: 'allowlist' },
    };
    documentListeners.click({ target });
    await settle();
    expect(mockStore[STORAGE_KEYS.ALLOWLIST]).toEqual(['from-popup.example']);
  });

  test('B-26: a category toggle keeps the other categories', async () => {
    mockStore[STORAGE_KEYS.CATEGORIES] = { malware: true, phishing: false };
    const target = { dataset: { cat: 'malware' }, checked: false };
    elements['categories-list'].listeners.change({ target });
    await settle();
    expect(mockStore[STORAGE_KEYS.CATEGORIES]).toEqual({ malware: false, phishing: false });
  });
});

test('B-28: a failed read saves nothing', async () => {
  mockStore[STORAGE_KEYS.ALLOWLIST] = ['keep.example'];
  chrome.storage.sync.get.mockRejectedValueOnce(new Error('sync unavailable'));
  elements['allowlist-input'].value = 'new.example';
  elements['allowlist-add'].listeners.click();
  await settle();
  expect(chrome.storage.sync.set).not.toHaveBeenCalled();
  expect(mockStore[STORAGE_KEYS.ALLOWLIST]).toEqual(['keep.example']);
});

describe('B-02: adding a site that the list already covers', () => {
  const add = async (type, host) => {
    elements[`${type}-input`].value = host;
    elements[`${type}-add`].listeners.click();
    await settle();
    return elements['save-status'].textContent;
  };

  test('a subdomain names the covering entry instead of "Saved"', async () => {
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['example.com'];
    expect(await add('blocklist', 'sub.example.com')).toBe('Already covered by example.com');
    expect(mockStore[STORAGE_KEYS.BLOCKLIST]).toEqual(['example.com']);
  });

  test('the same site again → already on the list', async () => {
    mockStore[STORAGE_KEYS.ALLOWLIST] = ['example.com'];
    expect(await add('allowlist', 'www.example.com')).toBe('Already on the list');
  });

  test('a covered site still leaves the other list (B-01)', async () => {
    mockStore[STORAGE_KEYS.ALLOWLIST] = ['example.com'];
    mockStore[STORAGE_KEYS.BLOCKLIST] = ['sub.example.com'];
    expect(await add('allowlist', 'sub.example.com')).toBe('Already covered by example.com');
    expect(mockStore[STORAGE_KEYS.BLOCKLIST]).toEqual([]);
  });

  test('a new site → Saved', async () => {
    expect(await add('blocklist', 'new.example')).toBe('Saved ✓');
  });
});

test('B-33: blocking a subdomain of an allowlisted site says that the allowlist wins', async () => {
  mockStore[STORAGE_KEYS.ALLOWLIST] = ['example.com'];
  elements['blocklist-input'].value = 'sub.example.com';
  elements['blocklist-add'].listeners.click();
  await settle();
  expect(elements['save-status'].textContent).toBe('Still opens — example.com is on the allowlist');
  expect(mockStore[STORAGE_KEYS.BLOCKLIST]).toEqual(['sub.example.com']);
});
