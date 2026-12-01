import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { createSquareTokenCipher } from './crypto.ts';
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

  await t.test('metadata-only disconnect survives missing historical keys and rolls back provider failures', async () => {
    await store.connect(connection('key-disconnect', 'merchant-disconnect'));
    const rotated = createSquarePostgresStore(db, config, createSquareTokenCipher({ activeKeyId: 'new-key', keys: { 'new-key': new Uint8Array(32).fill(7) } }));
    await assert.rejects(rotated.get('key-disconnect'), /decrypt/);
    await assert.rejects(rotated.disconnect('key-disconnect', async (metadata) => {
      assert.equal(metadata.merchantId, 'merchant-disconnect');
      assert.equal('token' in metadata, false);
      throw new Error('provider refused');
    }), /provider refused/);
    assert.equal((await store.get('key-disconnect'))?.token?.refresh_token, 'fake-refresh-token');
    let revokes = 0;
    await Promise.all(Array.from({ length: 4 }, () => rotated.disconnect('key-disconnect', async (metadata) => {
      assert.equal(metadata.merchantId, 'merchant-disconnect');
      revokes++;
    })));
    assert.equal(revokes, 1);
    assert.equal((await rotated.get('key-disconnect'))?.state, 'disconnected');
    assert.equal((await rotated.get('key-disconnect'))?.token, null);
    const result = await pool.query('SELECT encrypted_token FROM square_merchant_connection WHERE namespace=$1 AND organization_id=$2', [store.namespace, 'key-disconnect']);
    assert.equal(result.rows[0]?.encrypted_token, null);
  });

  await t.test('pending consent uses verified-token cutoff without allowing stale callbacks to replace a newer connection', async () => {
    const started = new Date(now.getTime() + 1000);
    const revoked = new Date(now.getTime() + 2000);
    const verified = new Date(now.getTime() + 3000);
    await store.connect(connection('pending-reconnect', 'merchant-pending'));
    await store.recordRevocation({ eventId: 'pending-old', merchantId: 'merchant-pending', createdAt: revoked });
    await store.connect(connection('pending-reconnect', 'merchant-pending', verified), started);
    await store.recordRevocation({ eventId: 'pending-delayed', merchantId: 'merchant-pending', createdAt: revoked });
    assert.equal((await store.get('pending-reconnect'))?.state, 'active');
    await assert.rejects(store.connect(connection('pending-reconnect', 'merchant-pending', new Date(verified.getTime() + 1000)), started), /changed/);
    await store.recordRevocation({ eventId: 'pending-new', merchantId: 'merchant-pending', createdAt: new Date(verified.getTime() + 500) });
    assert.equal((await store.get('pending-reconnect'))?.state, 'revoked');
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
});
