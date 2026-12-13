// Payload, Better Auth and the wishlist endpoints against a real Postgres. Runs
// when ATELIER_TEST_DATABASE_URL names a database this test may wipe (its
// "payload" schema is dropped first); skips otherwise. CI provides one as a
// service container; locally, point it at a scratch database, never Neon
// production.
//
// Requests go through `handlePayloadRequest` (src/handler.ts), the function
// `apps/web/app/payload-api/[...slug]/route.ts` calls.
import assert from 'node:assert/strict';
import { createHmac, createPublicKey, verify } from 'node:crypto';
import { after, before, describe, it } from 'node:test';
import type { Payload, SanitizedConfig } from 'payload';
import type { MarkerStore } from '../business/claim.ts';
import { parseEntitlementCheck } from '@acme/entitlements/contract';
import { applyTestEnv, TEST_ENV } from './load-config.ts';

const databaseUrl = process.env.ATELIER_TEST_DATABASE_URL;

/**
 * The test drops the "payload" schema, so it refuses any database that is not
 * a local one named *_test, whatever the variable says.
 */
function assertThrowaway(url: string): void {
  const parsed = new URL(url);
  const local = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(parsed.hostname);
  if (!local || !/_test$/.test(parsed.pathname)) {
    throw new Error(`ATELIER_TEST_DATABASE_URL must name a local database ending in _test; got host ${parsed.hostname}, database ${parsed.pathname}.`);
  }
}
const ORIGIN = TEST_ENV.BETTER_AUTH_URL;
const FAKE_STRIPE_KEY = 'sk_' + 'test_AtelierFakeKeyNeverValid0001';
const FAKE_WHSEC = 'whsec' + '_AtelierFakeSigningSecret0001';
/** Made-up RevenueCat values: the REST API is faked below, nothing reaches RevenueCat. */
const FAKE_RC_AUTH = 'Bearer ' + 'atelier-fake-revenuecat-webhook-header-0001';
const FAKE_RC_KEY = 'sk_' + 'AtelierFakeRevenueCatSecret0001';
/** apps/admin-vite in development (auth/env.ts `adminURL`). */
const ADMIN_ORIGIN = 'http://localhost:5174';
const STAFF_PASSWORD = 'staff horse battery staple';

/** RFC 6238 TOTP (SHA-1, 6 digits, 30 s), the authenticator-app default Better Auth issues. */
function totp(base32Secret: string, at = Date.now()): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const char of base32Secret.replace(/=+$/, '').toUpperCase()) bits += alphabet.indexOf(char).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 1000 / 30)));
  const digest = createHmac('sha1', key).update(counter).digest();
  const offset = digest[digest.length - 1]! & 0xf;
  const code = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, '0');
}
/** Sign-up email that the test-only hook below refuses with a Payload APIError. */
const REFUSED_EMAIL = 'refused@example.com';
/** Profile name that the same hook refuses on update. */
const REFUSED_NAME = 'Refused By Hook';

type Jar = Map<string, string>;

function remember(jar: Jar, response: Response): void {
  for (const cookie of response.headers.getSetCookie()) {
    const [pair] = cookie.split(';');
    const at = pair!.indexOf('=');
    jar.set(pair!.slice(0, at), pair!.slice(at + 1));
  }
}

