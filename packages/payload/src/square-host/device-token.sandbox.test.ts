import assert from 'node:assert/strict';
import { test } from 'node:test';

// Square Sandbox: a running Square host's device-token route, for a seller
// connected through the real OAuth flow, then Square's own token status call
// on what came back. It needs the same variables as the Medusa Sandbox suite
// (apps/medusa/integration-tests/http/square-sandbox.spec.ts):
// SQUARE_ACCESS_TOKEN_URL, SQUARE_SERVICE_SECRET, SQUARE_SANDBOX_ORGANIZATION_ID
// and SQUARE_SANDBOX_MERCHANT_ID. The seller's personal Sandbox access token
// cannot stand in: minting needs the grant's refresh token, which only the
// OAuth flow issues. Without a connected seller the test is skipped.

const route = process.env.SQUARE_ACCESS_TOKEN_URL?.trim();
const secret = process.env.SQUARE_SERVICE_SECRET?.trim();
const organizationId = process.env.SQUARE_SANDBOX_ORGANIZATION_ID?.trim();
const merchantId = process.env.SQUARE_SANDBOX_MERCHANT_ID?.trim();
const ready = Boolean(route && secret && organizationId && merchantId);
const DEVICE_SCOPES = ['MERCHANT_PROFILE_READ', 'PAYMENTS_WRITE', 'PAYMENTS_WRITE_IN_PERSON'];

async function post(path: string, body: unknown) {
  const url = new URL(path, route);
  return fetch(url, { method: 'POST', redirect: 'error', headers: { authorization: 'Bearer ' + secret, 'content-type': 'application/json' }, body: JSON.stringify(body) });
}
async function tokenStatus(accessToken: string) {
  const response = await fetch('https://connect.squareupsandbox.com/oauth2/token/status', {
    method: 'POST', headers: { authorization: 'Bearer ' + accessToken, 'Square-Version': '2026-11-18', 'content-type': 'application/json' },
  });
  assert.equal(response.status, 200);
  return await response.json() as { merchant_id: string; expires_at: string; scopes: string[] };
}

test('Square Sandbox: the device-token route returns a 24-hour token with only the Mobile Payments SDK scopes',
  { skip: ready ? false : 'needs a Sandbox seller connected through OAuth (SQUARE_ACCESS_TOKEN_URL, SQUARE_SERVICE_SECRET, SQUARE_SANDBOX_ORGANIZATION_ID, SQUARE_SANDBOX_MERCHANT_ID)' },
  async () => {
    const before = await post('/payload-api/square/access-token', { organizationId, merchantId, scopes: ['MERCHANT_PROFILE_READ'] });
    assert.equal(before.status, 200);
    const server = await before.json() as { accessToken: string };

    const started = Date.now();
    const response = await post('/payload-api/square/device-token', { organizationId, merchantId });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'private, no-store, max-age=0');
    const device = await response.json() as Record<string, unknown>;
    assert.deepEqual(Object.keys(device).sort(), ['accessToken', 'expiresAt', 'merchantId']);
    assert.equal(typeof device.accessToken, 'string');
    assert.notEqual(device.accessToken, server.accessToken);

    const status = await tokenStatus(String(device.accessToken));
    assert.equal(status.merchant_id, merchantId);
    assert.deepEqual([...status.scopes].sort(), DEVICE_SCOPES);
    const lifetime = Date.parse(status.expires_at) - started;
    assert.ok(lifetime > 23 * 3600_000 && lifetime <= 24 * 3600_000 + 60_000, `lifetime ${lifetime} ms`);

    // Minting from the refresh token leaves the server's own access token valid.
    const after = await tokenStatus(server.accessToken);
    assert.equal(after.merchant_id, merchantId);
  });
