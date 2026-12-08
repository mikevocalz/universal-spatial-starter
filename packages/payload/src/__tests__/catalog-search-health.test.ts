import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogSearchHealth } from '../admin/catalog-search-health.ts';

const env = { MEDUSA_BACKEND_URL: 'https://medusa.example.test', MEDUSA_ADMIN_API_KEY: 'sk_fixture' };
const states = (rows: Awaited<ReturnType<typeof catalogSearchHealth>>) => rows.map(({ status }) => status);

test('reports distinct storefront and POS query checks without leaking upstream details', async () => {
  const rows = await catalogSearchHealth(env, async (url, options) => {
    assert.equal(url, `${env.MEDUSA_BACKEND_URL}/admin/catalog-search/health`);
    assert.deepEqual(options?.headers, { authorization: `Basic ${env.MEDUSA_ADMIN_API_KEY}`, accept: 'application/json' });
    assert.equal(options?.redirect, 'error');
    assert.equal(options?.cache, 'no-store');
    assert.ok(options?.signal instanceof AbortSignal);
    return Response.json({ mode: 'meilisearch', storefront: 'responding', pos: 'unavailable', private: 'sk_fixture' });
  });
  assert.deepEqual(states(rows), ['responding', 'unavailable']);
  assert.match(rows[0]!.detail, /does not check how current/);
  assert.doesNotMatch(JSON.stringify(rows), /sk_fixture/);
});

test('separates disabled and basic modes from provider failure', async () => {
  const report = (mode: string, storefront: string, pos = 'disabled') => catalogSearchHealth(env, async () => Response.json({ mode, storefront, pos }));
  assert.deepEqual(states(await report('off', 'disabled')), ['unconfigured', 'unconfigured']);
  assert.deepEqual(states(await report('postgres', 'responding')), ['responding', 'unconfigured']);
  assert.deepEqual(states(await report('invalid', 'invalid')), ['invalid', 'invalid']);
  assert.deepEqual(states(await report('postgres', 'unavailable', 'responding')), ['unavailable', 'unknown']);
});

test('reports unknown for missing credentials, stale API versions and request failures', async () => {
  const noRequest = async () => { throw Error('No request expected'); };
  for (const rows of [
    await catalogSearchHealth({}, noRequest),
    await catalogSearchHealth(env, async () => new Response(null, { status: 404 })),
    await catalogSearchHealth(env, async () => Response.json({ mode: 'future', storefront: 'responding', pos: 'responding' })),
    await catalogSearchHealth(env, noRequest),
  ]) assert.deepEqual(states(rows), ['unknown', 'unknown']);
});
