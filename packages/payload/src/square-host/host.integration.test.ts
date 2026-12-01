import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import { test } from 'node:test';
import pg from 'pg';
import { squarePostgresDatabase } from '../auth/square/postgres.ts';
import { squareHostDatabase, squarePoolAdapter } from './database.ts';
import { migrateSquareHost } from './migration.ts';

const source = process.env.SQUARE_TEST_DATABASE_URL;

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
  const owner = new pg.Pool({ connectionString: ownerURL.href });
  const restricted = new pg.Pool({ connectionString: serviceURL.href, max: 1, connectionTimeoutMillis: 2000, options: '-c search_path=square_private,pg_catalog' });
  const origin = 'https://square-host.test';
  const authPath = '/payload-api/auth';
  const square = authPath + '/square';
  const webhookPath = '/payload-api/square/webhook';
  const refreshPath = '/payload-api/square/refresh-due';
  const signingKey = 'fixture-webhook-key';
  const refreshSecret = 'fixture-scheduler-secret-000000000000';
  let destroyPayload: (() => Promise<unknown>) | undefined;
  let closeHost: (() => Promise<unknown>) | undefined;
  let createdRole = false;
  let createdDB = false;
  try {
    await control.query('CREATE ROLE "' + role + '" LOGIN PASSWORD \'' + password + '\'');
    createdRole = true;
    await control.query('CREATE DATABASE "' + name + '"');
    createdDB = true;
    Object.assign(process.env, {
      DATABASE_URL: ownerURL.href,
      BETTER_AUTH_SECRET: 'fixture-only-better-auth-secret-0123456789',
      PAYLOAD_SECRET: 'fixture-only-payload-secret-0123456789',
      BETTER_AUTH_URL: origin, SQUARE_ENABLED: 'true', SQUARE_ENVIRONMENT: 'sandbox',
      SQUARE_DATABASE_URL: serviceURL.href, SQUARE_DATABASE_ROLE: role,
      SQUARE_APPLICATION_ID: 'sandbox-sq0idb-fixture', SQUARE_APPLICATION_SECRET: 'fixture-oauth-secret',
      SQUARE_REDIRECT_URI: origin + square + '/callback',
      SQUARE_WEBHOOK_NOTIFICATION_URL: origin + webhookPath,
      SQUARE_WEBHOOK_SIGNATURE_KEY: signingKey, SQUARE_REFRESH_SECRET: refreshSecret,
      SQUARE_TOKEN_ACTIVE_KEY_ID: 'v1',
      SQUARE_TOKEN_KEYS: JSON.stringify({ v1: Buffer.alloc(32, 8).toString('base64') }),
      SQUARE_ALLOWED_SCOPES: 'ITEMS_READ,MERCHANT_PROFILE_READ',
    });
    const { getPayload } = await import('payload');
    const { default: config } = await import('../payload.config.ts');
    const payload = await getPayload({ config: await config });
    destroyPayload = () => payload.destroy();
    const { getSquareHost } = await import('./host.ts');
    closeHost = getSquareHost()?.close;
    const { migrations } = await import('../migrations/index.ts');
    await payload.db.migrate({ migrations: migrations as never });
    await migrateSquareHost(squarePostgresDatabase(squarePoolAdapter(owner)), role);
    await migrateSquareHost(squarePostgresDatabase(squarePoolAdapter(owner)), role);
    const scoped = squareHostDatabase(restricted);
    await scoped.transaction(async (tx) => {
      const outside = await scoped.query('SELECT pg_backend_pid() AS pid');
      const inside = await tx.query('SELECT pg_backend_pid() AS pid');
      assert.equal(outside.rows[0]?.pid, inside.rows[0]?.pid);
    });
    const { handlePayloadRequest } = await import('../handler.ts');
    type Jar = Map<string, string>;
    async function call(path: string, opts: { body?: unknown; raw?: string; jar?: Jar; headers?: Record<string, string> } = {}) {
      const headers = new Headers({ origin, ...opts.headers });
      if (opts.body !== undefined || opts.raw !== undefined) headers.set('content-type', 'application/json');
      if (opts.jar?.size) headers.set('cookie', [...opts.jar].map(([k, v]) => k + '=' + v).join('; '));
      const response = await handlePayloadRequest(new Request(origin + path, {
        method: opts.body === undefined && opts.raw === undefined ? 'GET' : 'POST', headers,
        ...(opts.body === undefined && opts.raw === undefined ? {} : { body: opts.raw ?? JSON.stringify(opts.body) }),
      }));
      for (const cookie of response.headers.getSetCookie()) {
        const pair = cookie.split(';')[0]!;
        const equal = pair.indexOf('=');
        opts.jar?.set(pair.slice(0, equal), pair.slice(equal + 1));
      }
      return response;
    }
    async function signUp(email: string) {
      const jar: Jar = new Map();
      const result = await call(authPath + '/sign-up/email', { jar, body: { email, name: 'Fixture seller', password: 'correct horse battery' } });
      assert.equal(result.status, 200, await result.text());
      const user = (await payload.find({ collection: 'users', where: { email: { equals: email } }, overrideAccess: true })).docs[0]!;
      return { jar, id: user.id };
    }
    const seller = await signUp('square-owner@example.test');
    const member = await signUp('square-member@example.test');
    const outsider = await signUp('square-admin@example.test');
    await payload.update({ collection: 'users', id: outsider.id, data: { role: 'admin' }, overrideAccess: true });
    await owner.query("INSERT INTO square_private.square_host_organization (id,name) VALUES ('tenant-a','Tenant A'),('tenant-b','Tenant B')");
    await owner.query("INSERT INTO square_private.square_host_membership (organization_id,user_id,role) VALUES ('tenant-a',$1,'owner'),('tenant-a',$2,'member'),('tenant-b',$3,'owner')", [seller.id, member.id, outsider.id]);
    await assert.rejects(restricted.query("UPDATE square_private.square_host_membership SET role='owner' WHERE user_id=$1", [member.id]), { code: '42501' });
    assert.equal((await call(square + '/organizations')).status, 401);
    const listed = await call(square + '/organizations', { jar: seller.jar });
    assert.equal(listed.status, 200);
    assert.deepEqual((await listed.json()).organizations, [{ id: 'tenant-a', name: 'Tenant A', role: 'owner' }]);
    const memberList = await call(square + '/organizations', { jar: member.jar });
    assert.deepEqual((await memberList.json()).organizations, []);
    for (const actor of [member, outsider]) {
      assert.equal((await call(square + '/connect', { jar: actor.jar, body: { organizationId: 'tenant-a' } })).status, 403);
    }
    assert.equal((await call(square + '/status?organizationId=tenant-b', { jar: seller.jar })).status, 403);
    const status = await call(square + '/status?organizationId=tenant-a', { jar: seller.jar });
    assert.equal(status.status, 200);
    assert.equal((await status.json()).status, 'not_connected');
    const connected = await call(square + '/connect', { jar: seller.jar, body: { organizationId: 'tenant-a', scopes: ['ITEMS_READ'] } });
    assert.equal(connected.status, 200, await connected.clone().text());
    const authorize = new URL((await connected.json()).authorizationURL);
    assert.equal(authorize.origin, 'https://connect.squareupsandbox.com');
    assert.equal(authorize.searchParams.get('redirect_uri'), origin + square + '/callback');
    // Provider denial only: no Square request is made. Verify one-use callback.
    const callback = square + '/callback?' + new URLSearchParams({ state: authorize.searchParams.get('state')!, error: 'access_denied' });
    const denied = await call(callback, { jar: seller.jar });
    assert.equal(new URL(denied.headers.get('location')!).searchParams.get('square'), 'denied');
    const replay = await call(callback, { jar: seller.jar });
    assert.equal(new URL(replay.headers.get('location')!).searchParams.get('square'), 'failed');
    const raw = JSON.stringify({ type: 'oauth.authorization.revoked', merchant_id: 'fixture-merchant', event_id: 'fixture-event', created_at: new Date().toISOString(), data: { object: { revocation: { revoked_at: new Date().toISOString() } } } });
    const signature = createHmac('sha256', signingKey).update(origin + webhookPath).update(raw).digest('base64');
    assert.equal((await call(webhookPath, { raw })).status, 401);
    for (let i = 0; i < 2; i++) assert.equal((await call(webhookPath, { raw, headers: { 'x-square-hmacsha256-signature': signature } })).status, 204);
    assert.equal((await owner.query("SELECT count(*)::int AS n FROM square_private.square_revocation_event WHERE event_id='fixture-event'")).rows[0].n, 1);
    assert.equal((await call(refreshPath, { body: {}, headers: { authorization: 'Bearer wrong' } })).status, 401);
    const renewal = await call(refreshPath, { body: {}, headers: { authorization: 'Bearer ' + refreshSecret } });
    assert.equal(renewal.status, 200);
    assert.deepEqual(await renewal.json(), { examined: 0, failed: 0 });
  } finally {
    await closeHost?.();
    await destroyPayload?.();
    await restricted.end();
    await owner.end();
    if (createdDB) await control.query('DROP DATABASE "' + name + '" WITH (FORCE)');
    if (createdRole) await control.query('DROP ROLE "' + role + '"');
    await control.end();
  }
});