describe('Payload and Better Auth on Postgres', { skip: databaseUrl === undefined ? 'ATELIER_TEST_DATABASE_URL is not set' : false }, () => {
  let config: SanitizedConfig;
  let payload: Payload;
  let handlePayloadRequest: typeof import('../handler.ts').handlePayloadRequest;

  async function call(path: string, init: { method?: string; body?: unknown; jar?: Jar; headers?: Record<string, string> } = {}): Promise<Response> {
    const headers = new Headers({ origin: ORIGIN, ...init.headers });
    if (init.body !== undefined) headers.set('content-type', 'application/json');
    if (init.jar !== undefined && init.jar.size > 0) headers.set('cookie', [...init.jar].map(([k, v]) => `${k}=${v}`).join('; '));
    const response = await handlePayloadRequest(
      new Request(`${ORIGIN}${path}`, {
        method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
        headers,
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      }),
    );
    if (init.jar !== undefined) remember(init.jar, response);
    return response;
  }

  async function signUp(email: string, jar: Jar = new Map()): Promise<{ jar: Jar; response: Response }> {
    const response = await call('/payload-api/auth/sign-up/email', { body: { email, password: 'correct horse battery', name: 'Test Customer' }, jar });
    return { jar, response };
  }

  before(async () => {
    assertThrowaway(databaseUrl!);
    // Set outright: applyTestEnv keeps a DATABASE_URL already in the
    // environment, and the schema drop below must hit the checked database.
    process.env.DATABASE_URL = databaseUrl!;
    // Made-up test-mode values: the webhook is verified locally against
    // this secret, and no test here reaches Stripe's API.
    applyTestEnv({ STRIPE_SECRET_KEY: FAKE_STRIPE_KEY, STRIPE_WEBHOOKS_SIGNING_SECRET: FAKE_WHSEC, REVENUECAT_WEBHOOK_AUTH_HEADER: FAKE_RC_AUTH, REVENUECAT_SECRET_API_KEY: FAKE_RC_KEY });
    const payloadModule = await import('payload');
    ({ handlePayloadRequest } = await import('../handler.ts'));
    const { default: built } = await import('../payload.config.ts');
    config = await built;
    // Test-only: a users hook that throws Payload's base APIError for one
    // address, the case patches/better-call and @better-auth/core fix.
    const users = config.collections.find((c) => c.slug === 'users')!;
    users.hooks.beforeChange = [
      ...(users.hooks.beforeChange ?? []),
      ({ data }) => {
        if (data?.email === REFUSED_EMAIL || data?.name === REFUSED_NAME) throw new payloadModule.APIError('Refused by a test hook.', 400);
        return data;
      },
    ];
    payload = await payloadModule.getPayload({ config });
    const { sql } = await import('@payloadcms/db-postgres');
    const db = payload.db;
    // The concierge migrations create a schema outside "payload"; drop it too so they rerun.
    await db.drizzle.execute(sql`DROP SCHEMA IF EXISTS "atelier_concierge" CASCADE`);
    await db.drizzle.execute(sql`DROP SCHEMA IF EXISTS "payload" CASCADE`);
    const { migrations } = await import('../migrations/index.ts');
    await payload.db.migrate({ migrations: migrations as never });
  });

  after(async () => {
    await payload?.destroy();
  });

  it('records the business that owns the database and refuses another business against it', async () => {
    const { DEPLOYMENT_MARKER_KEY, DeploymentMismatchError, claimDeployment } = await import('../business/claim.ts');
    const { postgresMarkerStore } = await import('../business/marker-postgres.ts');
    const store = postgresMarkerStore(payload.db);
    // getPayload ran before the migrations above, so start-up skipped the claim; run it now as a restart would.
    await payload.kv.delete(DEPLOYMENT_MARKER_KEY);
    await config.onInit?.(payload);
    const marker = await payload.kv.get<{ slug: string; industry: string }>(DEPLOYMENT_MARKER_KEY);
    assert.deepEqual([marker?.slug, marker?.industry], ['atelier', 'furniture']);
    assert.equal(await claimDeployment(store, { slug: 'atelier', industry: 'furniture' }), 'confirmed');
    await assert.rejects(claimDeployment(store, { slug: 'lunch-counter', industry: 'restaurant' }), DeploymentMismatchError);
    assert.equal((await payload.kv.get<{ slug: string }>(DEPLOYMENT_MARKER_KEY))?.slug, 'atelier');
    // The marker is not reachable over REST: Payload's KV collection denies every access.
    const response = await call('/payload-api/payload-kv');
    assert.notEqual(response.status, 200);
  });

  it('atomically claims one business even when both startup readers saw no marker', async () => {
    const { DEPLOYMENT_MARKER_KEY, DeploymentMismatchError, claimDeployment, readDeploymentMarker } = await import('../business/claim.ts');
    const { postgresMarkerStore } = await import('../business/marker-postgres.ts');
    const store = postgresMarkerStore(payload.db);
    await payload.kv.delete(DEPLOYMENT_MARKER_KEY);
    try {
      let arrivals = 0;
      let release!: () => void;
      const barrier = new Promise<void>((resolve) => { release = resolve; });
      const racing: MarkerStore = {
        async get() {
          const marker = await store.get();
          if (++arrivals <= 2) {
            if (arrivals === 2) release();
            await barrier;
          }
          return marker;
        },
        compareAndSet: store.compareAndSet,
      };
      const businesses = [{ slug: 'atelier', industry: 'furniture' }, { slug: 'lunch-counter', industry: 'restaurant' }] as const;
      const results = await Promise.allSettled(businesses.map((profile) => claimDeployment(racing, profile)));
      const winners = results.flatMap((result, i) => result.status === 'fulfilled' ? [i] : []);
      assert.equal(winners.length, 1);
      const loser = results[1 - winners[0]!];
      assert.ok(loser?.status === 'rejected' && loser.reason instanceof DeploymentMismatchError);
      assert.equal((await readDeploymentMarker(store))?.slug, businesses[winners[0]!]?.slug);
    } finally {
      await payload.kv.delete(DEPLOYMENT_MARKER_KEY);
      await config.onInit?.(payload);
    }
  });

  it('answers the health check', async () => {
    const response = await call('/payload-api/auth/ok');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
  });

  it('signs a customer up and in by email, and Payload sees the same session', async () => {
    const { jar, response } = await signUp('first@example.com');
    assert.equal(response.status, 200, await response.clone().text());
    const me = await call('/payload-api/users/me', { jar });
    const body = (await me.json()) as { user: { email: string; role: string } };
    assert.equal(body.user.email, 'first@example.com');
    assert.equal(body.user.role, 'customer');

    const fresh: Jar = new Map();
    const signIn = await call('/payload-api/auth/sign-in/email', { body: { email: 'first@example.com', password: 'correct horse battery' }, jar: fresh });
    assert.equal(signIn.status, 200);
    const session = (await (await call('/payload-api/auth/get-session', { jar: fresh })).json()) as { user: { email: string } };
    assert.equal(session.user.email, 'first@example.com');
  });

  it('keeps a signup phone private and lets only its owner read, change or clear it', async () => {
    const path = '/payload-api/users/profile-phone';
    const jar: Jar = new Map();
    const email = 'private-phone@example.com';
    const signup = await call('/payload-api/auth/sign-up/email', { jar, body: {
      email, password: 'correct horse battery', name: 'Phone Owner', profilePhone: '(212) 555-0123',
    } });
    assert.equal(signup.status, 200, await signup.clone().text());
    assert.equal(Object.hasOwn((await signup.json()).user, 'profilePhone'), false);
    assert.equal((await call(path)).status, 401);
    const saved = await call(path, { jar });
    // The hosted handler also sets max-age=0 on private Payload responses.
    assert.match(saved.headers.get('cache-control') ?? '', /^private, no-store\b/);
    assert.deepEqual(await saved.json(), { profilePhone: '+12125550123' });
    const session = await (await call('/payload-api/auth/get-session', { jar })).json();
    assert.equal(Object.hasOwn(session.user, 'profilePhone'), false);
    const me = await (await call('/payload-api/users/me', { jar })).json();
    assert.equal(Object.hasOwn(me.user, 'profilePhone'), false);
    const update = (body: Record<string, unknown>) => call(path, { jar, method: 'PATCH', body });
    assert.equal((await update({ profilePhone: 'test' })).status, 400);
    assert.equal((await update({ profilePhone: '+442079460000', id: me.user.id })).status, 400);
    assert.deepEqual(await (await update({ profilePhone: '+44 20 7946 0000' })).json(), { profilePhone: '+442079460000' });
    const fresh: Jar = new Map();
    assert.equal((await call('/payload-api/auth/sign-in/email', { jar: fresh, body: { email, password: 'correct horse battery' } })).status, 200);
    assert.deepEqual(await (await call(path, { jar: fresh })).json(), { profilePhone: '+442079460000' });
    const { jar: other } = await signUp('other-private-phone@example.com');
    assert.deepEqual(await (await call(path, { jar: other })).json(), { profilePhone: null });
    assert.deepEqual(await (await update({ profilePhone: '' })).json(), { profilePhone: null });
    assert.deepEqual(await (await call(path, { jar: fresh })).json(), { profilePhone: null });
  });

  it('gives a native client a bearer token that works on Better Auth and Payload routes', async () => {
    await signUp('native@example.com');
    const signIn = await call('/payload-api/auth/sign-in/email', {
      body: { email: 'native@example.com', password: 'correct horse battery' },
      headers: { origin: 'spatialstarter://' },
    });
    assert.equal(signIn.status, 200);
    const token = signIn.headers.get('set-auth-token');
    assert.ok(token, 'sign-in did not answer with set-auth-token');
    const bearer = { authorization: `Bearer ${token}`, origin: 'spatialstarter://' };
    const session = (await (await call('/payload-api/auth/get-session', { headers: bearer })).json()) as { user: { email: string } } | null;
    assert.equal(session?.user.email, 'native@example.com');
    const me = (await (await call('/payload-api/users/me', { headers: bearer })).json()) as { user: { email: string } | null };
    assert.equal(me.user?.email, 'native@example.com');
  });

  it('protects the admin workspace for cookie and bearer sessions and revokes a live session after demotion', async () => {
    const path = '/payload-api/admin-workspace/overview';
    const directoryPath = '/payload-api/admin-workspace/customers';
    const searchPath = `${directoryPath}/search`;
    assert.equal((await call(path)).status, 401);
    assert.equal((await call(directoryPath)).status, 401);
    const email = 'workspace-fixture@example.com';
    const { jar, response: signedUp } = await signUp(email);
    assert.equal(signedUp.status, 200, await signedUp.clone().text());
    const me = await (await call('/payload-api/users/me', { jar })).json() as { user: { id: number } };
    assert.equal((await call(path, { jar })).status, 403);
    const setRole = (role: 'admin' | 'ops') => payload.update({
      collection: 'users', id: me.user.id, data: { role }, overrideAccess: true,
    });
    await setRole('ops');
    assert.equal((await call(path, { jar })).status, 403);
    assert.equal((await call(directoryPath, { jar })).status, 403);
    await setRole('admin');
    const customerEmail = 'directory_fixture@example.com';
    const { response: createdCustomer } = await signUp(customerEmail);
    assert.equal(createdCustomer.status, 200, await createdCustomer.clone().text());
    const decoy = await signUp('directoryXfixture@example.com');
    assert.equal(decoy.response.status, 200, await decoy.response.clone().text());
    const signIn = await call('/payload-api/auth/sign-in/email', {
      body: { email, password: 'correct horse battery' }, headers: { origin: 'spatialstarter://' },
    });
    const token = signIn.headers.get('set-auth-token');
    assert.ok(token);
    const native = { authorization: `Bearer ${token}`, origin: 'spatialstarter://' };
    for (const client of [{ jar }, { headers: native }]) {
      const authorized = await call(path, client);
      assert.equal(authorized.status, 200, await authorized.clone().text());
      assert.match(authorized.headers.get('cache-control') ?? '', /no-store/);
      const result = await authorized.json() as Record<string, unknown>;
      assert.deepEqual(Object.keys(result).sort(), ['bookedConsultations', 'failedWebhookEvents', 'principalId']);
      assert.equal(result.principalId, String(me.user.id));

      const directory = await call(`${directoryPath}?page=1`, client);
      assert.equal(directory.status, 200, await directory.clone().text());
      assert.match(directory.headers.get('cache-control') ?? '', /no-store/);
      const listing = await directory.json() as { principalId: string; page: number; customers: { id: string; name: string; email: string }[] };
      assert.equal(listing.principalId, String(me.user.id));
      assert.equal(listing.page, 1);
      assert.ok(listing.customers.some(row => row.email === customerEmail));
      assert.ok(listing.customers.every(row => row.email !== email && Object.keys(row).sort().join(',') === 'email,id,name'));
      const search = await call(searchPath, { ...client, body: { page: 1, term: ' DIRECTORY_fixture ' } });
      assert.equal(search.status, 200, await search.clone().text());
      assert.match(search.headers.get('cache-control') ?? '', /no-store/);
      const matches = await search.json() as typeof listing;
      assert.equal(matches.principalId, String(me.user.id));
      assert.deepEqual(matches.customers.map(row => row.email), [customerEmail]);
      assert.equal((await call(searchPath, { ...client, body: { page: 10001, term: 'directory' } })).status, 400);
      const names = await call(searchPath, { ...client, body: { page: 1, term: 'test customer' } });
      assert.equal(names.status, 200, await names.clone().text());
      assert.ok((await names.json() as typeof listing).customers.some(row => row.email === customerEmail));
      assert.ok(!(await call(searchPath, { ...client, body: { page: 2, term: 'directory_fixture' } })
        .then(r => r.json()) as typeof listing).customers.length);
    }
    await setRole('ops');
    assert.equal((await call(path, { jar })).status, 403);
    assert.equal((await call(path, { headers: native })).status, 403);
    assert.equal((await call(directoryPath, { jar })).status, 403);
    assert.equal((await call(directoryPath, { headers: native })).status, 403);
    assert.equal((await call(searchPath, { headers: native, body: { page: 1, term: 'directory' } })).status, 403);
  });

  it('refuses a cookie-carrying auth call from an untrusted origin', async () => {
    const { jar } = await signUp('origin@example.com');
    const response = await call('/payload-api/auth/sign-out', { jar, body: {}, headers: { origin: 'https://evil.example' } });
    assert.equal(response.status, 403);
  });

  it('never lets a sign-up choose its role', async () => {
    const response = await call('/payload-api/auth/sign-up/email', { body: { email: 'climber@example.com', password: 'correct horse battery', name: 'X', role: 'admin' } });
    // Better Auth 1.7 drops an `input: false` field from the body and creates
    // the account with the default role.
    assert.equal(response.status, 200, await response.clone().text());
    const users = await payload.find({ collection: 'users', where: { email: { equals: 'climber@example.com' } }, overrideAccess: true });
    assert.equal(users.totalDocs, 1);
    assert.equal(users.docs[0]?.role, 'customer');
  });

  it('keeps email changes out of Payload REST', async () => {
    const { jar } = await signUp('keeps-email@example.com');
    const me = (await (await call('/payload-api/users/me', { jar })).json()) as { user: { id: number } };
    await call(`/payload-api/users/${me.user.id}`, { jar, method: 'PATCH', body: { email: 'taken-over@example.com', name: 'New Name' } });
    const row = await payload.findByID({ collection: 'users', id: me.user.id, overrideAccess: true });
    assert.equal(row.email, 'keeps-email@example.com');
    assert.equal(row.name, 'New Name');
  });

  it('refuses a cross-site write to Payload REST that rides the session cookie', async () => {
    const { jar } = await signUp('csrf@example.com');
    const fromElsewhere = await call('/payload-api/wishlists/toggle', { jar, body: { productId: 'prod_01CSRF', saved: true }, headers: { origin: 'https://evil.example' } });
    assert.equal(fromElsewhere.status, 403);
    const headers = new Headers({ 'content-type': 'application/json', 'sec-fetch-site': 'cross-site', cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    const noOrigin = await handlePayloadRequest(new Request(`${ORIGIN}/payload-api/wishlists/toggle`, { method: 'POST', headers, body: JSON.stringify({ productId: 'prod_01CSRF', saved: true }) }));
    assert.equal(noOrigin.status, 403);
    const mine = (await (await call('/payload-api/wishlists/mine', { jar })).json()) as { wishlist: { productIds: string[] } };
    assert.deepEqual(mine.wishlist.productIds, []);
  });

  it('deletes a user who still has a session and a wishlist', async () => {
    const { jar } = await signUp('leaving@example.com');
    assert.equal((await call('/payload-api/wishlists/toggle', { jar, body: { productId: 'prod_01LEAVING', saved: true } })).status, 200);
    const user = await payload.find({ collection: 'users', where: { email: { equals: 'leaving@example.com' } }, overrideAccess: true });
    await payload.delete({ collection: 'users', id: user.docs[0]!.id, overrideAccess: true });
    const left = await payload.find({ collection: 'sessions', where: { user: { equals: user.docs[0]!.id } }, overrideAccess: true });
    assert.equal(left.totalDocs, 0);
  });

  it('refuses a wrong password with 401', async () => {
    await signUp('second@example.com');
    const response = await call('/payload-api/auth/sign-in/email', { body: { email: 'second@example.com', password: 'wrong password here' } });
    assert.equal(response.status, 401);
  });

  // patches/@better-auth__core@1.7.30.patch. Unpatched, sign-up answers 200
  // with no body and no account: the client believes it signed up.
  it('answers sign-up with an error, not "200" with an empty body, when a Payload APIError escapes the adapter', async () => {
    const { response } = await signUp(REFUSED_EMAIL);
    assert.equal(response.status, 422);
    const users = await payload.find({ collection: 'users', where: { email: { equals: REFUSED_EMAIL } }, overrideAccess: true });
    assert.equal(users.totalDocs, 0);
  });

  // patches/better-call@1.4.9.patch. Better Auth's update-user does not catch
  // adapter errors, so the error reaches better-call's router; unpatched it
  // answers 200 with no body although nothing was saved.
  it('answers update-user with 500, not "200" with an empty body, when a Payload APIError escapes the adapter', async () => {
    const { jar } = await signUp('rename@example.com');
    const response = await call('/payload-api/auth/update-user', { jar, body: { name: REFUSED_NAME } });
    assert.equal(response.status, 500);
    const users = await payload.find({ collection: 'users', where: { email: { equals: 'rename@example.com' } }, overrideAccess: true });
    assert.equal(users.docs[0]?.name, 'Test Customer');
  });

  it('publishes a JWKS whose key verifies the session JWT', async () => {
    const { jar } = await signUp('jwt@example.com');
    const tokenResponse = await call('/payload-api/auth/token', { jar });
    assert.equal(tokenResponse.status, 200);
    const { token } = (await tokenResponse.json()) as { token: string };

    const jwksResponse = await call('/payload-api/auth/jwks');
    assert.equal(jwksResponse.status, 200);
    const { keys } = (await jwksResponse.json()) as { keys: Record<string, string>[] };
    assert.equal(keys.length, 1);
    const key = keys[0]!;
    assert.equal(key.kty, 'OKP');
    assert.equal(key.crv, 'Ed25519');
    assert.equal(key.d, undefined, 'the JWKS must not publish the private key');
    assert.equal((key as Record<string, unknown>).privateKey, undefined);

    const [header, claims, signature] = token.split('.') as [string, string, string];
    const head = JSON.parse(Buffer.from(header, 'base64url').toString()) as { alg: string; kid: string };
    assert.equal(head.alg, 'EdDSA');
    assert.equal(head.kid, key.kid);
    const publicKey = createPublicKey({ key: key as never, format: 'jwk' });
    assert.ok(verify(null, Buffer.from(`${header}.${claims}`), publicKey, Buffer.from(signature, 'base64url')), 'signature does not verify');
    const body = JSON.parse(Buffer.from(claims, 'base64url').toString()) as Record<string, unknown>;
    assert.equal(body.iss, ORIGIN);
    assert.equal(body.aud, ORIGIN);
    assert.equal(body.email, 'jwt@example.com');
    assert.equal(body.role, 'customer');
    assert.equal(typeof body.sub, 'string');

    // The key row lives in the `jwks` collection, not a double-s `jwkss`.
    const rows = await payload.find({ collection: 'jwks', overrideAccess: true });
    assert.equal(rows.totalDocs, 1);
  });

  describe('Medusa customer link (prompt 3 M2)', () => {
    const MEDUSA = 'https://medusa.test';
    const realFetch = globalThis.fetch;
    /** What the stand-in Medusa answers for GET /store/identity/me, by customer token. */
    const identities = new Map<string, { status: number; body?: unknown }>();
    let sawKey: string | null = null;
    // Split so no key-shaped literal sits in the source (push protection).
    const PUBLISHABLE_KEY = 'pk_' + 'test_placeholder';

    before(() => {
      process.env.MEDUSA_BACKEND_URL = MEDUSA;
      process.env.MEDUSA_PUBLISHABLE_KEY = PUBLISHABLE_KEY;
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
        if (url.origin !== MEDUSA) return realFetch(input, init);
        assert.equal(url.pathname, '/store/identity/me');
        const headers = new Headers(init?.headers);
        sawKey = headers.get('x-publishable-api-key');
        const answer = identities.get(headers.get('authorization')?.replace(/^Bearer /, '') ?? '') ?? { status: 401 };
        return Response.json(answer.body ?? { message: 'Unauthorized' }, { status: answer.status });
      }) as typeof fetch;
    });

    after(() => {
      globalThis.fetch = realFetch;
      delete process.env.MEDUSA_BACKEND_URL;
      delete process.env.MEDUSA_PUBLISHABLE_KEY;
    });

    async function customer(email: string) {
      const { jar } = await signUp(email);
      const me = (await (await call('/payload-api/users/me', { jar })).json()) as { user: { id: number } };
      return { jar, id: me.user.id };
    }

    it('projects CRM history only for the customer or an admin', async () => {
      const first = await customer('crm-first@example.com');
      const second = await customer('crm-second@example.com');
      const advisor = await customer('crm-advisor@example.com');
      const admin = await customer('crm-admin@example.com');
      const adminUser = await payload.update({ collection: 'users', id: admin.id, data: { role: 'admin' }, overrideAccess: true });
      await payload.update({ collection: 'users', id: advisor.id, data: { role: 'sales-rep' }, overrideAccess: true });
      await payload.update({
        collection: 'users',
        id: first.id,
        data: { medusaCustomerId: 'cus_01CRMTESTNOTAPUBLICID001' },
        overrideAccess: true,
      });
      const startsAt = new Date(Date.now() + 86_400_000).toISOString();
      const endsAt = new Date(Date.parse(startsAt) + 30 * 60_000).toISOString();

      async function activityFor(id: number) {
        const conversation = await payload.create({
          collection: 'conversations',
          data: { subject: 'Private conversation', topic: 'sales', customer: id, staff: advisor.id, status: 'open' },
          overrideAccess: true,
        });
        const quote = await payload.create({
          collection: 'quotes',
          data: {
            title: 'Private quote title', note: 'Private quote note', customer: id,
            staff: advisor.id, conversation: conversation.id, status: 'sent',
            medusaDraftOrderId: 'order_crm_draft_' + id, currencyCode: 'usd', total: 25, expiresAt: endsAt,
          },
          overrideAccess: true,
        });
        const appointment = await payload.create({
          collection: 'consultation-slots',
          data: {
            staff: advisor.id, customer: id, conversation: conversation.id, status: 'booked',
            note: 'Private appointment note', startsAt, endsAt,
          },
          req: { user: { ...adminUser, collection: 'users' } },
          overrideAccess: true,
        });
        return { quote, appointment };
      }

      const own = await activityFor(first.id);
      await activityFor(second.id);

      const path = `/payload-api/users/${first.id}/crm-summary`;
      const ownResult = await call(path, { jar: first.jar });
      assert.equal(ownResult.status, 200, await ownResult.clone().text());
      assert.match(ownResult.headers.get('cache-control') ?? '', /\bno-store\b/);
      const expected = {
        customer: { id: first.id, name: 'Test Customer', commerceLinked: true },
        quotes: { items: [{ id: own.quote.id, createdAt: own.quote.createdAt, status: 'sent', expiresAt: endsAt }], hasMore: false },
        appointments: { items: [{ id: own.appointment.id, startsAt, endsAt, status: 'booked' }], hasMore: false },
      };
      assert.deepEqual(await ownResult.json(), expected);
      const adminResult = await call(path, { jar: admin.jar });
      assert.equal(adminResult.status, 200, await adminResult.clone().text());
      assert.deepEqual(await adminResult.json(), expected);
      assert.equal((await call(path, { jar: second.jar })).status, 404);
      assert.equal((await call(path, { jar: advisor.jar })).status, 404);
      assert.equal((await call(path)).status, 401);
      assert.equal((await call('/payload-api/users/2147483648/crm-summary', { jar: admin.jar })).status, 404);
    });

    it('puts the name and whether the email is verified in the session JWT, for Medusa', async () => {
      const { jar } = await customer('named-jwt@example.com');
      const { token } = (await (await call('/payload-api/auth/token', { jar })).json()) as { token: string };
      const claims = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()) as Record<string, unknown>;
      assert.equal(claims.name, 'Test Customer');
      assert.equal(claims.email_verified, false);
    });

    it("records the customer id once Medusa confirms the token is the user's own", async () => {
      const ada = await customer('link-ada@example.com');
      identities.set('ada-token', { status: 200, body: { customer_id: 'cus_01ADA0000000000000000000', better_auth_user_id: String(ada.id) } });
      const linked = await call('/payload-api/users/medusa-link', { jar: ada.jar, body: { token: 'ada-token' } });
      assert.equal(linked.status, 200);
      assert.equal(sawKey, PUBLISHABLE_KEY);
      const row = await payload.findByID({ collection: 'users', id: ada.id, overrideAccess: true });
      assert.equal(row.medusaCustomerId, 'cus_01ADA0000000000000000000');
      // Linking again is harmless.
      assert.equal((await call('/payload-api/users/medusa-link', { jar: ada.jar, body: { token: 'ada-token' } })).status, 200);
    });

    it("refuses another user's Medusa token, a token Medusa rejects, a bad body and no session", async () => {
      const eve = await customer('link-eve@example.com');
      identities.set('someone-elses', { status: 200, body: { customer_id: 'cus_01OTHER00000000000000000', better_auth_user_id: String(eve.id + 1000) } });
      assert.equal((await call('/payload-api/users/medusa-link', { jar: eve.jar, body: { token: 'someone-elses' } })).status, 403);
      assert.equal((await call('/payload-api/users/medusa-link', { jar: eve.jar, body: { token: 'unknown-to-medusa' } })).status, 403);
      assert.equal((await call('/payload-api/users/medusa-link', { jar: eve.jar, body: { nope: true } })).status, 400);
      assert.equal((await call('/payload-api/users/medusa-link', { body: { token: 'someone-elses' } })).status, 401);
      const row = await payload.findByID({ collection: 'users', id: eve.id, overrideAccess: true });
      assert.equal(row.medusaCustomerId ?? null, null);
    });

    it('lets no REST write set the customer id, not even an admin', async () => {
      const mallory = await customer('link-mallory@example.com');
      await call(`/payload-api/users/${mallory.id}`, { jar: mallory.jar, method: 'PATCH', body: { medusaCustomerId: 'cus_01STOLEN0000000000000000' } });
      const row = await payload.findByID({ collection: 'users', id: mallory.id, overrideAccess: true });
      assert.equal(row.medusaCustomerId ?? null, null);
      // An admin acting through access control (as REST would) cannot set it either.
      const asAdmin = await payload.update({
        collection: 'users',
        id: mallory.id,
        data: { medusaCustomerId: 'cus_01STOLEN0000000000000000' },
        user: { id: mallory.id, role: 'admin', collection: 'users' } as never,
        overrideAccess: false,
      });
      assert.equal(asAdmin.medusaCustomerId ?? null, null);
    });

    it('answers 503 when this deployment has no Medusa', async () => {
      const { jar } = await customer('link-nostore@example.com');
      delete process.env.MEDUSA_BACKEND_URL;
      try {
        assert.equal((await call('/payload-api/users/medusa-link', { jar, body: { token: 't' } })).status, 503);
        // Plain http to a remote host would carry the token in clear text: refused the same way.
        process.env.MEDUSA_BACKEND_URL = 'http://medusa.test';
        assert.equal((await call('/payload-api/users/medusa-link', { jar, body: { token: 't' } })).status, 503);
      } finally {
        process.env.MEDUSA_BACKEND_URL = MEDUSA;
      }
    });
  });

  it('refuses the token route without a session', async () => {
    const response = await call('/payload-api/auth/token');
    assert.equal(response.status, 401);
  });

  it('saves and removes products in the signed-in customer wishlist', async () => {
    const { jar } = await signUp('wishlist@example.com');
    const empty = await call('/payload-api/wishlists/mine', { jar });
    assert.equal(empty.status, 200);
    assert.deepEqual(await empty.json(), { wishlist: { productIds: [] } });

    for (const productId of ['prod_01SOFA', 'prod_01LAMP']) {
      assert.equal((await call('/payload-api/wishlists/toggle', { jar, body: { productId, saved: true } })).status, 200);
    }
    // Saving again changes nothing.
    const again = await call('/payload-api/wishlists/toggle', { jar, body: { productId: 'prod_01SOFA', saved: true } });
    assert.deepEqual(await again.json(), { wishlist: { productIds: ['prod_01SOFA', 'prod_01LAMP'] } });
    const removed = await call('/payload-api/wishlists/toggle', { jar, body: { productId: 'prod_01SOFA', saved: false } });
    assert.deepEqual(await removed.json(), { wishlist: { productIds: ['prod_01LAMP'] } });

    const mine = await call('/payload-api/wishlists/mine', { jar });
    assert.match(mine.headers.get('cache-control') ?? '', /^private, no-store\b/);
    assert.deepEqual(await mine.json(), { wishlist: { productIds: ['prod_01LAMP'] } });
    const rows = await payload.find({ collection: 'wishlists', overrideAccess: true, where: { 'customer.email': { equals: 'wishlist@example.com' } } });
    assert.equal(rows.totalDocs, 1);
  });

  it('keeps one wishlist per customer under concurrent toggles, losing no product', async () => {
    const { jar } = await signUp('wishlist-race@example.com');
    const ids = Array.from({ length: 6 }, (_, i) => `prod_01RACE${i}`);
    const results = await Promise.all(ids.map((productId) => call('/payload-api/wishlists/toggle', { jar, body: { productId, saved: true } })));
    assert.deepEqual(results.map((r) => r.status), [200, 200, 200, 200, 200, 200]);
    const mine = (await (await call('/payload-api/wishlists/mine', { jar })).json()) as { wishlist: { productIds: string[] } };
    assert.deepEqual(mine.wishlist.productIds.sort(), ids);
    const rows = await payload.find({ collection: 'wishlists', overrideAccess: true, where: { 'customer.email': { equals: 'wishlist-race@example.com' } } });
    assert.equal(rows.totalDocs, 1);
  });

  it('refuses a toggle without a session or with a bad body', async () => {
    assert.equal((await call('/payload-api/wishlists/mine')).status, 401);
    assert.equal((await call('/payload-api/wishlists/toggle', { body: { productId: 'prod_01X', saved: true } })).status, 401);
    const { jar } = await signUp('wishlist-badbody@example.com');
    assert.equal((await call('/payload-api/wishlists/toggle', { jar, body: { productId: 'variant_01X', saved: true } })).status, 400);
    assert.equal((await call('/payload-api/wishlists/toggle', { jar, body: { productId: 'prod_01X', saved: 'yes' } })).status, 400);
    const huge = await call('/payload-api/wishlists/toggle', { jar, body: { productId: 'prod_01X', saved: true, pad: 'x'.repeat(5_000) } });
    assert.equal(huge.status, 413);
  });

  it("keeps a wishlist's REST routes to its owner", async () => {
    const a = await signUp('wishlist-a@example.com');
    const b = await signUp('wishlist-b@example.com');
    await call('/payload-api/wishlists/toggle', { jar: a.jar, body: { productId: 'prod_01SECRET', saved: true } });
    const row = (await payload.find({ collection: 'wishlists', overrideAccess: true, where: { 'customer.email': { equals: 'wishlist-a@example.com' } } })).docs[0]!;

    assert.equal((await call(`/payload-api/wishlists/${row.id}`, { jar: a.jar })).status, 200);
    assert.equal((await call(`/payload-api/wishlists/${row.id}`, { jar: b.jar })).status, 404);
    assert.equal((await call(`/payload-api/wishlists/${row.id}`)).status, 403);
    const list = (await (await call('/payload-api/wishlists', { jar: b.jar })).json()) as { docs: unknown[] };
    assert.deepEqual(list.docs, []);
    // The owner has no direct write either: toggles hold the per-customer lock.
    assert.equal((await call(`/payload-api/wishlists/${row.id}`, { jar: a.jar, method: 'PATCH', body: { items: [] } })).status, 403);
  });

  it('refuses REST user creation to anyone but an admin', async () => {
    const { jar } = await signUp('rest@example.com');
    const response = await call('/payload-api/users', { jar, body: { email: 'made@example.com', role: 'admin' } });
    assert.equal(response.status, 403);
  });

  // ---- PR 4: webhook processor, Stripe plugin, audit log -------------------

  async function stripeWebhook(event: Record<string, unknown>, secret = FAKE_WHSEC): Promise<Response> {
    const { default: Stripe } = await import('stripe');
    const body = JSON.stringify(event);
    const signature = Stripe.webhooks.generateTestHeaderString({ payload: body, secret });
    // As Stripe sends it: no Origin, no cookie.
    return handlePayloadRequest(
      new Request(`${ORIGIN}/payload-api/auth/stripe/webhook`, { method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': signature }, body }),
    );
  }

  const stripeEvent = (id: string, type: string, object: Record<string, unknown>, livemode = false) => ({
    id,
    object: 'event',
    type,
    livemode,
    created: 1_764_000_000,
    api_version: '2026-01-01',
    data: { object },
  });

  async function userByEmail(email: string) {
    const found = await payload.find({ collection: 'users', where: { email: { equals: email } }, overrideAccess: true });
    return found.docs[0]!;
  }

  it('unlinks a deleted Stripe customer once, however often Stripe delivers the event', async () => {
    await signUp('stripe-linked@example.com');
    const user = await userByEmail('stripe-linked@example.com');
    await payload.update({ collection: 'users', id: user.id, data: { stripeCustomerId: 'cus_FakeLinked01' }, overrideAccess: true });
    const event = stripeEvent('evt_FakeDeleted01', 'customer.deleted', { id: 'cus_FakeLinked01', object: 'customer' });

    const first = await stripeWebhook(event);
    assert.equal(first.status, 200, await first.clone().text());
    const again = await stripeWebhook(event);
    assert.equal(again.status, 200);

    assert.equal((await userByEmail('stripe-linked@example.com')).stripeCustomerId ?? null, null);
    const rows = await payload.find({ collection: 'webhook-events', where: { eventId: { equals: 'evt_FakeDeleted01' } }, overrideAccess: true });
    assert.equal(rows.totalDocs, 1);
    assert.equal(rows.docs[0]?.status, 'processed');
    assert.equal(rows.docs[0]?.environment, 'test');
    assert.match(rows.docs[0]?.payloadHash ?? '', /^[0-9a-f]{64}$/);
    const audit = await payload.find({ collection: 'audit-logs', where: { action: { equals: 'stripe.customer.unlinked' } }, overrideAccess: true });
    assert.equal(audit.totalDocs, 1);
    assert.equal(audit.docs[0]?.subjectId, String(user.id));
  });

  it('refuses an unsigned or wrongly signed Stripe webhook and stores nothing', async () => {
    const event = stripeEvent('evt_FakeForged01', 'customer.deleted', { id: 'cus_FakeAnyone', object: 'customer' });
    const forged = await stripeWebhook(event, 'whsec' + '_SomeoneElsesSecret');
    assert.equal(forged.status, 400);
    const unsigned = await handlePayloadRequest(new Request(`${ORIGIN}/payload-api/auth/stripe/webhook`, { method: 'POST', body: JSON.stringify(event) }));
    assert.equal(unsigned.status, 400);
    const rows = await payload.find({ collection: 'webhook-events', where: { eventId: { equals: 'evt_FakeForged01' } }, overrideAccess: true });
    assert.equal(rows.totalDocs, 0);
  });

  it("records Medusa's payment events as skipped, never processed", async () => {
    const response = await stripeWebhook(stripeEvent('evt_FakePi01', 'payment_intent.succeeded', { id: 'pi_Fake01', object: 'payment_intent', amount: 1000 }));
    assert.equal(response.status, 200);
    const rows = await payload.find({ collection: 'webhook-events', where: { eventId: { equals: 'evt_FakePi01' } }, overrideAccess: true });
    assert.equal(rows.docs[0]?.status, 'skipped');
  });

  it('rolls a failing handler back, records the scrubbed failure, and processes the retry once', async () => {
    const { processWebhookEvent } = await import('../webhooks/processor.ts');
    const { payloadHash } = await import('../webhooks/hash.ts');
    await signUp('rollback@example.com');
    const user = await userByEmail('rollback@example.com');
    const event = { provider: 'stripe', eventId: 'evt_FakeRetry01', type: 'customer.updated', environment: 'test', payloadHash: payloadHash('{}') } as const;

    const failed = await processWebhookEvent(payload, event, async (req) => {
      await req.payload.update({ collection: 'users', id: user.id, data: { name: 'Changed Then Rolled Back' }, overrideAccess: true, req });
      throw new Error('boom with sk_' + 'test_FakeLeak0123456789 inside for buyer@example.com');
    });
    assert.equal(failed.outcome, 'failed');
    assert.equal((await userByEmail('rollback@example.com')).name, 'Test Customer', 'the handler write rolled back');
    let row = (await payload.find({ collection: 'webhook-events', where: { eventId: { equals: 'evt_FakeRetry01' } }, overrideAccess: true })).docs[0]!;
    assert.equal(row.status, 'failed');
    assert.equal(row.attempts, 1);
    assert.doesNotMatch(row.lastError ?? '', /sk_test_|buyer@/);

    const retried = await processWebhookEvent(payload, event, async () => 'processed');
    assert.equal(retried.outcome, 'processed');
    row = (await payload.find({ collection: 'webhook-events', where: { eventId: { equals: 'evt_FakeRetry01' } }, overrideAccess: true })).docs[0]!;
    assert.equal(row.status, 'processed');
    assert.equal(row.attempts, 2);
    assert.equal(row.lastError ?? null, null);
    assert.equal((await processWebhookEvent(payload, event, async () => assert.fail('a processed event must not run again'))).outcome, 'duplicate');
  });

  it('runs a handler once when the same event arrives five times at once', async () => {
    const { processWebhookEvent } = await import('../webhooks/processor.ts');
    const { payloadHash } = await import('../webhooks/hash.ts');
    let runs = 0;
    const event = { provider: 'revenuecat', eventId: 'rc-fake-concurrent-01', type: 'RENEWAL', environment: 'sandbox', payloadHash: payloadHash('{"x":1}') } as const;
    const outcomes = await Promise.all(
      Array.from({ length: 5 }, () =>
        processWebhookEvent(payload, event, async () => {
          runs += 1;
          return 'processed';
        }),
      ),
    );
    assert.equal(runs, 1);
    assert.deepEqual(outcomes.map((o) => o.outcome).sort(), ['duplicate', 'duplicate', 'duplicate', 'duplicate', 'processed']);
    const rows = await payload.find({ collection: 'webhook-events', where: { eventId: { equals: 'rc-fake-concurrent-01' } }, overrideAccess: true });
    assert.equal(rows.totalDocs, 1);
  });

  it('reconciles a failed event by fetching it again, and counts one the provider no longer has', async () => {
    const { processWebhookEvent, reconcileWebhookEvents } = await import('../webhooks/processor.ts');
    const { payloadHash } = await import('../webhooks/hash.ts');
    const make = (eventId: string) => ({ provider: 'stripe', eventId, type: 'customer.updated', environment: 'test', payloadHash: payloadHash(eventId) }) as const;
    for (const id of ['evt_FakeReconcile01', 'evt_FakeReconcile02']) {
      await processWebhookEvent(payload, make(id), async () => {
        throw new Error('temporary');
      });
    }
    const report = await reconcileWebhookEvents(payload, {
      provider: 'stripe',
      olderThanMinutes: -1,
      refetch: async (eventId) => (eventId === 'evt_FakeReconcile01' ? { event: make(eventId), handler: async () => 'processed' } : eventId === 'evt_FakeReconcile02' ? null : undefined as never),
    });
    assert.ok(report.processed >= 1);
    assert.ok(report.gone >= 1);
    const fixed = await payload.find({ collection: 'webhook-events', where: { eventId: { equals: 'evt_FakeReconcile01' } }, overrideAccess: true });
    assert.equal(fixed.docs[0]?.status, 'processed');
  });

  it('keeps webhook events and the audit log away from customers and out of every REST write', async () => {
    const { jar } = await signUp('nosy@example.com');
    assert.equal((await call('/payload-api/webhook-events', { jar })).status, 403);
    assert.equal((await call('/payload-api/audit-logs', { jar })).status, 403);
    const anyRow = (await payload.find({ collection: 'audit-logs', limit: 1, overrideAccess: true })).docs[0]!;

    await signUp('ops-reader@example.com');
    const ops = await userByEmail('ops-reader@example.com');
    await payload.update({ collection: 'users', id: ops.id, data: { role: 'ops' }, overrideAccess: true });
    const opsJar: Jar = new Map();
    await call('/payload-api/auth/sign-in/email', { body: { email: 'ops-reader@example.com', password: 'correct horse battery' }, jar: opsJar });
    const list = await call('/payload-api/webhook-events', { jar: opsJar });
    assert.equal(list.status, 200);
    assert.ok(((await list.json()) as { totalDocs: number }).totalDocs > 0);
    assert.equal((await call(`/payload-api/audit-logs/${anyRow.id}`, { jar: opsJar, method: 'PATCH', body: { action: 'rewritten' } })).status, 403);
    assert.equal((await call(`/payload-api/audit-logs/${anyRow.id}`, { jar: opsJar, method: 'DELETE' })).status, 403);
    assert.equal((await call('/payload-api/webhook-events', { jar: opsJar, body: { provider: 'stripe' } })).status, 403);
  });

  it('never lets a user point their own stripeCustomerId elsewhere over REST', async () => {
    const { jar } = await signUp('repoint@example.com');
    const me = (await (await call('/payload-api/users/me', { jar })).json()) as { user: { id: number } };
    await call(`/payload-api/users/${me.user.id}`, { jar, method: 'PATCH', body: { stripeCustomerId: 'cus_SomeoneElse' } });
    assert.equal((await userByEmail('repoint@example.com')).stripeCustomerId ?? null, null);
  });

  it('answers the linked Stripe customer without calling Stripe, and puts it in the session JWT', async () => {
    assert.equal((await call('/payload-api/stripe/customer', { body: {} })).status, 401);
    const { jar } = await signUp('has-customer@example.com');
    const user = await userByEmail('has-customer@example.com');
    await payload.update({ collection: 'users', id: user.id, data: { stripeCustomerId: 'cus_FakeExisting01' }, overrideAccess: true });
    const response = await call('/payload-api/stripe/customer', { jar, body: {} });
    assert.equal(response.status, 200, await response.clone().text());
    assert.deepEqual(await response.json(), { stripeCustomerId: 'cus_FakeExisting01', created: false });
    const { token } = (await (await call('/payload-api/auth/token', { jar })).json()) as { token: string };
    const claims = JSON.parse(Buffer.from(token.split('.')[1]!, 'base64url').toString()) as Record<string, unknown>;
    assert.equal(claims.stripe_customer_id, 'cus_FakeExisting01');
  });

  it('loads the admin Overview data for ops and refuses it to a designer', async () => {
    const { loadOverview } = await import('../admin/overview.ts');
    const { createPayloadRequest } = await import('payload');
    const ops = await userByEmail('ops-reader@example.com');
    const opsReq = await createPayloadRequest({ payload, user: { ...ops, collection: 'users' } as never });
    const overview = await loadOverview(opsReq);
    assert.equal(overview.permitted, true);
    assert.ok(overview.permitted && overview.counts.stripe.processed >= 1);
    assert.ok(overview.permitted && overview.misroutedStripeEvents >= 1, 'the payment_intent event above counts as misrouted');
    assert.ok(overview.permitted && overview.audit.some((row) => row.action === 'stripe.customer.unlinked'));

    await signUp('designer@example.com');
    const designer = await userByEmail('designer@example.com');
    await payload.update({ collection: 'users', id: designer.id, data: { role: 'designer' }, overrideAccess: true });
    const designerReq = await createPayloadRequest({ payload, user: { ...designer, role: 'designer', collection: 'users' } as never });
    assert.deepEqual(await loadOverview(designerReq), { permitted: false });
  });

  describe('RevenueCat sync and entitlements', () => {
    // A fake of RevenueCat's REST API v1: subscribers by app user id, a
    // failure switch and a call count. Everything else goes to the real fetch.
    const rc = {
      subscribers: new Map<string, unknown>(),
      failing: false,
      calls: 0,
      // Holds the next read of one user after it has taken its snapshot, so a
      // test can make that read slow and let a later one overtake it.
      hold: undefined as { id: string; taken: () => void; until: Promise<void> } | undefined,
    };
    const events: { name: string; props: Readonly<Record<string, unknown>>; eventId: string; distinctId: string; timestamp: Date }[] = [];
    let realFetch: typeof fetch;
    let restoreHooks: () => void;
    const T0 = Date.parse('2026-12-01T12:00:00.000Z');
    const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
    const ANNUAL = 'atelier_studio_plus_annual';
    let seq = 0;

    before(async () => {
      realFetch = globalThis.fetch;
      const { REVENUECAT_API } = await import('../revenuecat/rest.ts');
      globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (!url.startsWith(REVENUECAT_API)) return realFetch(input, init);
        rc.calls += 1;
        assert.equal(new Headers(init?.headers).get('authorization'), `Bearer ${FAKE_RC_KEY}`);
        if (rc.failing) return new Response('{"message":"unavailable"}', { status: 503 });
        const id = decodeURIComponent(url.slice(`${REVENUECAT_API}/subscribers/`.length));
        const snapshot = structuredClone(rc.subscribers.get(id) ?? { entitlements: {}, subscriptions: {} });
        const hold = rc.hold;
        if (hold !== undefined && hold.id === id) {
          rc.hold = undefined;
          hold.taken();
          await hold.until;
        }
        return Response.json({ subscriber: snapshot });
      }) as typeof fetch;
      const { configureServerHooks } = await import('../hooks.ts');
      const previous = configureServerHooks({
        onServerEvent: ({ name, properties, eventId, distinctId, timestamp }) => events.push({ name, props: properties, eventId, distinctId, timestamp }),
      });
      restoreHooks = () => configureServerHooks(previous);
    });

    after(() => {
      globalThis.fetch = realFetch;
      restoreHooks();
      delete process.env.REVENUECAT_ALLOW_SANDBOX;
    });

    function setSubscription(userId: number | string, sub: Record<string, unknown> | null, product = ANNUAL): void {
      rc.subscribers.set(String(userId), {
        entitlements: sub === null ? {} : { studio_plus: { product_identifier: product, expires_date: sub.expires_date ?? null } },
        subscriptions: sub === null ? {} : { [product]: { store: 'app_store', is_sandbox: false, purchase_date: day(-1), ...sub } },
      });
    }

    function rcEvent(type: string, userId: number | string | null, extra: Record<string, unknown> = {}) {
      seq += 1;
      return {
        api_version: '1.0',
        event: {
          id: `atelier-fake-rc-${seq.toString().padStart(4, '0')}`,
          type,
          environment: 'PRODUCTION',
          event_timestamp_ms: T0 + seq * 1000,
          ...(userId === null ? {} : { app_user_id: String(userId), original_app_user_id: String(userId) }),
          entitlement_ids: ['studio_plus'],
          product_id: ANNUAL,
          store: 'APP_STORE',
          price: 79.99,
          currency: 'USD',
          ...extra,
        },
      };
    }

    async function rcWebhook(body: unknown, auth: string | null = FAKE_RC_AUTH): Promise<Response> {
      // As RevenueCat sends it: no Origin, no cookie.
      return handlePayloadRequest(
        new Request(`${ORIGIN}/payload-api/webhooks/revenuecat`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...(auth === null ? {} : { authorization: auth }) },
          body: JSON.stringify(body),
        }),
      );
    }

    async function projection(userId: number | string, environment = 'production') {
      const found = await payload.find({
        collection: 'subscription-projections',
        where: { and: [{ user: { equals: userId } }, { entitlementId: { equals: 'studio_plus' } }, { environment: { equals: environment } }] },
        overrideAccess: true,
        depth: 0,
      });
      return found.docs[0];
    }

    async function entitlement(userId: number | string) {
      const found = await payload.find({ collection: 'entitlements', where: { user: { equals: userId } }, overrideAccess: true, depth: 0 });
      return found.docs[0];
    }

    async function webhookRow(eventId: string) {
      const found = await payload.find({ collection: 'webhook-events', where: { and: [{ provider: { equals: 'revenuecat' } }, { eventId: { equals: eventId } }] }, overrideAccess: true, depth: 0 });
      return found.docs[0];
    }

    async function customer(email: string) {
      const { jar } = await signUp(email);
      const user = await userByEmail(email);
      return { jar, id: user.id as number };
    }

    async function me(jar: Jar) {
      const response = await call('/payload-api/entitlements/me', { jar });
      return { response, body: (await response.json()) as { userId: string; checkedAt: string; entitlements: Record<string, Record<string, unknown>> } };
    }

    it('activates demo Studio+ only for the signed-in account on a demo host', async () => {
      const before = process.env.ATELIER_DEMO_STORE;
      const previousSandbox = process.env.REVENUECAT_ALLOW_SANDBOX;
      const { demoDb } = await import('../demo/db.ts');
      const { readFile } = await import('node:fs/promises');
      await demoDb().query(await readFile(new URL('../demo/schema.sql', import.meta.url), 'utf8'));
      const { jar } = await customer('studio-demo-order@example.com');
      const enroll = (session?: Jar) => call('/payload-api/entitlements/demo-enrollment', {
        method: 'POST', headers: { 'x-atelier-demo': 'studio-plus' }, ...(session ? { jar: session } : {}),
      });
      try {
        process.env.ATELIER_DEMO_STORE = 'false';
        assert.equal((await enroll(jar)).status, 404);
        process.env.ATELIER_DEMO_STORE = 'true';
        assert.equal((await enroll()).status, 401);
        assert.equal((await enroll(jar)).status, 204);
        const first = (await me(jar)).body.entitlements.studio_plus!;
        assert.equal(first.active, true);
        assert.equal(first.environment, 'sandbox');
        assert.equal(first.willRenew, false);
        assert.equal((await enroll(jar)).status, 204);
        assert.equal((await me(jar)).body.entitlements.studio_plus!.expiresAt, first.expiresAt);
        const legacy = await customer('studio-demo-legacy@example.com');
        const endsAt = day(100);
        await payload.create({ collection: 'subscription-projections', overrideAccess: true, data: {
          user: legacy.id, entitlementId: 'studio_plus', environment: 'sandbox', state: 'active',
          productId: 'atelier_demo_year', periodEndsAt: endsAt, syncedAt: new Date().toISOString(),
        } });
        process.env.REVENUECAT_ALLOW_SANDBOX = 'false';
        assert.equal((await me(legacy.jar)).body.entitlements.studio_plus!.expiresAt, endsAt);
        process.env.ATELIER_DEMO_STORE = 'false';
        assert.equal((await me(legacy.jar)).body.entitlements.studio_plus!.active, false);
        assert.equal((await me(jar)).body.entitlements.studio_plus!.active, false);
      } finally {
        if (previousSandbox === undefined) delete process.env.REVENUECAT_ALLOW_SANDBOX;
        else process.env.REVENUECAT_ALLOW_SANDBOX = previousSandbox;
        if (before === undefined) delete process.env.ATELIER_DEMO_STORE;
        else process.env.ATELIER_DEMO_STORE = before;
      }
    });

    it('refuses a RevenueCat webhook without the exact Authorization header and stores nothing', async () => {
      const body = rcEvent('INITIAL_PURCHASE', 1);
      const callsBefore = rc.calls;
      for (const auth of [null, 'Bearer wrong', `${FAKE_RC_AUTH}x`, FAKE_RC_AUTH.toLowerCase()]) {
        const response = await rcWebhook(body, auth);
        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), { error: 'unauthorized' });
      }
      assert.equal(await webhookRow(body.event.id), undefined);
      assert.equal(rc.calls, callsBefore, 'no RevenueCat read before the header is checked');
      const bad = await rcWebhook({ event: { id: 'x' } });
      assert.equal(bad.status, 400);
    });

    it('grants Studio+ from the subscriber read back, once however often the event is delivered', async () => {
      const { jar, id } = await customer('rc-buyer@example.com');
      setSubscription(id, { expires_date: day(365) });
      const body = rcEvent('INITIAL_PURCHASE', id);
      const first = await rcWebhook(body);
      assert.equal(first.status, 200);
      assert.deepEqual(await first.json(), { status: 'processed' });
      const callsAfterFirst = rc.calls;
      const again = await Promise.all([rcWebhook(body), rcWebhook(body), rcWebhook(body)]);
      for (const response of again) assert.deepEqual(await response.json(), { status: 'duplicate' });
      assert.equal(rc.calls, callsAfterFirst, 'a processed event is answered without reading RevenueCat again');

      const p = await projection(id);
      assert.equal(p?.state, 'active');
      assert.equal(p?.store, 'app_store');
      assert.equal(p?.willRenew, true);
      assert.equal(p?.lastRcEventId, body.event.id);
      assert.equal((await entitlement(id))?.active, true);
      assert.equal((await webhookRow(body.event.id))?.status, 'processed');
      assert.equal((await webhookRow(body.event.id))?.subject, String(id));
      const activated = events.filter((e) => e.eventId === body.event.id);
      assert.deepEqual(activated.map((e) => e.name), ['subscription_activated']);
      assert.equal(activated[0]!.distinctId, String(id));
      assert.equal(activated[0]!.timestamp.getTime(), body.event.event_timestamp_ms);
      assert.deepEqual(activated[0]!.props, { plan_id: 'studio_plus', store: 'app_store', provider: 'revenuecat', period: 'annual' });
      assert.ok(!JSON.stringify(activated[0]!).includes('79.99'), 'no price in server events');
      const audit = await payload.find({ collection: 'audit-logs', where: { action: { equals: 'entitlements.granted' } }, overrideAccess: true, depth: 0 });
      assert.ok(audit.docs.some((row) => row.actorType === 'webhook'));

      const { response, body: view } = await me(jar);
      assert.equal(response.status, 200);
      // The contract's `private, no-store`; the shared handler adds max-age=0.
      assert.match(response.headers.get('cache-control') ?? '', /^private, no-store\b/);
      assert.equal(view.userId, String(id));
      assert.ok(!Number.isNaN(Date.parse(view.checkedAt)));
      assert.deepEqual(Object.keys(view.entitlements), ['studio_plus']);
      // The apps accept exactly this body (packages/entitlements/src/contract.ts).
      assert.deepEqual(parseEntitlementCheck(view), view);
      assert.deepEqual(view.entitlements.studio_plus, {
        active: true,
        state: 'active',
        expiresAt: p?.periodEndsAt,
        store: 'app_store',
        environment: 'production',
        willRenew: true,
        billingIssueDetectedAt: null,
      });
    });

    it('answers the entitlements route with 401 without a session, and none for a user with nothing', async () => {
      const anonymous = await call('/payload-api/entitlements/me');
      assert.equal(anonymous.status, 401);
      assert.deepEqual(await anonymous.json(), { error: 'unauthenticated' });
      const { jar } = await customer('rc-nothing@example.com');
      const { body } = await me(jar);
      assert.equal(body.entitlements.studio_plus!.state, 'none');
      assert.equal(body.entitlements.studio_plus!.active, false);
      assert.deepEqual(parseEntitlementCheck(body), body);
    });

    it('walks every lifecycle state, and an older event arriving late never moves the markers back', async () => {
      const { jar, id } = await customer('rc-lifecycle@example.com');
      const steps: [string, Record<string, unknown> | null, Record<string, unknown>, string, boolean][] = [
        ['INITIAL_PURCHASE', { expires_date: day(365) }, {}, 'active', true],
        ['RENEWAL', { expires_date: day(730) }, {}, 'active', true],
        ['BILLING_ISSUE', { expires_date: day(3), billing_issues_detected_at: day(-1) }, {}, 'billing_issue', true],
        ['BILLING_ISSUE', { expires_date: day(-1), grace_period_expires_date: day(6), billing_issues_detected_at: day(-2) }, {}, 'grace_period', true],
        ['CANCELLATION', { expires_date: day(30), unsubscribe_detected_at: day(-1) }, { cancel_reason: 'UNSUBSCRIBE' }, 'cancelled_active_until', true],
        ['UNCANCELLATION', { expires_date: day(30) }, {}, 'active', true],
        ['EXPIRATION', { expires_date: day(-1) }, { expiration_reason: 'UNSUBSCRIBE' }, 'expired', false],
      ];
      const sent: ReturnType<typeof rcEvent>[] = [];
      for (const [type, sub, extra, state, active] of steps) {
        setSubscription(id, sub);
        const body = rcEvent(type, id, extra);
        sent.push(body);
        assert.equal((await rcWebhook(body)).status, 200, type);
        assert.equal((await projection(id))?.state, state, type);
        assert.equal((await entitlement(id))?.active, active, type);
        assert.equal((await me(jar)).body.entitlements.studio_plus!.state, state, type);
      }
      assert.deepEqual(
        events.filter((e) => sent.some((b) => b.event.id === e.eventId)).map((e) => e.name),
        ['subscription_activated', 'subscription_renewed', 'subscription_cancelled', 'subscription_restored', 'subscription_expired'],
      );

      // A RENEWAL from before the EXPIRATION, delivered now: the state is
      // RevenueCat's current answer (still expired) and the markers stay.
      const late = rcEvent('RENEWAL', id, { event_timestamp_ms: T0 });
      assert.equal((await rcWebhook(late)).status, 200);
      const p = await projection(id);
      assert.equal(p?.state, 'expired');
      assert.equal(p?.lastRcEventId, sent.at(-1)!.event.id);
    });

    it('revokes Studio+ at once on a refund, a CANCELLATION with CUSTOMER_SUPPORT', async () => {
      const { jar, id } = await customer('rc-refund@example.com');
      setSubscription(id, { expires_date: day(300) });
      await rcWebhook(rcEvent('INITIAL_PURCHASE', id));
      setSubscription(id, { expires_date: day(300), refunded_at: day(0) });
      const refund = rcEvent('CANCELLATION', id, { cancel_reason: 'CUSTOMER_SUPPORT' });
      assert.equal((await rcWebhook(refund)).status, 200);
      assert.equal((await projection(id))?.state, 'expired');
      assert.equal((await entitlement(id))?.active, false);
      assert.deepEqual(
        events.filter((e) => e.eventId === refund.event.id).map((e) => [e.name, e.props.reason]),
        [['subscription_cancelled', 'refund']],
      );
      const exported = await call('/payload-api/room-projects/1/export', { method: 'POST', jar, body: { resolution: 'high' } });
      assert.equal(exported.status, 403);
      const revoked = await payload.find({ collection: 'audit-logs', where: { action: { equals: 'entitlements.revoked' } }, overrideAccess: true, depth: 0 });
      assert.ok(revoked.docs.length >= 1);
    });

    it('never lets a slow read of RevenueCat that started first overwrite a newer one', async () => {
      const { jar, id } = await customer('rc-race@example.com');
      setSubscription(id, { expires_date: day(300) });
      await rcWebhook(rcEvent('INITIAL_PURCHASE', id));
      assert.equal((await entitlement(id))?.active, true);

      // A RENEWAL's read takes RevenueCat's answer (active) and then stalls.
      let taken!: () => void;
      const tookSnapshot = new Promise<void>((resolve) => (taken = resolve));
      let release!: () => void;
      rc.hold = { id: String(id), taken, until: new Promise<void>((resolve) => (release = resolve)) };
      const slow = rcWebhook(rcEvent('RENEWAL', id));
      await tookSnapshot;
      // Meanwhile the purchase is refunded and the refund's event arrives.
      setSubscription(id, { expires_date: day(300), refunded_at: day(0) });
      const fast = rcWebhook(rcEvent('CANCELLATION', id, { cancel_reason: 'CUSTOMER_SUPPORT' }));
      await Promise.race([fast, new Promise((resolve) => setTimeout(resolve, 750))]);
      release();
      const answers = await Promise.all([slow, fast]);
      for (const response of answers) assert.equal(response.status, 200);

      // RevenueCat's latest answer wins, whichever write lands last.
      assert.equal((await projection(id))?.state, 'expired');
      assert.equal((await entitlement(id))?.active, false);
      const { body } = await me(jar);
      assert.equal(body.entitlements.studio_plus?.active, false);
    });

    it('moves Studio+ between accounts on a TRANSFER, and on switching accounts', async () => {
      const a = await customer('rc-transfer-a@example.com');
      const b = await customer('rc-transfer-b@example.com');
      setSubscription(a.id, { expires_date: day(200) });
      await rcWebhook(rcEvent('INITIAL_PURCHASE', a.id));
      assert.equal((await entitlement(a.id))?.active, true);

      // The device signs in as B and restores: RevenueCat moves the purchase.
      setSubscription(a.id, null);
      setSubscription(b.id, { expires_date: day(200) });
      const transfer = rcEvent('TRANSFER', null, { transferred_from: [String(a.id)], transferred_to: [String(b.id)], entitlement_ids: undefined });
      assert.equal((await rcWebhook(transfer)).status, 200);
      assert.equal((await entitlement(a.id))?.active, false);
      assert.equal((await entitlement(b.id))?.active, true);
      assert.equal((await me(a.jar)).body.entitlements.studio_plus!.active, false);
      assert.equal((await me(b.jar)).body.entitlements.studio_plus!.active, true);
      const restored = events.filter((e) => e.eventId === transfer.event.id);
      assert.deepEqual(restored.map((e) => [e.name, e.distinctId]), [['subscription_restored', String(b.id)]]);
      assert.equal((await webhookRow(transfer.event.id))?.subject, [a.id, b.id].sort((x, y) => x - y).join(','));
    });

    it('syncs both accounts on a TRANSFER that does not say its environment, even where sandbox is not allowed', async () => {
      const a = await customer('rc-transfer-noenv-a@example.com');
      const b = await customer('rc-transfer-noenv-b@example.com');
      setSubscription(a.id, { expires_date: day(200) });
      await rcWebhook(rcEvent('INITIAL_PURCHASE', a.id));
      setSubscription(a.id, null);
      setSubscription(b.id, { expires_date: day(200) });
      process.env.REVENUECAT_ALLOW_SANDBOX = 'false';
      try {
        // RevenueCat documents `environment` as sometimes missing on TRANSFER.
        const transfer = rcEvent('TRANSFER', null, { environment: undefined, transferred_from: [String(a.id)], transferred_to: [String(b.id)], entitlement_ids: undefined });
        assert.ok(!('environment' in JSON.parse(JSON.stringify(transfer)).event));
        const response = await rcWebhook(transfer);
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { status: 'processed' });
        assert.equal((await entitlement(a.id))?.active, false);
        assert.equal((await entitlement(b.id))?.active, true);
        assert.equal((await projection(b.id))?.state, 'active', 'the sync takes the environment from the subscriber');
        const row = await webhookRow(transfer.event.id);
        assert.equal(row?.environment, 'unknown');
        assert.equal(row?.status, 'processed');
        assert.deepEqual(
          events.filter((e) => e.eventId === transfer.event.id).map((e) => [e.name, e.distinctId]),
          [['subscription_restored', String(b.id)]],
        );

        // The same TRANSFER failing first is retried by reconcile, which does
        // not skip `unknown` the way it skips sandbox.
        const c = await customer('rc-transfer-noenv-c@example.com');
        setSubscription(b.id, null);
        setSubscription(c.id, { expires_date: day(200) });
        rc.failing = true;
        const lost = rcEvent('TRANSFER', null, { environment: undefined, transferred_from: [String(b.id)], transferred_to: [String(c.id)], entitlement_ids: undefined });
        assert.equal((await rcWebhook(lost)).status, 503);
        rc.failing = false;
        assert.equal((await webhookRow(lost.event.id))?.environment, 'unknown');
        await payload.db.updateMany({ collection: 'webhook-events', where: { eventId: { equals: lost.event.id } }, data: { updatedAt: new Date(Date.now() - 3_600_000).toISOString() } } as never);
        const { reconcileRevenueCat } = await import('../revenuecat/reconcile.ts');
        await reconcileRevenueCat(payload, { secretApiKey: FAKE_RC_KEY, allowSandbox: false });
        assert.equal((await webhookRow(lost.event.id))?.status, 'processed');
        assert.equal((await entitlement(b.id))?.active, false);
        assert.equal((await entitlement(c.id))?.active, true);
      } finally {
        delete process.env.REVENUECAT_ALLOW_SANDBOX;
      }
    });

    it('sends the server event of a failed event once, from the reconcile run that processes it, and never on a later delivery', async () => {
      const { id } = await customer('rc-reconcile-event@example.com');
      setSubscription(id, { expires_date: day(100) });
      rc.failing = true;
      const lost = rcEvent('INITIAL_PURCHASE', id, { store: 'PLAY_STORE', product_id: 'atelier_studio_plus' });
      assert.equal((await rcWebhook(lost)).status, 503);
      rc.failing = false;
      const sent = () => events.filter((e) => e.eventId === lost.event.id);
      assert.equal(sent().length, 0, 'nothing is sent for a failed event');
      const row = await webhookRow(lost.event.id);
      assert.deepEqual(row?.serverEvent, { name: 'subscription_activated', properties: { plan_id: 'studio_plus', store: 'play_store', provider: 'revenuecat', period: 'annual' }, distinctId: String(id) });
      assert.ok(!JSON.stringify(row?.serverEvent).includes('79.99') && !JSON.stringify(row?.serverEvent).includes('atelier_studio_plus'));

      await payload.db.updateMany({ collection: 'webhook-events', where: { eventId: { equals: lost.event.id } }, data: { updatedAt: new Date(Date.now() - 3_600_000).toISOString() } } as never);
      const { reconcileRevenueCat } = await import('../revenuecat/reconcile.ts');
      await reconcileRevenueCat(payload, { secretApiKey: FAKE_RC_KEY, allowSandbox: true });
      assert.equal((await webhookRow(lost.event.id))?.status, 'processed');
      assert.equal((await entitlement(id))?.active, true);
      assert.deepEqual(
        sent().map((e) => [e.name, e.distinctId, e.timestamp.getTime(), e.props]),
        [['subscription_activated', String(id), lost.event.event_timestamp_ms, { plan_id: 'studio_plus', store: 'play_store', provider: 'revenuecat', period: 'annual' }]],
      );

      // RevenueCat delivers it again, and reconcile runs again: both are duplicates.
      const again = await rcWebhook(lost);
      assert.deepEqual(await again.json(), { status: 'duplicate' });
      await reconcileRevenueCat(payload, { secretApiKey: FAKE_RC_KEY, allowSandbox: true });
      assert.equal(sent().length, 1);
    });

    it('records a sandbox event as skipped on a server that does not allow sandbox, and ignores sandbox rows there', async () => {
      const { jar, id } = await customer('rc-sandbox@example.com');
      rc.subscribers.set(String(id), {
        entitlements: { studio_plus: { product_identifier: ANNUAL, expires_date: day(5) } },
        subscriptions: { [ANNUAL]: { store: 'app_store', is_sandbox: true, expires_date: day(5) } },
      });
      // Allowed (the default outside production): the sandbox purchase counts.
      const allowed = rcEvent('INITIAL_PURCHASE', id, { environment: 'SANDBOX' });
      assert.equal((await rcWebhook(allowed)).status, 200);
      assert.equal((await projection(id, 'sandbox'))?.state, 'active');
      assert.equal((await projection(id, 'production')), undefined, 'a sandbox purchase never writes the production row');
      assert.equal((await me(jar)).body.entitlements.studio_plus!.environment, 'sandbox');

      process.env.REVENUECAT_ALLOW_SANDBOX = 'false';
      try {
        const callsBefore = rc.calls;
        const blocked = rcEvent('RENEWAL', id, { environment: 'SANDBOX' });
        const response = await rcWebhook(blocked);
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { status: 'skipped', reason: 'sandbox_not_allowed' });
        assert.equal(rc.calls, callsBefore);
        assert.equal((await webhookRow(blocked.event.id))?.status, 'skipped');
        assert.equal((await webhookRow(blocked.event.id))?.environment, 'sandbox');
        const view = (await me(jar)).body.entitlements.studio_plus!;
        assert.equal(view.active, false);
        assert.equal(view.environment, 'production');
      } finally {
        delete process.env.REVENUECAT_ALLOW_SANDBOX;
      }
    });

    it('answers 503 when RevenueCat cannot be read, records the failure, and processes the retry and reconcile once', async () => {
      const { id } = await customer('rc-retry@example.com');
      setSubscription(id, { expires_date: day(100) });
      rc.failing = true;
      const body = rcEvent('INITIAL_PURCHASE', id);
      const failed = await rcWebhook(body);
      assert.equal(failed.status, 503);
      const row = await webhookRow(body.event.id);
      assert.equal(row?.status, 'failed');
      assert.equal(row?.attempts, 1);
      assert.ok(!String(row?.lastError).includes(FAKE_RC_KEY));
      assert.equal(await projection(id), undefined);
      rc.failing = false;
      assert.equal((await rcWebhook(body)).status, 200);
      assert.equal((await webhookRow(body.event.id))?.status, 'processed');
      assert.equal(events.filter((e) => e.eventId === body.event.id).length, 1);

      // A second failure, left for the reconcile run.
      const { id: other } = await customer('rc-reconcile@example.com');
      setSubscription(other, { expires_date: day(100) });
      rc.failing = true;
      const lost = rcEvent('INITIAL_PURCHASE', other);
      assert.equal((await rcWebhook(lost)).status, 503);
      rc.failing = false;
      const { reconcileRevenueCat } = await import('../revenuecat/reconcile.ts');
      await payload.db.updateMany({ collection: 'webhook-events', where: { eventId: { equals: lost.event.id } }, data: { updatedAt: new Date(Date.now() - 3_600_000).toISOString() } } as never);
      const report = await reconcileRevenueCat(payload, { secretApiKey: FAKE_RC_KEY, allowSandbox: true });
      assert.ok(report.events.processed >= 1);
      assert.equal((await webhookRow(lost.event.id))?.status, 'processed');
      assert.equal((await entitlement(other))?.active, true);
    });

    it('re-syncs production users first where sandbox is off, never crowded out by stale sandbox rows', async () => {
      const sandboxUsers: number[] = [];
      for (const n of [1, 2, 3]) {
        const { id } = await customer(`rc-stale-sandbox-${n}@example.com`);
        rc.subscribers.set(String(id), {
          entitlements: { studio_plus: { product_identifier: ANNUAL, expires_date: day(30) } },
          subscriptions: { [ANNUAL]: { store: 'app_store', is_sandbox: true, expires_date: day(30) } },
        });
        assert.equal((await rcWebhook(rcEvent('INITIAL_PURCHASE', id, { environment: 'SANDBOX' }))).status, 200);
        assert.equal((await projection(id, 'sandbox'))?.state, 'active');
        sandboxUsers.push(id);
      }
      const { id: target } = await customer('rc-stale-production@example.com');
      setSubscription(target, { expires_date: day(30) });
      assert.equal((await rcWebhook(rcEvent('INITIAL_PURCHASE', target))).status, 200);

      // Every row is stale; the sandbox ones are the oldest, so oldest-first
      // they would fill a batch of three on their own.
      const stamp = (userId: number, environment: string, at: string) =>
        payload.db.updateMany({ collection: 'subscription-projections', where: { and: [{ user: { equals: userId } }, { environment: { equals: environment } }] }, data: { syncedAt: at } } as never);
      for (const [i, id] of sandboxUsers.entries()) await stamp(id, 'sandbox', `2000-01-0${i + 1}T00:00:00.000Z`);
      await stamp(target, 'production', '2000-02-01T00:00:00.000Z');

      const { reconcileRevenueCat } = await import('../revenuecat/reconcile.ts');
      const report = await reconcileRevenueCat(payload, { secretApiKey: FAKE_RC_KEY, allowSandbox: false, limit: 3 });
      assert.equal(report.usersFailed, 0);
      assert.ok(Date.parse(String((await projection(target))?.syncedAt)) > Date.parse('2026-01-01T00:00:00.000Z'), 'the production user was re-synced');
      for (const [i, id] of sandboxUsers.entries()) {
        assert.equal((await projection(id, 'sandbox'))?.syncedAt, `2000-01-0${i + 1}T00:00:00.000Z`, 'sandbox rows are left alone with sandbox off');
      }

      // With sandbox allowed, the same run picks the sandbox rows up too.
      await reconcileRevenueCat(payload, { secretApiKey: FAKE_RC_KEY, allowSandbox: true, limit: 3 });
      for (const id of sandboxUsers) assert.ok(Date.parse(String((await projection(id, 'sandbox'))?.syncedAt)) > Date.parse('2026-01-01T00:00:00.000Z'));
    });

    it('skips events for anonymous or unknown app users, and the TEST event', async () => {
      for (const body of [rcEvent('INITIAL_PURCHASE', '$RCAnonymousID:00aa11bb'), rcEvent('INITIAL_PURCHASE', 999_999), rcEvent('TEST', null)]) {
        const response = await rcWebhook(body);
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { status: 'skipped' });
      }
    });

    it('caps Free users at one room project, under concurrency, and lets Studio+ create more', async () => {
      const free = await customer('rooms-free@example.com');
      const created = await call('/payload-api/room-projects', { jar: free.jar, body: { name: 'Living room' } });
      assert.equal(created.status, 201);
      assert.equal((await payload.count({ collection: 'room-projects', where: { owner: { equals: free.id } }, overrideAccess: true })).totalDocs, 1, 'the room is stored under its actual owner');
      const second = await call('/payload-api/room-projects', { jar: free.jar, body: { name: 'Bedroom' } });
      assert.equal(second.status, 403);
      assert.match(await second.text(), /entitlement_required/);

      const racer = await customer('rooms-race@example.com');
      const raced = await Promise.all([1, 2, 3].map((n) => call('/payload-api/room-projects', { jar: racer.jar, body: { name: `Room ${n}` } })));
      assert.deepEqual(raced.map((r) => r.status).sort(), [201, 403, 403]);

      const paid = await customer('rooms-paid@example.com');
      setSubscription(paid.id, { expires_date: day(365) });
      await rcWebhook(rcEvent('INITIAL_PURCHASE', paid.id));
      for (const name of ['One', 'Two', 'Three']) assert.equal((await call('/payload-api/room-projects', { jar: paid.jar, body: { name } })).status, 201);

      // An owner is always the caller, whatever the body says.
      const sneaky = await call('/payload-api/room-projects', { jar: paid.jar, body: { name: 'For someone else', owner: free.id } });
      const sneakyDoc = ((await sneaky.json()) as { doc: { owner: unknown } }).doc;
      assert.equal(typeof sneakyDoc.owner === 'object' ? (sneakyDoc.owner as { id: number }).id : sneakyDoc.owner, paid.id);

      const projectId = ((await created.json()) as { doc: { id: number } }).doc.id;
      const standard = await call(`/payload-api/room-projects/${projectId}/export`, { method: 'POST', jar: free.jar });
      assert.equal(standard.status, 200, await standard.clone().text().catch(() => ''));
      assert.equal(standard.headers.get('content-type'), 'image/png');
      const standardPng = Buffer.from(await standard.arrayBuffer());
      assert.deepEqual([standardPng.readUInt32BE(16), standardPng.readUInt32BE(20)], [1600, 1067]);
      const denied = await call(`/payload-api/room-projects/${projectId}/export`, { method: 'POST', jar: free.jar, body: { resolution: 'high' } });
      assert.equal(denied.status, 403);
      assert.deepEqual(await denied.json(), { error: 'entitlement_required', entitlement: 'studio_plus' });
      assert.equal((await call(`/payload-api/room-projects/${projectId}/export`, { method: 'POST', jar: paid.jar })).status, 404, "another user's project");
      const designer = await customer('rooms-export-designer@example.com');
      await payload.update({ collection: 'users', id: designer.id, data: { role: 'designer' }, overrideAccess: true });
      const roomUrl = `/payload-api/room-projects/${projectId}`;
      const designerExport = () => call(`${roomUrl}/export`, { method: 'POST', jar: designer.jar });
      assert.equal((await designerExport()).status, 404);
      assert.equal((await call(roomUrl, { method: 'PATCH', jar: free.jar, body: { sharedWithDesigner: true } })).status, 200);
      const sharedExport = await designerExport();
      assert.equal(sharedExport.status, 200);
      assert.equal(sharedExport.headers.get('content-type'), 'image/png');
      assert.equal((await call(roomUrl, { method: 'PATCH', jar: free.jar, body: { sharedWithDesigner: false } })).status, 200);
      assert.equal((await designerExport()).status, 404);
      const paidProject = await payload.find({ collection: 'room-projects', where: { owner: { equals: paid.id } }, limit: 1, overrideAccess: true, depth: 0 });
      const high = await call(`/payload-api/room-projects/${paidProject.docs[0]!.id}/export`, { method: 'POST', jar: paid.jar, body: { resolution: 'high' } });
      assert.equal(high.status, 200, await high.clone().text().catch(() => ''));
      assert.equal(high.headers.get('content-type'), 'image/png');
      const highPng = Buffer.from(await high.arrayBuffer());
      assert.deepEqual([highPng.readUInt32BE(16), highPng.readUInt32BE(20)], [4800, 3200]);
      assert.equal((await call(`/payload-api/room-projects/${projectId}/export`, { method: 'POST', jar: free.jar, body: { resolution: 'huge' } })).status, 400);
      assert.equal((await call(`/payload-api/room-projects/${projectId}/export`, { method: 'POST' })).status, 401);
    });

    it('lets owners read only their own billing rows, and nobody but admins write them over REST', async () => {
      const owner = await customer('rc-owner@example.com');
      const other = await customer('rc-other@example.com');
      setSubscription(owner.id, { expires_date: day(50) });
      await rcWebhook(rcEvent('INITIAL_PURCHASE', owner.id));
      for (const collection of ['subscription-projections', 'entitlements']) {
        const mine = (await (await call(`/payload-api/${collection}`, { jar: owner.jar })).json()) as { docs: { user: unknown }[] };
        assert.ok(mine.docs.length >= 1, collection);
        const theirs = (await (await call(`/payload-api/${collection}`, { jar: other.jar })).json()) as { docs: unknown[] };
        assert.equal(theirs.docs.length, 0, collection);
        const forged = await call(`/payload-api/${collection}`, { jar: other.jar, body: { user: other.id, entitlementId: 'studio_plus', active: true, environment: 'production', state: 'active', syncedAt: new Date().toISOString() } });
        assert.equal(forged.status, 403, collection);
      }
      const row = await entitlement(owner.id);
      const patched = await call(`/payload-api/entitlements/${row!.id}`, { method: 'PATCH', jar: owner.jar, body: { expiresAt: day(9999) } });
      assert.equal(patched.status, 403);
      assert.equal((await me(other.jar)).body.entitlements.studio_plus!.active, false);
    });

    it('gates new premium room finishes and lighting without removing a lapsed owner’s existing piece', async () => {
      const free = await customer('rooms-studio-free@example.com');
      const paid = await customer('rooms-studio-paid@example.com');
      const standard = await payload.create({ collection: 'materials', data: { name: 'Oak', key: 'fixture-standard-oak', family: 'wood' }, overrideAccess: true });
      const premium = await payload.create({ collection: 'materials', data: { name: 'Walnut', key: 'fixture-premium-walnut', family: 'wood', premium: true }, overrideAccess: true });
      const productFor = (suffix: string) => payload.create({
        collection: 'products',
        data: { title: `Studio chair ${suffix}`, handle: `studio-fixture-chair-${suffix}`, medusaId: `prod_studio_fixture_${suffix}`, category: 'living', designNote: 'A test fixture for a small wood chair.', materials: [standard.id, premium.id], dimensionsMm: { width: 600, depth: 700, height: 800 }, _status: 'published' },
        overrideAccess: true,
      });
      const [chair, otherChair] = [await productFor('first'), await productFor('second')];
      const piece = { product: chair.id, materialKey: standard.key, xMm: 1000, yMm: 1000, rotationDeg: 0 };
      const premiumPiece = { ...piece, materialKey: premium.key };
      const room = (jar: Jar, placements: unknown[]) => call('/payload-api/room-projects', { jar, body: { name: 'Studio fixture', widthMm: 4200, depthMm: 3600, heightMm: 2700, placements } });
      const createFree = await room(free.jar, [piece]);
      assert.equal(createFree.status, 201, await createFree.clone().text());
      const freePath = `/payload-api/room-projects/${((await createFree.json()) as { doc: { id: number } }).doc.id}`;
      const update = (path: string, jar: Jar, body: unknown) => call(path, { method: 'PATCH', jar, body });
      const denied = async (response: Response, feature: 'premium-materials' | 'lighting') => {
        assert.equal(response.status, 403, await response.clone().text());
        const body = await response.json() as { errors: { data?: unknown }[] };
        assert.deepEqual(body.errors[0]?.data, { error: 'entitlement_required', entitlement: 'studio_plus', feature });
      };
      await denied(await update(freePath, free.jar, { placements: [premiumPiece] }), 'premium-materials');
      const untouched = await (await call(freePath, { jar: free.jar })).json() as { placements: { materialKey: string }[] };
      assert.equal(untouched.placements[0]?.materialKey, standard.key);
      await denied(await update(freePath, free.jar, { lighting: { preset: 'warm', hour: 17 } }), 'lighting');
      assert.equal((await update(freePath, free.jar, { lighting: { preset: null, hour: null } })).status, 200);

      setSubscription(paid.id, { expires_date: day(30) });
      await rcWebhook(rcEvent('INITIAL_PURCHASE', paid.id));
      const exportPiece = (jar: Jar | undefined, body: unknown) => call('/payload-api/exports/piece', { jar, body });
      assert.equal((await exportPiece(undefined, { product: chair.id })).status, 401);
      assert.equal((await exportPiece(free.jar, { product: chair.id, materialKey: 'not-offered' })).status, 400);
      assert.equal((await exportPiece(free.jar, { product: chair.id, resolution: 'high' })).status, 403);
      const pieceHigh = await exportPiece(paid.jar, { product: chair.id, materialKey: premium.key, resolution: 'high' });
      assert.equal(pieceHigh.status, 200);
      assert.equal(pieceHigh.headers.get('content-type'), 'image/png');
      const piecePng = Buffer.from(await pieceHigh.arrayBuffer());
      assert.deepEqual([piecePng.readUInt32BE(16), piecePng.readUInt32BE(20)], [4800, 3200]);
      const createPaid = await room(paid.jar, [premiumPiece]);
      assert.equal(createPaid.status, 201, await createPaid.clone().text());
      const paidPath = `/payload-api/room-projects/${((await createPaid.json()) as { doc: { id: number } }).doc.id}`;
      for (const hour of [5, 21, 12.5]) assert.equal((await update(paidPath, paid.jar, { lighting: { preset: 'warm', hour } })).status, 400);
      assert.equal((await update(paidPath, paid.jar, { lighting: { preset: 'warm', hour: 17 } })).status, 200);
      setSubscription(paid.id, null);
      await rcWebhook(rcEvent('EXPIRATION', paid.id));
      assert.equal((await update(paidPath, paid.jar, { name: 'Moved chair', placements: [{ ...premiumPiece, xMm: 1100 }] })).status, 200);
      await denied(await update(paidPath, paid.jar, { placements: [premiumPiece, { ...premiumPiece, xMm: 2000 }] }), 'premium-materials');
      await denied(await update(paidPath, paid.jar, { placements: [{ ...premiumPiece, product: otherChair.id }] }), 'premium-materials');
    });

    it('keeps analytics consent off by default and always on the caller', async () => {
      const a = await customer('consent-a@example.com');
      const b = await customer('consent-b@example.com');
      const created = await call('/payload-api/analytics-consent', { jar: a.jar, body: { user: b.id, analytics: true } });
      assert.equal(created.status, 201);
      const doc = ((await created.json()) as { doc: { user: unknown; crashReports: boolean } }).doc;
      assert.equal(typeof doc.user === 'object' ? (doc.user as { id: number }).id : doc.user, a.id);
      assert.equal(doc.crashReports, false);
      const seen = (await (await call('/payload-api/analytics-consent', { jar: b.jar })).json()) as { docs: unknown[] };
      assert.equal(seen.docs.length, 0);
    });

    it('counts an admin grant everywhere, keeps it through a sync, and gives the gate and the route one answer', async () => {
      const { jar, id } = await customer('rc-granted@example.com');
      await payload.create({ collection: 'entitlements', data: { user: id, entitlementId: 'studio_plus', active: true, expiresAt: day(30), source: 'admin' }, overrideAccess: true });
      assert.equal((await me(jar)).body.entitlements.studio_plus!.state, 'active');
      assert.equal((await me(jar)).body.entitlements.studio_plus!.store, 'promotional');
      setSubscription(id, null);
      assert.equal((await rcWebhook(rcEvent('EXPIRATION', id))).status, 200);
      assert.equal((await entitlement(id))?.source, 'admin');
      for (const name of ['A', 'B']) assert.equal((await call('/payload-api/room-projects', { jar, body: { name } })).status, 201);

      // A sandbox-only buyer on a server that then stops allowing sandbox:
      // the route and the gate both say no, before any new sync.
      const sb = await customer('rc-sandbox-gate@example.com');
      rc.subscribers.set(String(sb.id), {
        entitlements: { studio_plus: { product_identifier: ANNUAL, expires_date: day(5) } },
        subscriptions: { [ANNUAL]: { store: 'app_store', is_sandbox: true, expires_date: day(5) } },
      });
      await rcWebhook(rcEvent('INITIAL_PURCHASE', sb.id, { environment: 'SANDBOX' }));
      assert.equal((await call('/payload-api/room-projects', { jar: sb.jar, body: { name: 'One' } })).status, 201);
      process.env.REVENUECAT_ALLOW_SANDBOX = 'false';
      try {
        assert.equal((await me(sb.jar)).body.entitlements.studio_plus!.active, false);
        assert.equal((await call('/payload-api/room-projects', { jar: sb.jar, body: { name: 'Two' } })).status, 403);
      } finally {
        delete process.env.REVENUECAT_ALLOW_SANDBOX;
      }
    });

    it('seeds ATELIER STUDIO+ with identifiers and no price', async () => {
      const plans = (await (await call('/payload-api/membership-plans')).json()) as { docs: Record<string, unknown>[] };
      const plan = plans.docs.find((p) => p.slug === 'studio-plus');
      assert.ok(plan);
      assert.equal(plan.entitlementId, 'studio_plus');
      assert.equal(plan.offeringId, 'studio_plus_default');
      assert.equal(plan.packageId, '$rc_annual');
      assert.equal(plan.appleProductId, 'atelier_studio_plus_annual');
      assert.equal(plan.googleProductId, 'atelier_studio_plus');
      // These features were inserted with varchar IDs before Payload's row ID migration.
      const features = plan.features as { id: string; feature: string }[];
      assert.deepEqual(features.map(row => row.feature), [
        'Everything in Free', 'Unlimited room projects', 'Room project export',
      ]);
      assert.equal(new Set(features.map(row => row.id)).size, features.length);
      for (const row of features) assert.match(row.id, /^[0-9a-f]{24}$/);
      // The paywall reads the price from the RevenueCat offering (ADR 0016).
      assert.ok(!Object.keys(plan).some((k) => /price|amount|currency/i.test(k)), 'no price field');
    });
  });

  describe('staff sign-in to the admin', () => {
    let seedStaff: typeof import('../seed/staff.ts').seedStaff;
    before(async () => {
      ({ seedStaff } = await import('../seed/staff.ts'));
    });

    async function signInAtAdmin(email: string, password = STAFF_PASSWORD): Promise<{ jar: Jar; response: Response }> {
      const jar: Jar = new Map();
      const response = await call('/payload-api/auth/sign-in/email', { body: { email, password }, jar, headers: { origin: ADMIN_ORIGIN } });
      return { jar, response };
    }

    async function canAccessAdmin(jar: Jar): Promise<boolean> {
      const response = await call('/payload-api/access', { jar, headers: { origin: ADMIN_ORIGIN } });
      assert.equal(response.status, 200);
      // Payload leaves the key out when access is refused.
      return ((await response.json()) as { canAccessAdmin?: boolean }).canAccessAdmin === true;
    }

    for (const role of ['sales-rep', 'designer', 'merchandiser', 'ops', 'admin'] as const) {
      it(`lets the ${role} role into the admin`, async () => {
        const email = `${role}@staff.example`;
        const seeded = await seedStaff(payload, { email, role, password: STAFF_PASSWORD });
        assert.equal(seeded.created, true);
        const { jar, response } = await signInAtAdmin(email);
        assert.equal(response.status, 200, await response.clone().text());
        const me = (await (await call('/payload-api/users/me', { jar, headers: { origin: ADMIN_ORIGIN } })).json()) as { user: { role: string } };
        assert.equal(me.user.role, role);
        assert.equal(await canAccessAdmin(jar), true);
      });
    }

    it('refuses a customer the admin', async () => {
      const { response: signedUp } = await signUp('shopper@staff.example');
      assert.equal(signedUp.status, 200);
      const { jar, response } = await signInAtAdmin('shopper@staff.example', 'correct horse battery');
      assert.equal(response.status, 200);
      assert.equal(await canAccessAdmin(jar), false);
      assert.equal(await canAccessAdmin(new Map()), false);
    });

    it('refuses to promote an account whose email is not verified', async () => {
      await signUp('squatter@staff.example');
      await assert.rejects(seedStaff(payload, { email: 'squatter@staff.example', role: 'admin' }), /has not verified/);
      const row = await payload.find({ collection: 'users', where: { email: { equals: 'squatter@staff.example' } }, overrideAccess: true });
      assert.equal(row.docs[0]!.role, 'customer');
    });

    it('promotes an existing account without touching its password, and refuses to seed a customer', async () => {
      await signUp('promote@staff.example');
      const result = await seedStaff(payload, { email: 'promote@staff.example', role: 'ops', allowUnverified: true });
      assert.deepEqual([result.created, result.role], [false, 'ops']);
      const { jar, response } = await signInAtAdmin('promote@staff.example', 'correct horse battery');
      assert.equal(response.status, 200);
      assert.equal(await canAccessAdmin(jar), true);
      await assert.rejects(seedStaff(payload, { email: 'promote@staff.example', role: 'customer' as never }), /must be one of/);
      await assert.rejects(seedStaff(payload, { email: 'nobody@staff.example', role: 'ops' }), /No account/);
    });

    it('holds a staff sign-in at the second factor once TOTP is enrolled', async () => {
      const email = 'totp@staff.example';
      await seedStaff(payload, { email, role: 'admin', password: STAFF_PASSWORD });
      const { jar } = await signInAtAdmin(email);
      const enable = await call('/payload-api/auth/two-factor/enable', { jar, body: { password: STAFF_PASSWORD }, headers: { origin: ADMIN_ORIGIN } });
      assert.equal(enable.status, 200, await enable.clone().text());
      const { totpURI, backupCodes } = (await enable.json()) as { totpURI: string; backupCodes: string[] };
      assert.ok(backupCodes.length > 0);
      const secret = new URL(totpURI).searchParams.get('secret')!;
      // Not enabled until a code from the new secret is verified.
      let row = await payload.find({ collection: 'users', where: { email: { equals: email } }, overrideAccess: true });
      assert.equal(row.docs[0]!.twoFactorEnabled, false);
      const confirm = await call('/payload-api/auth/two-factor/verify-totp', { jar, body: { code: totp(secret) }, headers: { origin: ADMIN_ORIGIN } });
      assert.equal(confirm.status, 200, await confirm.clone().text());
      row = await payload.find({ collection: 'users', where: { email: { equals: email } }, overrideAccess: true });
      assert.equal(row.docs[0]!.twoFactorEnabled, true);

      const second = await signInAtAdmin(email);
      assert.equal(second.response.status, 200);
      assert.equal(((await second.response.json()) as { twoFactorRedirect?: boolean }).twoFactorRedirect, true);
      assert.equal(await canAccessAdmin(second.jar), false, 'a password alone opened the admin');
      const wrong = await call('/payload-api/auth/two-factor/verify-totp', { jar: second.jar, body: { code: '000000' }, headers: { origin: ADMIN_ORIGIN } });
      assert.notEqual(wrong.status, 200);
      const verified = await call('/payload-api/auth/two-factor/verify-totp', { jar: second.jar, body: { code: totp(secret) }, headers: { origin: ADMIN_ORIGIN } });
      assert.equal(verified.status, 200, await verified.clone().text());
      assert.equal(await canAccessAdmin(second.jar), true);
    });

    it('serves the Better Auth reset form at the path the login form sends reset links to', async () => {
      const config = (await import('../payload.config.ts')).default;
      const views = (await config).admin.components.views as Record<string, { path?: string; Component?: unknown }>;
      const view = Object.values(views).find((entry) => entry.path === '/reset-password');
      assert.ok(view, 'no admin view at /reset-password');
      assert.match(JSON.stringify(view.Component), /payload-better-auth\/components#ResetPasswordView/);
      const login = (await config).admin.components.views?.login as { Component?: unknown } | undefined;
      assert.match(JSON.stringify(login?.Component), /LoginViewWrapperWithPasskey/);
    });

    it("refuses an admin's REST delete of a two-factor row", async () => {
      const email = 'keep-2fa@staff.example';
      await seedStaff(payload, { email, role: 'admin', password: STAFF_PASSWORD });
      const { jar } = await signInAtAdmin(email);
      assert.equal((await call('/payload-api/auth/two-factor/enable', { jar, body: { password: STAFF_PASSWORD }, headers: { origin: ADMIN_ORIGIN } })).status, 200);
      const rows = await payload.find({ collection: 'twoFactors', overrideAccess: true, where: { 'user.email': { equals: email } } });
      assert.equal(rows.totalDocs, 1);
      const response = await call(`/payload-api/twoFactors/${rows.docs[0]!.id}`, { jar, method: 'DELETE', headers: { origin: ADMIN_ORIGIN } });
      assert.notEqual(response.status, 200);
      assert.equal((await payload.find({ collection: 'twoFactors', overrideAccess: true, where: { 'user.email': { equals: email } } })).totalDocs, 1);
    });

    it('refuses a user any write to their own twoFactorEnabled flag', async () => {
      const { jar } = await signUp('flag@staff.example');
      const me = (await (await call('/payload-api/users/me', { jar })).json()) as { user: { id: number } };
      await call(`/payload-api/users/${me.user.id}`, { jar, method: 'PATCH', body: { twoFactorEnabled: true } });
      const row = await payload.findByID({ collection: 'users', id: me.user.id, overrideAccess: true });
      assert.equal(row.twoFactorEnabled, false);
    });

    it('deletes a user who has enrolled two-factor', async () => {
      const email = 'leaver-2fa@staff.example';
      await seedStaff(payload, { email, role: 'ops', password: STAFF_PASSWORD });
      const { jar } = await signInAtAdmin(email);
      assert.equal((await call('/payload-api/auth/two-factor/enable', { jar, body: { password: STAFF_PASSWORD }, headers: { origin: ADMIN_ORIGIN } })).status, 200);
      const user = await payload.find({ collection: 'users', where: { email: { equals: email } }, overrideAccess: true });
      await payload.delete({ collection: 'users', id: user.docs[0]!.id, overrideAccess: true });
      const left = await payload.find({ collection: 'twoFactors', where: { user: { equals: user.docs[0]!.id } }, overrideAccess: true });
      assert.equal(left.totalDocs, 0);
    });
  });
});
