import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSquareMerchantService } from './service.ts';
import { squareDeviceScopes } from './oauth.ts';
import type { SquareConnection, SquareConnectionStore } from './store.ts';

// Mocked: Square's OAuth endpoints are a fetch double. The real call is in
// device-token.sandbox.test.ts.

const config = { environment: 'sandbox', clientId: 'app-test', clientSecret: 'test-secret',
  redirectUri: 'http://localhost:3000/api/auth/square/callback',
  allowedScopes: ['MERCHANT_PROFILE_READ', 'PAYMENTS_WRITE', 'PAYMENTS_WRITE_IN_PERSON', 'ITEMS_READ'] } as const;
const now = new Date('2026-12-04T12:00:00Z');
const fullToken = { access_token: 'full-access', refresh_token: 'grant-refresh', merchant_id: 'merchant-a', expires_at: '2027-01-01T00:00:00Z' };

function fixture(scopes: string[], options: { mintedScopes?: string[]; mintedExpiry?: string; mintedMerchant?: string } = {}) {
  const connection: SquareConnection = { organizationId: 'org-a', merchantId: 'merchant-a', state: 'active', scopes,
    authorizedAt: now, refreshedAt: now, expiresAt: new Date('2027-01-01T00:00:00Z'), token: fullToken };
  let writes = 0;
  const store: SquareConnectionStore = {
    namespace: JSON.stringify([config.environment, config.clientId]),
    async begin() { writes++; }, async consume() { return null; }, async connect() { writes++; },
    async get(id) { return id === 'org-a' ? connection : null; },
    async mutate() { writes++; return null; },
    async listDue() { return []; }, async recordRevocation() { return false; }, async purgeExpiredGrants() {},
  };
  const bodies: Record<string, unknown>[] = [];
  const request: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.pathname === '/oauth2/token') {
      bodies.push(JSON.parse(String(init?.body)));
      // Square echoes the code-flow refresh token on a refresh grant.
      return Response.json({ access_token: 'device-access', refresh_token: 'grant-refresh', merchant_id: options.mintedMerchant ?? 'merchant-a',
        expires_at: options.mintedExpiry ?? '2026-12-05T12:00:00Z', short_lived: true });
    }
    if (url.pathname === '/oauth2/token/status') {
      assert.equal(new Headers(init?.headers).get('authorization'), 'Bearer device-access');
      return Response.json({ client_id: config.clientId, merchant_id: options.mintedMerchant ?? 'merchant-a',
        expires_at: options.mintedExpiry ?? '2026-12-05T12:00:00Z', scopes: options.mintedScopes ?? [...squareDeviceScopes] });
    }
    throw new Error('Unexpected API call');
  };
  const service = createSquareMerchantService({ config, store, request, clock: () => now, canManageMerchant: async () => true });
  return { service, bodies, writes: () => writes };
}

test('a device token is minted short-lived with exactly the Mobile Payments SDK scopes, and nothing is stored', async () => {
  const f = fixture(['MERCHANT_PROFILE_READ', 'PAYMENTS_WRITE', 'PAYMENTS_WRITE_IN_PERSON', 'ITEMS_READ']);
  const issued = await f.service.getDeviceToken('org-a');
  assert.deepEqual(issued, { accessToken: 'device-access', merchantId: 'merchant-a', expiresAt: new Date('2026-12-05T12:00:00Z') });
  assert.deepEqual(f.bodies, [{ client_id: 'app-test', client_secret: 'test-secret', refresh_token: 'grant-refresh', grant_type: 'refresh_token',
    short_lived: true, scopes: ['MERCHANT_PROFILE_READ', 'PAYMENTS_WRITE', 'PAYMENTS_WRITE_IN_PERSON'] }]);
  assert.equal(JSON.stringify(issued).includes('grant-refresh'), false);
  assert.equal(f.writes(), 0);
});

test('a grant without every device scope is refused before Square is called', async () => {
  for (const missing of squareDeviceScopes) {
    const f = fixture(squareDeviceScopes.filter((scope) => scope !== missing));
    await assert.rejects(f.service.getDeviceToken('org-a'), /permission unavailable/);
    assert.equal(f.bodies.length, 0, missing);
  }
  await assert.rejects(fixture([...squareDeviceScopes]).service.getDeviceToken('org-b'), /permission unavailable/);
});

test('a minted token that is not 24-hour, not exactly scoped or for another merchant is refused', async () => {
  const scopes = [...squareDeviceScopes];
  await assert.rejects(fixture(scopes, { mintedExpiry: '2027-01-03T12:00:00Z' }).service.getDeviceToken('org-a'), /short-lived/);
  await assert.rejects(fixture(scopes, { mintedScopes: [...scopes, 'ITEMS_READ'] }).service.getDeviceToken('org-a'), /short-lived/);
  await assert.rejects(fixture(scopes, { mintedScopes: ['PAYMENTS_WRITE'] }).service.getDeviceToken('org-a'), /short-lived/);
  await assert.rejects(fixture(scopes, { mintedMerchant: 'merchant-b' }).service.getDeviceToken('org-a'), /merchant mismatch/);
});
