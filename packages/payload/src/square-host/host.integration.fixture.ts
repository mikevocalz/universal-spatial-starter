// Executed only by the disposable database integration test in a child
// process. No connections survive the child, including adapter-internal pools.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import pg from 'pg';
import { createSquarePostgresStore, squarePostgresDatabase } from '../auth/square/postgres.ts';
import { createSquareMerchantService } from '../auth/square/service.ts';
import { createSquareTokenCipher } from '../auth/square/crypto.ts';
import { squareHostDatabase, squarePoolAdapter } from './database.ts';
import { migrateSquareHost } from './migration.ts';

// DATABASE_URL itself is Payload's own server secret: the fixture never reads it
// directly (database-url-boundary.test.ts). The parent passes the same owner
// connection string under this fixture-only name for the disposable-database
// safety assertions below.
const ownerURL = new URL(process.env.SQUARE_OWNER_DATABASE_URL ?? '');
const serviceURL = new URL(process.env.SQUARE_DATABASE_URL ?? '');
const role = process.env.SQUARE_DATABASE_ROLE!;
const origin = process.env.BETTER_AUTH_URL!;
const authPath = '/payload-api/auth';
const square = authPath + '/square';
const webhookPath = '/payload-api/square/webhook';
const refreshPath = '/payload-api/square/refresh-due';
const signingKey = process.env.SQUARE_WEBHOOK_SIGNATURE_KEY!;
const refreshSecret = process.env.SQUARE_REFRESH_SECRET!;
const serviceSecret = process.env.SQUARE_SERVICE_SECRET!;
const tokenPath = '/payload-api/square/access-token';
assert.ok(process.env.SQUARE_HOST_TEST_FIXTURE === '1' && process.env.SQUARE_ENVIRONMENT === 'sandbox' &&
  ['localhost', '127.0.0.1', '[::1]'].includes(ownerURL.hostname) &&
  /^\/square_host_[a-f0-9]{12}_test$/.test(ownerURL.pathname) &&
  ownerURL.hostname === serviceURL.hostname && ownerURL.pathname === serviceURL.pathname && ownerURL.port === serviceURL.port &&
  /^square_role_[a-f0-9]{12}$/.test(role), 'Only the local disposable Square host fixture is permitted');
