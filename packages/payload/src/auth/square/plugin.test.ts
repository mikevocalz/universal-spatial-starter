import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAuthClient } from 'better-auth/client';
import { squareMerchantClient } from './client.ts';
import { squareMerchant } from './plugin.ts';
import type { SquareConnectionStore } from './store.ts';

test('plugin exposes the expected merchant endpoints and typed client methods', () => {
  const config = { environment: 'sandbox', clientId: 'test-app', clientSecret: 'test-secret',
    redirectUri: 'http://localhost:3000/api/auth/square/callback' } as const;
  const store = { namespace: JSON.stringify([config.environment, config.clientId]) } as SquareConnectionStore;
  const plugin = squareMerchant({ config, store, returnURL: 'http://localhost:3000/settings/integrations',
    canManageMerchant: async () => false });
  assert.deepEqual(Object.keys(plugin.endpoints).sort(),
    ['squareCallback', 'squareConnect', 'squareDisconnect', 'squareHealth', 'squareLocations', 'squareMerchantProfile', 'squareRefresh', 'squareStatus']);
  const client = createAuthClient({ baseURL: 'http://localhost:3000/api/auth', plugins: [squareMerchantClient()] });
  // Compile-time inferred paths, without sending any HTTP requests.
  assert.equal(typeof client.square.connect, 'function');
  assert.equal(typeof client.square.status, 'function');
  assert.equal(typeof client.square.disconnect, 'function');
  assert.equal(typeof client.square.health, 'function');
  assert.throws(() => squareMerchant({ config, store, returnURL: 'https://other.example.test/settings',
    canManageMerchant: async () => false }), /same-origin/);
});
