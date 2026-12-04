import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import pg from 'pg';

const source = process.env.SQUARE_TEST_DATABASE_URL;
const run = promisify(execFile);

test('mounted Square host: isolated PostgreSQL grants, session authority, raw webhook and scheduler', {
  skip: !source && 'SQUARE_TEST_DATABASE_URL is not set', timeout: 180_000,
}, async () => {
  const base = new URL(source!);
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(base.hostname) && /_test$/.test(base.pathname),
    'Square host tests require a disposable local database');
  const suffix = randomBytes(6).toString('hex');
  const name = 'square_host_' + suffix + '_test';
  const role = 'square_role_' + suffix;
  const password = randomBytes(24).toString('hex');
  const control = new pg.Pool({ connectionString: base.href });
  const ownerURL = new URL(base.href);
  ownerURL.pathname = '/' + name;
  const serviceURL = new URL(ownerURL.href);
  serviceURL.username = role;
  serviceURL.password = password;
  const origin = 'https://square-host.test';
  let createdRole = false, createdDB = false;
  try {
    await control.query('CREATE ROLE "' + role + '" LOGIN PASSWORD \'' + password + '\'');
    createdRole = true;
    await control.query('CREATE DATABASE "' + name + '"');
    createdDB = true;
    const result = await run(process.execPath, [fileURLToPath(new URL('./host.integration.fixture.ts', import.meta.url))], {
      timeout: 120_000, maxBuffer: 4 * 1024 * 1024,
      env: {
        ...process.env, SQUARE_HOST_TEST_FIXTURE: '1',
        DATABASE_URL: ownerURL.href,
        SQUARE_OWNER_DATABASE_URL: ownerURL.href,
        BETTER_AUTH_SECRET: 'fixture-only-better-auth-secret-0123456789',
        PAYLOAD_SECRET: 'fixture-only-payload-secret-0123456789',
        BETTER_AUTH_URL: origin, SQUARE_ENABLED: 'true', SQUARE_ENVIRONMENT: 'sandbox',
        SQUARE_DATABASE_URL: serviceURL.href, SQUARE_DATABASE_ROLE: role,
        SQUARE_APPLICATION_ID: 'sandbox-sq0idb-fixture', SQUARE_APPLICATION_SECRET: 'fixture-oauth-secret',
        SQUARE_REDIRECT_URI: origin + '/payload-api/auth/square/callback',
        SQUARE_WEBHOOK_NOTIFICATION_URL: origin + '/payload-api/square/webhook',
        SQUARE_WEBHOOK_SIGNATURE_KEY: 'fixture-webhook-key',
        SQUARE_REFRESH_SECRET: 'fixture-scheduler-secret-000000000000',
        SQUARE_SERVICE_SECRET: 'fixture-service-secret-0000000000000',
        SQUARE_TOKEN_ACTIVE_KEY_ID: 'v1',
        SQUARE_TOKEN_KEYS: JSON.stringify({ v1: Buffer.alloc(32, 8).toString('base64') }),
        SQUARE_ALLOWED_SCOPES: 'ITEMS_READ,MERCHANT_PROFILE_READ',
      },
    });
    assert.match(result.stdout, /Square host fixture assertions passed/);
  } finally {
    // Child exit closes all adapter connections. No forced backend termination.
    try {
      if (createdDB) await control.query('DROP DATABASE "' + name + '"');
      if (createdRole) await control.query('DROP ROLE "' + role + '"');
    } finally { await control.end(); }
  }
});
