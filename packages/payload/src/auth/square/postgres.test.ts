import { test } from 'node:test';
import assert from 'node:assert/strict';
import { squarePostgresDatabase, createSquarePostgresStore, type SquareSql, type SquarePgPool } from './postgres.ts';
import { createSquareTokenCipher } from './crypto.ts';

test('Postgres transaction uses one connection and rolls back on failure', async () => {
  const calls: string[] = [];
  const client: SquareSql & { release(): void } = {
    async query(sql) { calls.push(sql); return { rows: [] }; },
    release() { calls.push('release'); },
  };
  const pool: SquarePgPool = {
    async query() { throw new Error('transaction escaped connection'); },
    async connect() { return client; },
  };
  const database = squarePostgresDatabase(pool);
  await assert.rejects(database.transaction(async (tx) => {
    await tx.query('SELECT 1');
    throw new Error('failure');
  }), /failure/);
  assert.deepEqual(calls, ['BEGIN', 'SELECT 1', 'ROLLBACK', 'release']);
  calls.length = 0;
  assert.equal(await database.transaction(async () => 42), 42);
  assert.deepEqual(calls, ['BEGIN', 'COMMIT', 'release']);
});

test('storage query parameters never include plaintext tokens and grant consumption is atomic', async () => {
  const queries: { sql: string; params: unknown[] }[] = [];
  const sql: SquareSql = {
    async query(statement, parameters = []) {
      queries.push({ sql: statement, params: parameters });
      return { rows: [] };
    },
  };
  const cipher = createSquareTokenCipher({ activeKeyId: 'key1', keys: { key1: new Uint8Array(32).fill(7) } });
  const store = createSquarePostgresStore({ ...sql, transaction: async (run) => run(sql) },
    { environment: 'sandbox', clientId: 'test-app' }, cipher);
  const now = new Date('2026-12-01T00:00:00Z');
  await store.connect({
    organizationId: 'org-a', merchantId: 'merchant-a', state: 'active',
    scopes: ['MERCHANT_PROFILE_READ'], authorizedAt: now, refreshedAt: now,
    expiresAt: new Date('2026-12-30T00:00:00Z'),
    token: { access_token: 'access-plaintext', refresh_token: 'refresh-plaintext', merchant_id: 'merchant-a', expires_at: '2026-12-30T00:00:00Z' },
  });
  const insert = queries.find((q) => q.sql.startsWith('INSERT INTO square_merchant_connection'));
  assert.ok(insert);
  assert.doesNotMatch(JSON.stringify(insert.params), /access-plaintext|refresh-plaintext/);
  const encrypted = insert.params[4];
  assert.equal(typeof encrypted, 'string');
  assert.ok(queries.filter((q) => q.sql.includes('pg_advisory_xact_lock')).length >= 2);
  await store.consume({ digest: 'digest', userId: 'user-a', sessionId: 'session-a', now });
  const deleteGrant = queries.at(-1);
  assert.ok(deleteGrant, 'Expected grant consumption SQL');
  assert.ok(deleteGrant.sql.includes('DELETE FROM square_oauth_grant'));
  assert.ok(deleteGrant.sql.includes('session_id=$4 AND expires_at>$5 RETURNING'));
});
