import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseEntitlementCheck } from './contract.ts';
import { fetchServerEntitlement } from './server-client.ts';

const body = {
  userId: 'user_1',
  checkedAt: '2026-11-29T12:00:00.000Z',
  entitlements: {
    studio_plus: {
      active: true,
      state: 'grace_period',
      expiresAt: '2026-12-04T12:00:00.000Z',
      store: 'rc_billing',
      environment: 'sandbox',
      willRenew: true,
      billingIssueDetectedAt: '2026-11-28T12:00:00.000Z',
    },
  },
};

function fakeFetch(status: number, json: unknown, seen?: { url?: string; init?: RequestInit }): typeof fetch {
  return (async (url: string, init?: RequestInit) => {
    if (seen) Object.assign(seen, { url, init });
    return new Response(typeof json === 'string' ? json : JSON.stringify(json), { status, headers: { 'Content-Type': 'application/json' } });
  }) as unknown as typeof fetch;
}

test('parses the contract body', () => {
  const check = parseEntitlementCheck(body);
  assert.equal(check?.entitlements.studio_plus?.state, 'grace_period');
});

test('rejects the whole body when one entitlement is malformed', () => {
  assert.equal(parseEntitlementCheck({ ...body, entitlements: { studio_plus: { ...body.entitlements.studio_plus, state: 'refunded' } } }), null);
  assert.equal(parseEntitlementCheck({ ...body, entitlements: { studio_plus: { ...body.entitlements.studio_plus, store: 'meta' } } }), null);
  assert.equal(parseEntitlementCheck({ ...body, entitlements: { studio_plus: { ...body.entitlements.studio_plus, active: 'yes' } } }), null);
  assert.equal(parseEntitlementCheck({ ...body, checkedAt: 'yesterday' }), null);
  assert.equal(parseEntitlementCheck({ ...body, userId: '' }), null);
  assert.equal(parseEntitlementCheck(null), null);
});

test('200 returns the parsed check', async () => {
  const seen: { url?: string; init?: RequestInit } = {};
  const result = await fetchServerEntitlement({ baseUrl: 'https://api.example/', fetch: fakeFetch(200, body, seen), headers: () => ({ Authorization: 'Bearer t' }) });
  assert.equal(result.kind, 'ok');
  assert.equal(seen.url, 'https://api.example/payload-api/entitlements/me');
  assert.equal(seen.init?.cache, 'no-store');
  assert.equal((seen.init?.headers as Record<string, string>).Authorization, 'Bearer t');
});

test('the web calls the same origin', async () => {
  const seen: { url?: string } = {};
  await fetchServerEntitlement({ fetch: fakeFetch(200, body, seen) });
  assert.equal(seen.url, '/payload-api/entitlements/me');
});

test('credentials: the web cookie by default, omitted on native where the bearer header is the credential', async () => {
  const web: { init?: RequestInit } = {};
  await fetchServerEntitlement({ fetch: fakeFetch(200, body, web) });
  assert.equal(web.init?.credentials, 'include');
  const native: { init?: RequestInit } = {};
  await fetchServerEntitlement({ baseUrl: 'https://app.example', credentials: 'omit', fetch: fakeFetch(200, body, native), headers: async () => ({ origin: 'https://app.example' }) });
  assert.equal(native.init?.credentials, 'omit');
  assert.equal((native.init?.headers as Record<string, string>).origin, 'https://app.example');
});

test('404 (endpoint not deployed yet) is "unavailable": not an answer and not an error', async () => {
  assert.deepEqual(await fetchServerEntitlement({ fetch: fakeFetch(404, { error: 'not found' }) }), { kind: 'unavailable', status: 404 });
});

test('401 is the signed-out state, not an error', async () => {
  assert.deepEqual(await fetchServerEntitlement({ fetch: fakeFetch(401, { error: 'unauthenticated' }) }), { kind: 'signed_out' });
});

test('other statuses, bad JSON and network failures are errors', async () => {
  assert.deepEqual(await fetchServerEntitlement({ fetch: fakeFetch(500, {}) }), { kind: 'error', status: 500, reason: 'http' });
  assert.deepEqual(await fetchServerEntitlement({ fetch: fakeFetch(200, 'not json') }), { kind: 'error', status: 200, reason: 'malformed' });
  assert.deepEqual(await fetchServerEntitlement({ fetch: fakeFetch(200, { userId: 'x' }) }), { kind: 'error', status: 200, reason: 'malformed' });
  const offline = (async () => {
    throw new TypeError('offline');
  }) as unknown as typeof fetch;
  assert.deepEqual(await fetchServerEntitlement({ fetch: offline }), { kind: 'error', status: null, reason: 'network' });
});
