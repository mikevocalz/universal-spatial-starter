import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { createSquareTokenCipher } from './crypto.ts';
import { createSquareMerchantService } from './service.ts';
import { createSquareOrganizationAuthorizer } from './authorization.ts';
import { createSquarePostgresStore, squarePostgresDatabase, type SquarePgPool, type SquareSql } from './postgres.ts';
import type { PendingGrant, SquareConnection } from './store.ts';

const testURL = process.env.SQUARE_TEST_DATABASE_URL;
const now = new Date('2026-12-01T00:00:00.000Z');
const expiry = new Date('2026-12-30T00:00:00.000Z');
const config = { environment: 'sandbox', clientId: 'test-app' } as const;
const scope = ['MERCHANT_PROFILE_READ'];

function connection(organizationId: string, merchantId: string, authorizedAt = now): SquareConnection {
  return {
    organizationId, merchantId, authorizedAt, refreshedAt: authorizedAt, expiresAt: expiry,
    state: 'active', scopes: scope,
    token: { access_token: 'fake-access-token', refresh_token: 'fake-refresh-token',
      merchant_id: merchantId, expires_at: expiry.toISOString() },
  };
}
function grant(digest: string): PendingGrant {
  return {
    digest, organizationId: 'org-a', userId: 'user-a', sessionId: 'session-a',
    startedAt: now, expiresAt: new Date(now.getTime() + 60_000), scopes: scope,
  };
}