const owner = new pg.Pool({ connectionString: ownerURL.href });
const restricted = new pg.Pool({ connectionString: serviceURL.href, max: 1, connectionTimeoutMillis: 2000, options: '-c search_path=square_private,pg_catalog' });
let destroyPayload: (() => Promise<unknown>) | undefined;
let closeHost: (() => Promise<unknown>) | undefined;
try {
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
  const healthPath = '/payload-api/square/health';
  assert.equal((await call(healthPath)).status, 401);
  assert.equal((await call(healthPath, { body: {}, headers: { authorization: 'Bearer ' + refreshSecret } })).status, 405);
  const health = await call(healthPath, { headers: { authorization: 'Bearer ' + refreshSecret } });
  assert.equal(health.status, 200);
  const report = await health.json();
  assert.equal(report.status, 'ok');
  assert.equal(report.active, 0);
  assert.equal(typeof report.lastRevocationReceivedAt, 'string');
  assert.ok(Array.isArray(report.configuration) && report.configuration.length > 0);
  assert.ok(!JSON.stringify(report).includes(refreshSecret) && !JSON.stringify(report).includes(signingKey));
  assert.doesNotMatch(JSON.stringify(report), /tenant-|fixture-merchant/);

  // Server-to-server token route (Medusa's Square sync): its own bearer
  // secret, the expected merchant named by the caller, scopes checked.
  {
    const { readSquareHostEnv } = await import('./env.ts');
    const hostConfig = readSquareHostEnv(process.env)!;
    const hostStore = createSquarePostgresStore(scoped, hostConfig.oauth, createSquareTokenCipher(hostConfig.keyring));
    const expires = new Date(Date.now() + 20 * 86400000);
    await hostStore.connect({ organizationId: 'tenant-a', merchantId: 'merchant-token', state: 'active', scopes: ['MERCHANT_PROFILE_READ', 'ITEMS_READ'],
      authorizedAt: new Date(), refreshedAt: new Date(), expiresAt: expires,
      token: { access_token: 'fixture-host-access', refresh_token: 'fixture-host-refresh', merchant_id: 'merchant-token', expires_at: expires.toISOString() } });
    const ask = (authorization: string, body: unknown) => call(tokenPath, { body, headers: { authorization } });
    const good = { organizationId: 'tenant-a', merchantId: 'merchant-token', scopes: ['ITEMS_READ'] };
    assert.equal((await ask('Bearer ' + refreshSecret, good)).status, 401);
    assert.equal((await ask('Bearer ' + serviceSecret, { ...good, extra: true })).status, 400);
    assert.equal((await ask('Bearer ' + serviceSecret, { ...good, merchantId: 'merchant-other' })).status, 403);
    assert.equal((await ask('Bearer ' + serviceSecret, { ...good, organizationId: 'tenant-b' })).status, 403);
    assert.equal((await ask('Bearer ' + serviceSecret, { ...good, scopes: ['PAYMENTS_WRITE'] })).status, 403);
    const issued = await ask('Bearer ' + serviceSecret, good);
    assert.equal(issued.status, 200);
    assert.equal(issued.headers.get('cache-control'), 'private, no-store, max-age=0');
    const json = await issued.json();
    assert.deepEqual({ ...json, expiresAt: undefined }, { accessToken: 'fixture-host-access', merchantId: 'merchant-token', scopes: ['MERCHANT_PROFILE_READ', 'ITEMS_READ'], expiresAt: undefined });
    // Device-token route: this grant lacks the Mobile Payments SDK scopes, so it
    // refuses before any Square call; another merchant or organization too.
    const device = (body: unknown) => call('/payload-api/square/device-token', { body, headers: { authorization: 'Bearer ' + serviceSecret } });
    for (const body of [{ organizationId: 'tenant-a', merchantId: 'merchant-token' }, { organizationId: 'tenant-a', merchantId: 'merchant-other' }, { organizationId: 'tenant-b', merchantId: 'merchant-token' }]) {
      const refused = await device(body);
      assert.equal(refused.status, 403);
      assert.equal(refused.headers.get('cache-control'), 'private, no-store, max-age=0');
    }
    await owner.query("DELETE FROM square_private.square_merchant_connection WHERE organization_id='tenant-a'");
  }

  // Actual locked disconnects under a saturated ONE-connection pool. The
  // authoritative membership lookup must reuse the in-flight transaction.
  const oauth = { environment: 'sandbox', clientId: 'fixture-concurrency', clientSecret: 'fixture-only', redirectUri: origin + square + '/callback' } as const;
  const store = createSquarePostgresStore(scoped, oauth, createSquareTokenCipher({ activeKeyId: 'fixture', keys: { fixture: Buffer.alloc(32, 4) } }));
  const fixtures = ['tenant-a', 'tenant-b'];
  const expiry = new Date(Date.now() + 86400000);
  for (const id of fixtures) {
    const merchantId = 'merchant-' + id;
    await store.connect({ organizationId: id, merchantId, state: 'active', scopes: ['MERCHANT_PROFILE_READ'], authorizedAt: new Date(), refreshedAt: new Date(), expiresAt: expiry,
      token: { access_token: 'fixture-access', refresh_token: 'fixture-refresh', merchant_id: merchantId, expires_at: expiry.toISOString() } });
  }
  const merchantCalls: string[] = [];
  const service = createSquareMerchantService({ config: oauth, store,
    canManageMerchant: async (actor) => {
      const found = await scoped.query<{ role: string }>('SELECT role FROM square_private.square_host_membership WHERE organization_id=$1 AND user_id=$2', [actor.organizationId, Number(actor.userId)]);
      return found.rows[0]?.role === 'owner';
    },
    request: async (input, init) => {
      assert.equal(String(input), 'https://connect.squareupsandbox.com/oauth2/revoke');
      merchantCalls.push(JSON.parse(String(init?.body)).merchant_id);
      return Response.json({ success: true });
    },
  });
  await Promise.all([
    service.disconnect({ organizationId: 'tenant-a', userId: String(seller.id), sessionId: 'fixture-a' }),
    service.disconnect({ organizationId: 'tenant-b', userId: String(outsider.id), sessionId: 'fixture-b' }),
  ]);
  assert.deepEqual(merchantCalls.sort(), ['merchant-tenant-a', 'merchant-tenant-b']);
  for (const id of fixtures) assert.equal((await store.get(id))?.state, 'disconnected');

  // The real pg Pool listener must handle an idle connection error without
  // rethrowing or exposing a secret-bearing provider/driver error.
  const { createSquareHost } = await import('./host.ts');
  const { readSquareHostEnv } = await import('./env.ts');
  const idlePool = new pg.Pool({ connectionString: serviceURL.href, max: 1, options: '-c search_path=square_private,pg_catalog' });
  const idleHost = createSquareHost(readSquareHostEnv(process.env)!, idlePool);
  try {
    assert.ok(idlePool.listenerCount('error') > 0);
    assert.doesNotThrow(() => idlePool.emit('error', new Error('fixture idle failure')));
    assert.equal((await idlePool.query('SELECT 1 AS n')).rows[0]?.n, 1);
  } finally { await idleHost.close(); }
  assert.ok(idlePool.listenerCount('error') > 0, 'pool must handle late socket errors after shutdown');
  assert.doesNotThrow(() => idlePool.emit('error', new Error('fixture late socket failure')));

  console.log('Square host fixture assertions passed');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  try {
    await closeHost?.();
    await destroyPayload?.();
    await restricted.end();
    await owner.end();
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
// The harness owns the database and waits for this process to exit before
// dropping it. This explicitly terminates any library-owned idle test pools.
process.exit(process.exitCode === 1 ? 1 : 0);
