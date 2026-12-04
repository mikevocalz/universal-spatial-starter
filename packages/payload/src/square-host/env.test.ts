import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readSquareHostEnv } from './env.ts';

export const fixture = {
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

test('Square host is opt-in and fail-closed, with fixed Sandbox URLs', () => {
  assert.equal(readSquareHostEnv({ SQUARE_APPLICATION_ID: 'unused' }), undefined);
  const config = readSquareHostEnv(fixture)!;
  assert.deepEqual(config.oauth.allowedScopes, ['MERCHANT_PROFILE_READ', 'ITEMS_READ']);
  assert.equal(config.returnURL, 'https://square-host.test/account/square');
  for (const change of [
    { SQUARE_ENVIRONMENT: 'production' },
    { SQUARE_REDIRECT_URI: 'https://other.test/payload-api/auth/square/callback' },
    { SQUARE_WEBHOOK_NOTIFICATION_URL: 'https://square-host.test/wrong' },
    { SQUARE_DATABASE_ROLE: 'other' },
    { SQUARE_DATABASE_URL: fixture.SQUARE_DATABASE_URL + '?options=unsafe' },
    { SQUARE_TOKEN_KEYS: '{}' },
    { SQUARE_REFRESH_SECRET: 'short' },
    { NEXT_PUBLIC_SQUARE_WEBHOOK_SIGNATURE_KEY: 'leaked' },
    { SQUARE_SERVICE_SECRET: 'short' },
    { SQUARE_SERVICE_SECRET: fixture.SQUARE_REFRESH_SECRET },
  ]) assert.throws(() => readSquareHostEnv({ ...fixture, ...change }));
});

test('the server-to-server access-token route stays closed without its own secret', () => {
  assert.equal(readSquareHostEnv(fixture)!.serviceSecret, undefined);
  const secret = 'fixture-service-secret-0000000000000';
  assert.equal(readSquareHostEnv({ ...fixture, SQUARE_SERVICE_SECRET: secret })!.serviceSecret, secret);
});
