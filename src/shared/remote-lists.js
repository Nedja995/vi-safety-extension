/**
 * @fileoverview Signed remote lists (AD-14): fetch, verify and parse `lists.json`.
 * `fetch` and `crypto.subtle` are passed in — no browser API calls, no DOM. Call
 * from the background only. Any failure throws; the caller keeps the stored list (AD-06).
 */

import { REMOTE_LISTS_URL } from './constants.js';

const KEY_ALGORITHM = { name: 'ECDSA', namedCurve: 'P-256' };
const SIGN_ALGORITHM = { name: 'ECDSA', hash: 'SHA-256' };
/** One DNS label: 1–63 letters / digits / hyphens, no hyphen at either end. */
const LABEL_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const MAX_DOMAIN_LENGTH = 253;
/** URL standard "ends in a number": a last label of digits or `0x<hex>` makes the host IPv4 (B-18). */
const NUMERIC_LABEL_PATTERN = /^(?:\d+|0x[0-9a-f]*)$/;

/**
 * A lowercase domain name `requestDomains` accepts: two or more labels, no IP literal —
 * also none the URL standard parses as IPv4 (`a.0x1f`), which Firefox rejects (B-18).
 * @param {unknown} domain
 * @returns {boolean}
 */
export function isValidDomain(domain) {
  if (typeof domain !== 'string' || domain.length > MAX_DOMAIN_LENGTH) return false;
  const labels = domain.split('.');
  return (
    labels.length >= 2 &&
    labels.every((label) => LABEL_PATTERN.test(label)) &&
    !NUMERIC_LABEL_PATTERN.test(labels[labels.length - 1])
  );
}

/**
 * Verify the envelope `{ payload, signature }` and return the signed payload text.
 * @param {string} text - response body
 * @param {JsonWebKey} publicKey - ECDSA P-256 public JWK
 * @param {SubtleCrypto} subtle
 * @returns {Promise<string>} the payload JSON text
 * @throws {Error} malformed envelope or invalid signature
 */
export async function verifyEnvelope(text, publicKey, subtle) {
  const { payload, signature } = JSON.parse(text);
  if (typeof payload !== 'string' || typeof signature !== 'string') {
    throw new Error('remote lists: malformed envelope');
  }
  const key = await subtle.importKey('jwk', publicKey, KEY_ALGORITHM, false, ['verify']);
  const signatureBytes = Uint8Array.from(atob(signature), (char) => char.charCodeAt(0));
  const valid = await subtle.verify(
    SIGN_ALGORITHM,
    key,
    signatureBytes,
    new TextEncoder().encode(payload)
  );
  if (!valid) throw new Error('remote lists: invalid signature');
  return payload;
}

/**
 * Parse a verified payload. Unknown categories are ignored; invalid domains are dropped.
 * @param {string} payloadText
 * @param {readonly string[]} categoryIds - categories to keep
 * @returns {{ version: number, categories: Record<string, string[]> }}
 * @throws {Error} malformed payload
 */
export function parsePayload(payloadText, categoryIds) {
  const payload = JSON.parse(payloadText);
  if (!Number.isSafeInteger(payload?.version) || payload.version <= 0) {
    throw new Error('remote lists: invalid version');
  }
  if (typeof payload.categories !== 'object' || payload.categories === null) {
    throw new Error('remote lists: invalid categories');
  }
  const categories = {};
  for (const id of categoryIds) {
    const domains = payload.categories[id];
    categories[id] = Array.isArray(domains) ? domains.filter(isValidDomain) : [];
  }
  return { version: payload.version, categories };
}

/**
 * Whether the lists are due for a check.
 * @param {number | undefined} checkedAt - ms of the last successful check
 * @param {number} now - ms
 * @param {number} periodMinutes
 * @returns {boolean}
 */
export function isStale(checkedAt, now, periodMinutes) {
  return !Number.isFinite(checkedAt) || now - checkedAt >= periodMinutes * 60_000;
}

/**
 * Check for a newer list: conditional GET without credentials, cookies or query
 * parameters (AD-06) — the request carries nothing about the user's browsing.
 * @param {{ version: number, etag?: string, categories: Record<string, string[]> } | undefined} stored
 * @param {{
 *   fetchFn: typeof fetch,
 *   subtle: SubtleCrypto,
 *   publicKey: JsonWebKey,
 *   categoryIds: readonly string[],
 * }} deps
 * @returns {Promise<{ record: object, changed: boolean }>} `changed` = a newer list was accepted
 * @throws {Error} network error, HTTP error, invalid signature or payload
 */
export async function refreshRemoteLists(stored, { fetchFn, subtle, publicKey, categoryIds }) {
  const headers = stored?.etag ? { 'If-None-Match': stored.etag } : {};
  // `no-store`: the browser passes a 304 through instead of answering from its HTTP cache.
  const response = await fetchFn(REMOTE_LISTS_URL, {
    credentials: 'omit',
    cache: 'no-store',
    headers,
  });
  if (response.status === 304 && stored) return { record: stored, changed: false };
  if (!response.ok) throw new Error(`remote lists: HTTP ${response.status}`);
  const payload = await verifyEnvelope(await response.text(), publicKey, subtle);
  const { version, categories } = parsePayload(payload, categoryIds);
  if (stored && version <= stored.version) return { record: stored, changed: false };
  const etag = response.headers.get('ETag') ?? undefined;
  return { record: { version, etag, categories }, changed: true };
}
