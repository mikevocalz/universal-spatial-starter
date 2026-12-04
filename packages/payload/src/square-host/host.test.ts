import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { readSquareHostEnv } from './env.ts';
import { createSquareHost } from './host.ts';

const fixture: Record<string, string> = {
  SQUARE_ENABLED: 'true', SQUARE_ENVIRONMENT: 'sandbox',
  BETTER_AUTH_URL: 'https://square-host.test',
  SQUARE_DATABASE_URL: 'postgresql://square_service:fixture@localhost/starter_test',
  SQUARE_DATABASE_ROLE: 'square_service',
  SQUARE_APPLICATION_ID: 'sandbox-sq0idb-fixture',
  SQUARE_APPLICATION_SECRET: 'fixture-oauth-secret',
  SQUARE_REDIRECT_URI: 'https://square-host.test/payload-api/auth/square/callback',
  SQUARE_WEBHOOK_NOTIFICATION_URL: 'https://square-host.test/payload-api/square/webhook',
  SQUARE_WEBHOOK_SIGNATURE_KEY: 'fixture-webhook-key',
  SQUARE_REFRESH_SECRET: 'fixture-scheduler-secret-000000000000',
  SQUARE_TOKEN_ACTIVE_KEY_ID: 'v1',
  SQUARE_TOKEN_KEYS: JSON.stringify({ v1: Buffer.alloc(32, 8).toString('base64') }),
  SQUARE_ALLOWED_SCOPES: 'ITEMS_READ,MERCHANT_PROFILE_READ',
};

// No database: these requests must be answered before the host touches
// PostgreSQL. The pool points at a closed port and is never connected; the
// real-Postgres paths (403 for another merchant, organization or scope, and
// the issued token) are in host.integration.fixture.ts.
const SERVICE = 'fixture-service-secret-0000000000000';
const tokenURL = 'https://square-host.test/payload-api/square/access-token';
const good = { organizationId: 'tenant-a', merchantId: 'merchant-token', scopes: ['ITEMS_READ'] };

async function withHost(env: Record<string, string>, run: (handle: (init: RequestInit) => Promise<Response>) => Promise<void>) {
  const pool = new pg.Pool({ connectionString: 'postgresql://square_service:unused@127.0.0.1:1/unused', connectionTimeoutMillis: 200 });
  const host = createSquareHost(readSquareHostEnv(env)!, pool);
  try {
    await run((init) => host.handle(new Request(tokenURL, { method: 'POST', ...init })));
  } finally {
    await host.close();
  }
}

test('the access-token route is closed (404) when SQUARE_SERVICE_SECRET is unset, even for the scheduler bearer', async () => {
  await withHost(fixture, async (ask) => {
    for (const authorization of ['Bearer ' + SERVICE, 'Bearer ' + fixture.SQUARE_REFRESH_SECRET, '']) {
      const response = await ask({ headers: { authorization, 'content-type': 'application/json' }, body: JSON.stringify(good) });
      assert.equal(response.status, 404);
      assert.equal(response.headers.get('cache-control'), 'private, no-store, max-age=0');
      assert.equal(await response.text(), '');
    }
  });
});

test('the access-token route refuses other bearers, other methods and malformed bodies before any database work', async () => {
  await withHost({ ...fixture, SQUARE_SERVICE_SECRET: SERVICE }, async (ask) => {
    const json = { 'content-type': 'application/json' };
    for (const authorization of ['', 'Bearer ' + fixture.SQUARE_REFRESH_SECRET, 'Bearer ' + fixture.SQUARE_WEBHOOK_SIGNATURE_KEY, SERVICE, 'Bearer ' + SERVICE + 'x', 'Basic ' + SERVICE]) {
      const response = await ask({ headers: { ...json, authorization }, body: JSON.stringify(good) });
      assert.equal(response.status, 401, authorization);
      assert.equal(await response.text(), '');
    }
    assert.equal((await ask({ method: 'GET', headers: { authorization: 'Bearer ' + SERVICE } })).status, 405);
    for (const body of ['{', JSON.stringify({ ...good, scopes: 'ITEMS_READ' }), JSON.stringify({ ...good, merchantId: 'x y' }), JSON.stringify({ ...good, extra: 1 })]) {
      assert.equal((await ask({ headers: { ...json, authorization: 'Bearer ' + SERVICE }, body })).status, 400);
    }
  });
});

test('the device-token route is closed without SQUARE_SERVICE_SECRET and refuses other bearers and bodies before any database work', async () => {
  const deviceURL = 'https://square-host.test/payload-api/square/device-token';
  const json = { 'content-type': 'application/json' };
  const body = JSON.stringify({ organizationId: 'tenant-a', merchantId: 'merchant-token' });
  for (const env of [fixture, { ...fixture, SQUARE_SERVICE_SECRET: SERVICE }]) {
    const pool = new pg.Pool({ connectionString: 'postgresql://square_service:unused@127.0.0.1:1/unused', connectionTimeoutMillis: 200 });
    const host = createSquareHost(readSquareHostEnv(env)!, pool);
    const ask = (init: RequestInit) => host.handle(new Request(deviceURL, { method: 'POST', ...init }));
    try {
      if (!env.SQUARE_SERVICE_SECRET) {
        const closed = await ask({ headers: { ...json, authorization: 'Bearer ' + SERVICE }, body });
        assert.equal(closed.status, 404);
        continue;
      }
      for (const authorization of ['', 'Bearer ' + fixture.SQUARE_REFRESH_SECRET, 'Bearer ' + SERVICE + 'x']) {
        const refused = await ask({ headers: { ...json, authorization }, body });
        assert.equal(refused.status, 401, authorization);
        assert.equal(refused.headers.get('cache-control'), 'private, no-store, max-age=0');
      }
      for (const bad of ['{', JSON.stringify({ organizationId: 'tenant-a', merchantId: 'merchant-token', scopes: ['PAYMENTS_WRITE'] }), JSON.stringify({ organizationId: 'tenant-a' })]) {
        assert.equal((await ask({ headers: { ...json, authorization: 'Bearer ' + SERVICE }, body: bad })).status, 400, bad);
      }
    } finally {
      await host.close();
    }
  }
});
