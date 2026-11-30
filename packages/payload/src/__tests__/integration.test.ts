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
    applyTestEnv({ STRIPE_SECRET_KEY: FAKE_STRIPE_KEY, STRIPE_WEBHOOKS_SIGNING_SECRET: FAKE_WHSEC });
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
    const db = payload.db as unknown as { drizzle: { execute: (query: unknown) => Promise<unknown> } };
    await db.drizzle.execute(sql`DROP SCHEMA IF EXISTS "payload" CASCADE`);
    const { migrations } = await import('../migrations/index.ts');
    await payload.db.migrate({ migrations: migrations as never });
  });

  after(async () => {
    await payload?.destroy();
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

  // patches/@better-auth__core@1.7.29.patch. Unpatched, sign-up answers 200
  // with no body and no account: the client believes it signed up.
  it('answers sign-up with an error, not "200" with an empty body, when a Payload APIError escapes the adapter', async () => {
    const { response } = await signUp(REFUSED_EMAIL);
    assert.equal(response.status, 422);
    const users = await payload.find({ collection: 'users', where: { email: { equals: REFUSED_EMAIL } }, overrideAccess: true });
    assert.equal(users.totalDocs, 0);
  });

  // patches/better-call@1.4.6.patch. Better Auth's update-user does not catch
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