test('Square migration, isolation, concurrency, rollback and revocation on real PostgreSQL', {
  skip: !testURL && 'Set SQUARE_TEST_DATABASE_URL to a disposable local PostgreSQL database',
  timeout: 30_000,
}, async (t) => {
  assert.ok(testURL);
  const url = new URL(testURL);
  // This test creates and drops a schema. Refuse any remote or production DB.
  assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  const schema = 'square_test_' + randomUUID().replaceAll('-', '');
  const control = new pg.Pool({ connectionString: testURL, max: 1 });
  const pool = new pg.Pool({ connectionString: testURL, max: 5, options: '-c search_path=' + schema });
  t.after(async () => {
    await pool.end();
    try { await control.query('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE'); }
    finally { await control.end(); }
  });
  await control.query('CREATE SCHEMA "' + schema + '"');
  const migration = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await pool.query(migration);
  await pool.query(migration); // migration is idempotent

  // Exercise the real pg pool through the public adapter.
  const adapter: SquarePgPool = {
    query: <R extends Record<string, unknown>>(sql: string, parameters?: unknown[]) => pool.query<R>(sql, parameters),
    async connect() {
      const client = await pool.connect();
      const query: SquareSql['query'] = (sql, parameters) => client.query(sql, parameters);
      return { query, release: () => client.release() };
    },
  };
  const db = squarePostgresDatabase(adapter);
  const cipher = createSquareTokenCipher({ activeKeyId: 'test-key', keys: { 'test-key': new Uint8Array(32).fill(4) } });
  const store = createSquarePostgresStore(db, config, cipher);

  await t.test('migration backfills the consent watermark on existing encrypted rows', async () => {
    await store.connect(connection('legacy-consent', 'legacy-merchant'));
    await pool.query('ALTER TABLE square_merchant_connection DROP COLUMN consent_intent_at');
    await pool.query(migration);
    await pool.query(migration);
    const legacy = await store.get('legacy-consent');
    assert.equal(legacy?.consentIntentAt?.getTime(), now.getTime());
    assert.equal(legacy?.token?.access_token, 'fake-access-token');
  });

  await t.test('only one concurrent callback consumes a grant; wrong actor and expired state cannot consume', async () => {
    await store.begin(grant('one-use'));
    const input = { digest: 'one-use', userId: 'user-a', sessionId: 'session-a', now };
    assert.equal(await store.consume({ ...input, sessionId: 'other-session' }), null);
    const results = await Promise.all([store.consume(input), store.consume(input), store.consume(input)]);
    assert.equal(results.filter(Boolean).length, 1);
    assert.equal(await store.consume(input), null);
    await store.begin(grant('expired'));
    assert.equal(await store.consume({ ...input, digest: 'expired', now: expiry }), null);
    await store.purgeExpiredGrants(expiry);
    assert.equal((await pool.query('SELECT count(*)::int AS n FROM square_oauth_grant')).rows[0]?.n, 0);
  });

  await t.test('concurrent starts retain exactly one grant, stale starts cannot replace it, and failed writes roll back', async () => {
    const attempts = Array.from({ length: 8 }, (_, i) => ({
      ...grant('concurrent-' + i),
      sessionId: 'session-' + i,
      startedAt: new Date(now.getTime() + i),
    }));
    await Promise.allSettled(attempts.map((attempt) => store.begin(attempt)));
    const rows = (await pool.query('SELECT digest, session_id FROM square_oauth_grant WHERE namespace=$1 AND user_id=$2 AND organization_id=$3',
      [store.namespace, 'user-a', 'org-a'])).rows;
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.digest, 'concurrent-7');
    assert.equal(rows[0]?.session_id, 'session-7');
    await assert.rejects(store.begin({ ...grant('stale'), startedAt: now }), /newer/);
    await store.begin({ ...grant('other-actor'), userId: 'other-user' });
    await assert.rejects(store.begin({
      ...grant('other-actor'), startedAt: new Date(now.getTime() + 9),
    }));
    const current = await store.consume({ digest: 'concurrent-7', userId: 'user-a', sessionId: 'session-7', now });
    assert.equal(current?.digest, 'concurrent-7');
    assert.equal(await store.consume({ digest: 'concurrent-0', userId: 'user-a', sessionId: 'session-0', now }), null);
    assert.ok(await store.consume({ digest: 'other-actor', userId: 'other-user', sessionId: 'session-a', now }));
  });

  await t.test('merchant uniqueness is enforced under concurrent connects and namespace separation', async () => {
    const outcomes = await Promise.allSettled([
      store.connect(connection('candidate-a', 'shared-merchant')),
      store.connect(connection('candidate-b', 'shared-merchant')),
    ]);
    assert.equal(outcomes.filter((r) => r.status === 'fulfilled').length, 1);
    assert.equal(outcomes.filter((r) => r.status === 'rejected').length, 1);
    const other = createSquarePostgresStore(db, { ...config, environment: 'production' }, cipher);
    await other.connect(connection('candidate-a', 'shared-merchant'));
    assert.equal((await other.get('candidate-a'))?.state, 'active');
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM square_merchant_connection WHERE merchant_id = 'shared-merchant'")).rows[0]?.n, 2);
  });

  await t.test('credentials are encrypted and transactional updates serialize and roll back', async () => {
    await store.connect(connection('org-a', 'merchant-a'));
    const row = (await pool.query('SELECT encrypted_token FROM square_merchant_connection WHERE namespace=$1 AND organization_id=$2',
      [store.namespace, 'org-a'])).rows[0];
    assert.equal(typeof row?.encrypted_token, 'string');
    assert.doesNotMatch(row.encrypted_token, /fake-access-token|fake-refresh-token/);
    assert.equal((await store.get('org-a'))?.token?.access_token, 'fake-access-token');
    const before = await store.get('org-a');
    await assert.rejects(db.transaction(async (tx) => {
      await tx.query("UPDATE square_merchant_connection SET scopes=ARRAY['ITEMS_READ'] WHERE namespace=$1 AND organization_id=$2",
        [store.namespace, 'org-a']);
      throw new Error('intentional rollback');
    }), /intentional rollback/);
    assert.deepEqual(await store.get('org-a'), before);
    const update = (current: SquareConnection) => Promise.resolve({
      ...current, refreshedAt: new Date(current.refreshedAt.getTime() + 1000),
    });
    await Promise.all([store.mutate('org-a', update), store.mutate('org-a', update)]);
    assert.equal((await store.get('org-a'))?.refreshedAt.getTime(), now.getTime() + 2000);
    await assert.rejects(store.mutate('org-a', async (current) => ({ ...current, merchantId: 'other-merchant' })), /identity/);
    assert.equal((await store.get('org-a'))?.merchantId, 'merchant-a');
  });

  await t.test('reconnection replaces inaccessible ciphertext without weakening identity guards', async () => {
    await store.connect(connection('key-recovery', 'merchant-recovery'));
    const rotated = createSquarePostgresStore(db, config, createSquareTokenCipher({ activeKeyId: 'new-key', keys: { 'new-key': new Uint8Array(32).fill(7) } }));
    await assert.rejects(rotated.get('key-recovery'), /decrypt/);
    assert.equal((await rotated.getMetadata?.('key-recovery'))?.merchantId, 'merchant-recovery');
    const later = new Date(now.getTime() + 1000);
    await assert.rejects(rotated.connect(connection('key-recovery', 'different-merchant', later)), /changed/);
    await rotated.connect(connection('key-recovery', 'merchant-recovery', later));
    assert.equal((await rotated.get('key-recovery'))?.token?.refresh_token, 'fake-refresh-token');
  });

  await t.test('disconnect with a missing historical key preserves ciphertext on failed revoke, clears it only on success', async () => {
    await store.connect(connection('lost-key-disconnect', 'merchant-lost-key'));
    const rotated = createSquarePostgresStore(db, config, createSquareTokenCipher({ activeKeyId: 'new-key', keys: { 'new-key': new Uint8Array(32).fill(9) } }));
    let permitted = true, calls = 0, succeed = false;
    const actor = { organizationId: 'lost-key-disconnect', userId: 'owner', sessionId: 'session' };
    const service = createSquareMerchantService({ config: { ...config, clientSecret: 'fixture-only', redirectUri: 'http://localhost:3000/auth/square/callback' }, store: rotated,
      canManageMerchant: async () => permitted,
      request: async (input, init) => {
        calls++;
        assert.equal(String(input), 'https://connect.squareupsandbox.com/oauth2/revoke');
        assert.equal(new Headers(init?.headers).get('Authorization'), 'Client fixture-only');
        assert.equal(JSON.parse(String(init?.body)).merchant_id, 'merchant-lost-key');
        return succeed ? Response.json({ success: true }) : Response.json({ errors: [{ code: 'UNAUTHORIZED' }] }, { status: 401 });
      },
    });
    assert.equal((await service.status(actor)).status, 'reauthorization_required');
    permitted = false;
    await assert.rejects(service.disconnect(actor), /permission required/);
    assert.equal(calls, 0);
    permitted = true;
    await assert.rejects(service.disconnect(actor), /Square API request failed/);
    assert.equal((await store.get(actor.organizationId))?.token?.refresh_token, 'fake-refresh-token');
    succeed = true;
    // Repeated clicks or several workers serialize on the organization lock:
    // the first revokes at the provider, the rest see the disconnected row.
    await Promise.all(Array.from({ length: 4 }, () => service.disconnect(actor)));
    assert.equal(calls, 2);
    assert.equal((await rotated.get(actor.organizationId))?.state, 'disconnected');
    assert.equal((await rotated.get(actor.organizationId))?.token, null);
    const stored = await pool.query('SELECT encrypted_token FROM square_merchant_connection WHERE namespace=$1 AND organization_id=$2', [store.namespace, actor.organizationId]);
    assert.equal(stored.rows[0]?.encrypted_token, null);
    assert.deepEqual((await service.status(actor)).scopes, []);
  });

  await t.test('overlapping admin consent is ordered by persisted flow start in both callback completion orders', async () => {
    const olderStart = new Date(now.getTime() + 1000);
    const newerStart = new Date(now.getTime() + 2000);
    const earlierExchange = new Date(now.getTime() + 3000);
    const laterExchange = new Date(now.getTime() + 4000);
    await store.connect(connection('overlap-first', 'merchant-first', earlierExchange), olderStart);
    await store.connect(connection('overlap-first', 'merchant-first', laterExchange), newerStart);
    const first = await store.get('overlap-first');
    assert.equal(first?.consentIntentAt?.getTime(), newerStart.getTime());
    assert.equal(first?.authorizedAt.getTime(), laterExchange.getTime());

    await store.connect(connection('overlap-reverse', 'merchant-reverse', laterExchange), newerStart);
    await assert.rejects(store.connect(connection('overlap-reverse', 'merchant-reverse', new Date(now.getTime() + 5000)), olderStart), /changed/);
    const reverse = await store.get('overlap-reverse');
    assert.equal(reverse?.consentIntentAt?.getTime(), newerStart.getTime());
    assert.equal(reverse?.authorizedAt.getTime(), laterExchange.getTime());

    await store.mutate('overlap-first', async (current) => ({ ...current, refreshedAt: new Date(now.getTime() + 6000) }));
    assert.equal((await store.get('overlap-first'))?.consentIntentAt?.getTime(), newerStart.getTime());
  });

  await t.test('confirmed disconnect rejects a previously consumed pending consent', async () => {
    const org = 'disconnect-barrier';
    const merchant = 'merchant-barrier';
    // Use database-relative time so the disconnect watermark and fixtures use
    // the same clock, independent of the test runner's calendar date.
    const result = await pool.query('SELECT clock_timestamp() AS now');
    const dbNow = new Date(result.rows[0]?.now as Date);
    const oldStart = new Date(dbNow.getTime() - 1000);
    await store.connect(connection(org, merchant, oldStart), oldStart);
    const startedAt = new Date(dbNow.getTime() - 500);
    await store.begin({ ...grant('consumed-before-disconnect'), organizationId: org, startedAt, expiresAt: new Date(dbNow.getTime() + 60000) });
    const consumed = await store.consume({ digest: 'consumed-before-disconnect', userId: 'user-a', sessionId: 'session-a', now: dbNow });
    assert.ok(consumed);
    assert.ok(store.disconnect);
    await store.disconnect(org, async () => {});
    const disconnected = await store.get(org);
    assert.equal(disconnected?.state, 'disconnected');
    assert.ok(disconnected?.consentIntentAt);
    const freshTime = new Date(disconnected.consentIntentAt.getTime() + 1000);
    await assert.rejects(store.connect(connection(org, merchant, freshTime), consumed.startedAt), /changed/);
    await store.connect(connection(org, merchant, freshTime), freshTime);
    assert.equal((await store.get(org))?.state, 'active');
  });

  await t.test('reconnect uses exchange start for revocation and flow start for stale consent', async () => {
    const actor = { organizationId: 'revoke-order-org', userId: 'owner', sessionId: 'session' };
    const merchantId = 'revoke-order-merchant';
    const at = (seconds: number) => new Date(now.getTime() + seconds * 1000);
    let clockTime = at(1);
    let revokeDuringExchange = false;
    const service = createSquareMerchantService({
      config: { ...config, clientSecret: 'fixture-only', redirectUri: 'http://localhost:3000/auth/square/callback' },
      store,
      canManageMerchant: async (candidate) => candidate.organizationId === actor.organizationId && candidate.userId === actor.userId,
      clock: () => clockTime,
      request: async (input) => {
        const url = new URL(String(input));
        assert.equal(url.origin, 'https://connect.squareupsandbox.com');
        if (url.pathname === '/oauth2/token') {
          if (revokeDuringExchange) {
            clockTime = at(8);
            assert.equal(await store.recordRevocation({ eventId: 'during-exchange', merchantId, createdAt: clockTime }), true);
          }
          return Response.json(connection(actor.organizationId, merchantId).token);
        }
        assert.equal(url.pathname, '/oauth2/token/status');
        clockTime = revokeDuringExchange ? at(9) : at(4);
        return Response.json({ client_id: config.clientId, merchant_id: merchantId, scopes: scope, expires_at: expiry.toISOString() });
      },
    });
    async function consumeConsent() {
      const { authorizationURL } = await service.begin(actor);
      const state = new URL(authorizationURL).searchParams.get('state');
      assert.ok(state);
      return service.consumeCallback(actor, state);
    }

    await store.connect(connection(actor.organizationId, merchantId));
    const earlier = await consumeConsent();
    assert.equal(earlier.startedAt.getTime(), at(1).getTime());
    const olderRevocation = { eventId: 'before-exchange', merchantId, createdAt: at(2) };
    assert.equal(await store.recordRevocation(olderRevocation), true);
    assert.equal((await store.get(actor.organizationId))?.state, 'revoked');

    clockTime = at(3);
    await service.complete(earlier, 'fresh-consent');
    const connected = await store.get(actor.organizationId);
    assert.equal(connected?.consentIntentAt?.getTime(), at(1).getTime());
    assert.equal(connected?.authorizedAt.getTime(), at(3).getTime());
    assert.equal(connected?.refreshedAt.getTime(), at(4).getTime());
    assert.equal(connected?.state, 'active');
    assert.ok(connected?.token);

    assert.equal(await store.recordRevocation({ ...olderRevocation, eventId: 'late-delivery' }), true);
    await assert.rejects(store.connect(connection(actor.organizationId, merchantId, at(5)), earlier.startedAt), /changed/);
    assert.equal((await store.get(actor.organizationId))?.state, 'active');

    clockTime = at(6);
    const later = await consumeConsent();
    clockTime = at(7);
    revokeDuringExchange = true;
    await assert.rejects(service.complete(later, 'consent-raced-by-revoke'), /revoked/);
    const revoked = await store.get(actor.organizationId);
    assert.equal(revoked?.state, 'revoked');
    assert.equal(revoked?.token, null);
    assert.equal(revoked?.authorizedAt.getTime(), at(3).getTime());
  });

  await t.test('revocation is idempotent, erases tokens and cannot overwrite newer consent', async () => {
    const revokedAt = new Date(now.getTime() + 3000);
    const event = { eventId: 'evt-1', merchantId: 'merchant-a', createdAt: revokedAt };
    const results = await Promise.all([store.recordRevocation(event), store.recordRevocation(event)]);
    assert.equal(results.filter(Boolean).length, 1);
    assert.equal((await store.get('org-a'))?.state, 'revoked');
    assert.equal((await store.get('org-a'))?.token, null);
    await assert.rejects(store.connect(connection('org-a', 'merchant-a', revokedAt)), /revoked/);
    const fresh = new Date(revokedAt.getTime() + 1000);
    await store.connect(connection('org-a', 'merchant-a', fresh));
    await store.recordRevocation({ ...event, eventId: 'delayed-event' });
    assert.equal((await store.get('org-a'))?.state, 'active');
    await store.recordRevocation({ eventId: 'evt-2', merchantId: 'merchant-a', createdAt: new Date(fresh.getTime() + 1000) });
    assert.equal((await store.get('org-a'))?.token, null);
  });
  await t.test('health aggregates one namespace and records webhook delivery time', async () => {
    const scoped = createSquarePostgresStore(db, { environment: 'sandbox', clientId: 'health-app' }, cipher);
    const window = { now, refreshedBefore: new Date(now.getTime() - 6 * 86400000),
      expiresBefore: new Date(now.getTime() + 86400000), overdueBefore: new Date(now.getTime() - 8 * 86400000) };
    assert.deepEqual(await scoped.health!(window), { active: 0, disconnected: 0, revoked: 0, refreshDue: 0, renewalOverdue: 0,
      expired: 0, pendingGrants: 0, lastRevocationReceivedAt: null });
    await scoped.connect(connection('health-current', 'health-merchant-1'));
    const stale = new Date(now.getTime() - 9 * 86400000);
    await scoped.connect(connection('health-stale', 'health-merchant-2', stale));
    await scoped.begin({ ...grant('health-digest'), organizationId: 'health-current' });
    await scoped.recordRevocation({ eventId: 'health-event', merchantId: 'health-merchant-3', createdAt: now });
    const health = await scoped.health!(window);
    assert.deepEqual({ ...health, lastRevocationReceivedAt: null }, { active: 2, disconnected: 0, revoked: 0, refreshDue: 1,
      renewalOverdue: 1, expired: 0, pendingGrants: 1, lastRevocationReceivedAt: null });
    assert.ok(health.lastRevocationReceivedAt instanceof Date);
    await scoped.recordRefreshFailure!('health-current', now);
    await scoped.recordWebhookDelivery!(now);
    const failed = await scoped.signals!('health-current');
    assert.equal(failed.lastRefreshFailureAt?.getTime(), now.getTime());
    assert.equal(failed.lastVerifiedDeliveryAt?.getTime(), now.getTime());
    await scoped.mutate('health-current', async (current) => ({ ...current, refreshedAt: new Date(now.getTime() + 1000) }));
    assert.equal((await scoped.signals!('health-current')).lastRefreshFailureAt, null);
  });

  await t.test('disconnect rechecks membership on its held transaction connection with a one-connection pool', async (t) => {
    await pool.query('CREATE TABLE square_test_membership (organization_id text NOT NULL, user_id text NOT NULL, role text NOT NULL, PRIMARY KEY (organization_id,user_id))');
    await pool.query("INSERT INTO square_test_membership VALUES ('single-pool-org','owner-user','owner')");
    const singlePool = new pg.Pool({ connectionString: testURL, max: 1, options: '-c search_path=' + schema });
    t.after(() => singlePool.end());
    const singleAdapter: SquarePgPool = {
      query: <R extends Record<string, unknown>>(sql: string, parameters?: unknown[]) => singlePool.query<R>(sql, parameters),
      async connect() {
        const client = await singlePool.connect();
        const query: SquareSql['query'] = (sql, parameters) => client.query(sql, parameters);
        return { query, release: () => client.release() };
      },
    };
    const singleDb = squarePostgresDatabase(singleAdapter);
    const singleStore = createSquarePostgresStore(singleDb, config, cipher);
    const actor = { organizationId: 'single-pool-org', userId: 'owner-user', sessionId: 'owner-session' };
    await singleStore.connect(connection(actor.organizationId, 'single-pool-merchant'));
    const authorize = createSquareOrganizationAuthorizer({
      lookupMembership: async (organizationId, userId, tx) => {
        const executor = tx ?? singleDb;
        const result = await executor.query<{ role: string }>(
          'SELECT role FROM square_test_membership WHERE organization_id=$1 AND user_id=$2',
          [organizationId, userId],
        );
        return result.rows[0] ?? null;
      },
    });
    const service = createSquareMerchantService({
      config: { ...config, clientSecret: 'fixture-only', redirectUri: 'http://localhost:3000/auth/square/callback' },
      store: singleStore,
      canManageMerchant: authorize,
      request: async (input) => {
        assert.match(String(input), /oauth2\\/revoke$/);
        return new Response(null, { status: 200 });
      },
    });
    await service.disconnect(actor);
    assert.equal((await singleStore.get(actor.organizationId))?.state, 'disconnected');
    assert.equal((await singleStore.get(actor.organizationId))?.token, null);
  });
});
