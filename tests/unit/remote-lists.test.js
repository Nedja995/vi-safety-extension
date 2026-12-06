/**
 * @fileoverview Unit tests — remote-lists.js (AD-14), real WebCrypto signatures
 * Run: npm test
 */

import { jest } from '@jest/globals';
import { webcrypto } from 'node:crypto';
import {
  isValidDomain,
  verifyEnvelope,
  parsePayload,
  isStale,
  refreshRemoteLists,
} from '../../src/shared/remote-lists.js';
import { REMOTE_LISTS_URL, REMOTE_LIST_CATEGORIES } from '../../src/shared/constants.js';

const { subtle } = webcrypto;
const ALGORITHM = { name: 'ECDSA', namedCurve: 'P-256' };

/** Key pair as `vi-safety-lists` `npm run keygen` makes it. */
async function keyPair() {
  const { privateKey, publicKey } = await subtle.generateKey(ALGORITHM, true, ['sign', 'verify']);
  return { privateKey, publicJwk: await subtle.exportKey('jwk', publicKey) };
}

/** Envelope signed like `vi-safety-lists` `scripts/build.mjs` (IEEE P1363, base64). */
async function signedEnvelope(privateKey, payloadObject) {
  const payload = JSON.stringify(payloadObject);
  const signature = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    new TextEncoder().encode(payload)
  );
  return JSON.stringify({ payload, signature: Buffer.from(signature).toString('base64') });
}

const { privateKey, publicJwk } = await keyPair();
const other = await keyPair();
const LISTS = { malware: ['mal.example'], phishing: ['phish.example'] };

describe('isValidDomain', () => {
  test.each(['a.com', 'sub.a-b.example', 'xn--80ak6aa92e.com', 'x.pages.dev', 'a.0xyz'])(
    'accepts %s',
    (d) => expect(isValidDomain(d)).toBe(true)
  );
  test.each([
    'localhost',
    '1.2.3.4',
    'A.com',
    '-a.com',
    'a-.com',
    'a..com',
    'a com.com',
    '*.a.com',
    `${'a'.repeat(64)}.com`,
    `${'a.'.repeat(127)}com`,
    '',
    42,
    null,
  ])('rejects %p', (d) => expect(isValidDomain(d)).toBe(false));
});

// B-18: the URL standard reads a last label of digits or `0x<hex>` as IPv4 — Firefox rejects the whole rule update.
describe('B-18: hosts that end in a number', () => {
  test.each(['178.17.58.0x31', 'a.0x', 'a.0xff', 'a.0X1'])('B-18: rejects %s', (d) =>
    expect(isValidDomain(d.toLowerCase())).toBe(false)
  );
});

describe('verifyEnvelope', () => {
  test('returns the payload of a correctly signed envelope', async () => {
    const text = await signedEnvelope(privateKey, { version: 1, categories: LISTS });
    expect(JSON.parse(await verifyEnvelope(text, publicJwk, subtle)).categories).toEqual(LISTS);
  });

  test('rejects a tampered payload', async () => {
    const envelope = JSON.parse(
      await signedEnvelope(privateKey, { version: 1, categories: LISTS })
    );
    envelope.payload = envelope.payload.replace('mal.example', 'good.example');
    await expect(verifyEnvelope(JSON.stringify(envelope), publicJwk, subtle)).rejects.toThrow(
      'invalid signature'
    );
  });

  test('rejects a list signed with another key', async () => {
    const text = await signedEnvelope(other.privateKey, { version: 1, categories: LISTS });
    await expect(verifyEnvelope(text, publicJwk, subtle)).rejects.toThrow('invalid signature');
  });

  test.each([
    ['not JSON', '<html>'],
    ['no signature', JSON.stringify({ payload: '{}' })],
    ['payload not a string', JSON.stringify({ payload: {}, signature: 'AA==' })],
  ])('rejects %s', async (_case, text) => {
    await expect(verifyEnvelope(text, publicJwk, subtle)).rejects.toThrow();
  });
});

