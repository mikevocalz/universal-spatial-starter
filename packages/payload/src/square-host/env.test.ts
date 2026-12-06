import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkSquareHostEnv, readSquareHostEnv, squareConfigurationValid } from './env.ts';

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

test('a production host accepts a live catalog grant and rejects wider permissions', () => {
  const live = { ...fixture, SQUARE_ENVIRONMENT: 'production', SQUARE_APPLICATION_ID: 'sq0idp-example' };
  assert.equal(readSquareHostEnv(live)?.oauth.environment, 'production');
  assert.equal(squareConfigurationValid(checkSquareHostEnv(live)), true);
  for (const permissions of ['MERCHANT_PROFILE_READ', 'ITEMS_READ,ITEMS_WRITE', 'ITEMS_READ,PAYMENTS_WRITE']) {
    assert.throws(() => readSquareHostEnv({ ...live, SQUARE_ALLOWED_SCOPES: permissions }));
  }
});

test('a Sandbox loopback host takes an HTTPS tunnel webhook on the fixed path; public hosts stay same-origin', () => {
  const local = {
    ...fixture, BETTER_AUTH_URL: 'http://localhost:3000',
    SQUARE_REDIRECT_URI: 'http://localhost:3000/payload-api/auth/square/callback',
    SQUARE_WEBHOOK_NOTIFICATION_URL: 'https://example-tunnel.test/payload-api/square/webhook',
  };
  const config = readSquareHostEnv(local)!;
  assert.equal(config.returnURL, 'http://localhost:3000/account/square');
  assert.equal(config.webhookURL, 'https://example-tunnel.test/payload-api/square/webhook');
  for (const change of [
    { SQUARE_WEBHOOK_NOTIFICATION_URL: 'http://localhost:3000/payload-api/square/webhook' },
    { SQUARE_WEBHOOK_NOTIFICATION_URL: 'https://localhost/payload-api/square/webhook' },
    { SQUARE_WEBHOOK_NOTIFICATION_URL: 'https://example-tunnel.test/other/webhook' },
    { SQUARE_WEBHOOK_NOTIFICATION_URL: 'https://example-tunnel.test/payload-api/square/webhook?x=1' },
    { SQUARE_WEBHOOK_NOTIFICATION_URL: 'https://user:pw@example-tunnel.test/payload-api/square/webhook' },
    { SQUARE_REDIRECT_URI: 'https://example-tunnel.test/payload-api/auth/square/callback' },
    { BETTER_AUTH_URL: 'http://square-host.test', SQUARE_REDIRECT_URI: 'http://square-host.test/payload-api/auth/square/callback' },
    { SQUARE_ENVIRONMENT: 'production' },
  ]) assert.throws(() => readSquareHostEnv({ ...local, ...change }));
  // An HTTPS host never accepts a webhook on another origin.
  assert.throws(() => readSquareHostEnv({ ...fixture, SQUARE_WEBHOOK_NOTIFICATION_URL: 'https://example-tunnel.test/payload-api/square/webhook' }));
});

test('setting checks report presence and validity per name, never values', () => {
  const byName = (env: Record<string, string>) => Object.fromEntries(checkSquareHostEnv(env).map((c) => [c.name, c]));
  const valid = byName(fixture);
  for (const [name, check] of Object.entries(valid)) {
    if (name === 'SQUARE_REFRESH_URL' || name === 'SQUARE_SERVICE_SECRET') assert.deepEqual(check, { name, present: false, valid: false });
    else assert.deepEqual(check, { name, present: true, valid: true }, name);
  }
  const broken = byName({ ...fixture, SQUARE_TOKEN_ACTIVE_KEY_ID: 'v9', SQUARE_REFRESH_SECRET: 'short',
    SQUARE_REFRESH_URL: 'https://square-host.test/payload-api/square/refresh-due' });
  assert.equal(broken.SQUARE_TOKEN_ACTIVE_KEY_ID?.valid, false);
  assert.equal(broken.SQUARE_TOKEN_KEYS?.valid, true);
  assert.equal(broken.SQUARE_REFRESH_SECRET?.valid, false);
  assert.equal(broken.SQUARE_REFRESH_URL?.valid, true);
  const service = byName({ ...fixture, SQUARE_SERVICE_SECRET: 'fixture-service-secret-0000000000000' });
  assert.equal(service.SQUARE_SERVICE_SECRET?.valid, true);
  assert.equal(byName({ ...fixture, SQUARE_SERVICE_SECRET: fixture.SQUARE_REFRESH_SECRET }).SQUARE_SERVICE_SECRET?.valid, false);
  assert.equal(squareConfigurationValid(checkSquareHostEnv(fixture)), true);
  assert.equal(squareConfigurationValid(checkSquareHostEnv({ ...fixture, SQUARE_TOKEN_ACTIVE_KEY_ID: 'v9' })), false);
  assert.equal(squareConfigurationValid(checkSquareHostEnv({ ...fixture, SQUARE_SERVICE_SECRET: 'short' })), false);
  assert.equal(squareConfigurationValid([]), false);
  const serialized = JSON.stringify(checkSquareHostEnv(fixture));
  for (const secret of [fixture.SQUARE_APPLICATION_SECRET, fixture.SQUARE_WEBHOOK_SIGNATURE_KEY, fixture.SQUARE_REFRESH_SECRET, fixture.SQUARE_DATABASE_URL]) {
    assert.ok(!serialized.includes(secret));
  }
});

test('the server-to-server access-token route stays closed without its own secret', () => {
  assert.equal(readSquareHostEnv(fixture)!.serviceSecret, undefined);
  const secret = 'fixture-service-secret-0000000000000';
  assert.equal(readSquareHostEnv({ ...fixture, SQUARE_SERVICE_SECRET: secret })!.serviceSecret, secret);
});