describe('parsePayload', () => {
  test('keeps the requested categories and drops invalid domains', () => {
    const text = JSON.stringify({
      version: 7,
      categories: { malware: ['mal.example', 'bad entry', '1.2.3.4'], adult: ['x.example'] },
    });
    expect(parsePayload(text, REMOTE_LIST_CATEGORIES)).toEqual({
      version: 7,
      categories: { malware: ['mal.example'], phishing: [] },
    });
  });

  test.each([
    ['no version', { categories: {} }],
    ['version 0', { version: 0, categories: {} }],
    ['version not an integer', { version: '7', categories: {} }],
    ['no categories', { version: 7 }],
    ['categories null', { version: 7, categories: null }],
  ])('rejects %s', (_case, payload) => {
    expect(() => parsePayload(JSON.stringify(payload), REMOTE_LIST_CATEGORIES)).toThrow();
  });
});

describe('isStale', () => {
  const HOUR = 3_600_000;
  test.each([
    ['never checked', undefined, true],
    ['checked 11 h ago', 11 * HOUR, false],
    ['checked 12 h ago', 12 * HOUR, true],
  ])('%s', (_case, age, stale) => {
    const now = 100 * HOUR;
    expect(isStale(age === undefined ? undefined : now - age, now, 720)).toBe(stale);
  });
});

describe('refreshRemoteLists', () => {
  const response = (status, body = '', etag) => ({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(etag ? { ETag: etag } : {}),
    text: async () => body,
  });
  const deps = (fetchFn) => ({
    fetchFn,
    subtle,
    publicKey: publicJwk,
    categoryIds: REMOTE_LIST_CATEGORIES,
  });
  const stored = { version: 5, etag: '"e1"', categories: LISTS };

  test('first download: plain GET, no credentials, no query; returns the new record', async () => {
    const body = await signedEnvelope(privateKey, { version: 5, categories: LISTS });
    const fetchFn = jest.fn(async () => response(200, body, '"e1"'));
    expect(await refreshRemoteLists(undefined, deps(fetchFn))).toEqual({
      record: stored,
      changed: true,
    });
    expect(fetchFn).toHaveBeenCalledWith(REMOTE_LISTS_URL, {
      credentials: 'omit',
      cache: 'no-store',
      headers: {},
    });
    expect(new URL(REMOTE_LISTS_URL).search).toBe('');
  });

  test('a 304 keeps the stored record', async () => {
    const fetchFn = jest.fn(async () => response(304));
    expect(await refreshRemoteLists(stored, deps(fetchFn))).toEqual({
      record: stored,
      changed: false,
    });
    expect(fetchFn.mock.calls[0][1].headers).toEqual({ 'If-None-Match': '"e1"' });
  });

  test('a higher version replaces the record', async () => {
    const body = await signedEnvelope(privateKey, {
      version: 6,
      categories: { malware: ['n.example'] },
    });
    const result = await refreshRemoteLists(
      stored,
      deps(async () => response(200, body, '"e2"'))
    );
    expect(result).toEqual({
      record: { version: 6, etag: '"e2"', categories: { malware: ['n.example'], phishing: [] } },
      changed: true,
    });
  });

  test.each([5, 4])('version %i (not higher) keeps the stored record', async (version) => {
    const body = await signedEnvelope(privateKey, { version, categories: {} });
    expect(
      await refreshRemoteLists(
        stored,
        deps(async () => response(200, body))
      )
    ).toEqual({
      record: stored,
      changed: false,
    });
  });

  test('a response without ETag stores no ETag', async () => {
    const body = await signedEnvelope(privateKey, { version: 5, categories: LISTS });
    const { record } = await refreshRemoteLists(
      undefined,
      deps(async () => response(200, body))
    );
    expect(record.etag).toBeUndefined();
  });

  test.each([
    ['an HTTP error', async () => response(503)],
    ['a 304 without a stored list', async () => response(304)],
    ['a network error', async () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('throws on %s', async (_case, fetchFn) => {
    await expect(refreshRemoteLists(undefined, deps(fetchFn))).rejects.toThrow();
  });

  test('throws on a forged list', async () => {
    const body = await signedEnvelope(other.privateKey, { version: 9, categories: LISTS });
    await expect(
      refreshRemoteLists(
        stored,
        deps(async () => response(200, body))
      )
    ).rejects.toThrow('invalid signature');
  });
});
