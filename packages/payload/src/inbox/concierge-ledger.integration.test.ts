import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import pg from 'pg';
import { createConciergeLedger, type ConciergeDatabase } from './concierge-ledger.ts';
import { schemaSql } from '../migrations/20261204_034000_atelier_concierge.ts';

import { conciergeTestPg } from './concierge-test-db.ts';

const config = conciergeTestPg();
test('concierge ledger serializes real PostgreSQL claims, budgets and teardown', {
  skip: !config && 'Set CONCIERGE_TEST_PG_SOCKET to a disposable local PostgreSQL server',
  timeout: 25_000,
}, async (t) => {
  assert.ok(config);
  const database = 'concierge_test_' + randomUUID().replaceAll('-', '');
  const control = new pg.Pool({ ...config, max: 1 });
  await control.query('CREATE DATABASE ' + database);
  const pool = new pg.Pool({ ...config, database, max: 12 });
  t.after(async () => {
    await pool.end();
    try { await control.query('DROP DATABASE ' + database); }
    finally { await control.end(); }
  });
  await pool.query(schemaSql);
  const db: ConciergeDatabase = {
    async transaction(run) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const value = await run({ query: <T extends Record<string, unknown>>(sql: string, params?: unknown[]) => client.query<T>(sql, params) });
        await client.query('COMMIT');
        return value;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally { client.release(); }
    },
  };
  const ledger = createConciergeLedger(db);
  const ready = { voice: true, video: false };
  const key = { tenant: 'atelier', customer: '101', conversation: '402' };
  await pool.query(`INSERT INTO atelier_concierge.budget VALUES
    ('atelier',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '2 hour',clock_timestamp()+interval '1 hour',100,70,NULL,180),
    ('stale',clock_timestamp()-interval '1 hour',clock_timestamp()+interval '2 hour',clock_timestamp()-interval '1 second',100,70,NULL,180)`);
  assert.deepEqual(await ledger.reserve(key, 'video', randomUUID(), ready), { allowed: false, reason: 'unavailable' });
  assert.deepEqual(await ledger.reserve({ ...key, tenant: 'stale' }, 'voice', randomUUID(), ready), { allowed: false, reason: 'usage-unverified' });

  const request = randomUUID();
  const first = await Promise.all(Array.from({ length: 5 }, () => ledger.reserve(key, 'voice', request, ready)));
  const created = first.filter((r) => r.allowed && r.created);
  assert.equal(created.length, 1);
  const granted = created[0];
  assert.ok(granted?.allowed);
  const lease = granted.lease.id;
  assert.ok(first.every((r) => r.allowed && r.lease.id === lease));
  assert.deepEqual(await ledger.reserve({ ...key, conversation: 'other' }, 'voice', request, ready), { allowed: false, reason: 'idempotency-conflict' });

  const budgetRace = await Promise.all(Array.from({ length: 4 }, (_, n) => ledger.reserve({ ...key, customer: 'racer-' + n }, 'voice', randomUUID(), ready)));
  assert.ok(budgetRace.every((r) => !r.allowed && r.reason === 'budget'));
  const claims = await Promise.all(['a', 'b', 'c'].map(async (worker) => ({ worker, ok: await ledger.claim(key.tenant, lease, worker) })));
  const winner = claims.find((r) => r.ok);
  assert.ok(winner);
  assert.equal(claims.filter((r) => r.ok).length, 1);
  assert.equal(await ledger.requestStop({ ...key, customer: 'other' }, lease, 'ended'), null);
  assert.equal(await ledger.requestStop({ ...key, tenant: 'stale' }, lease, 'ended'), null);
  assert.equal(await ledger.settle(key.tenant, lease, winner.worker, 10), false);
  assert.equal((await ledger.requestStop(key, lease, 'handoff'))?.state, 'closing');
  assert.equal((await ledger.requestStop(key, lease, 'ended'))?.stopReason, 'handoff');
  assert.equal(await ledger.claim(key.tenant, lease, 'd'), false);
  assert.equal(await ledger.settle(key.tenant, lease, 'wrong worker', 10), false);
  assert.equal(await ledger.settle(key.tenant, lease, winner.worker, 10), true);
  assert.equal(await ledger.settle(key.tenant, lease, winner.worker, 10), true);
  assert.equal(await ledger.settle(key.tenant, lease, winner.worker, 11), false);

  const next = await ledger.reserve(key, 'voice', randomUUID(), ready);
  assert.ok(next.allowed);
  await pool.query("UPDATE atelier_concierge.lease SET expires_at=clock_timestamp()-interval '1 minute' WHERE id=$1", [next.lease.id]);
  assert.equal(await ledger.claim(key.tenant, next.lease.id, winner.worker), false);
  assert.equal(await ledger.expire(key.tenant), 1);
  assert.equal(await ledger.settle(key.tenant, next.lease.id, null, 1), false);
  assert.equal(await ledger.settle(key.tenant, next.lease.id, null, 0), true);
  const fresh = await ledger.reserve(key, 'voice', randomUUID(), ready);
  assert.ok(fresh.allowed && fresh.created);
  assert.equal(await ledger.claim(key.tenant, fresh.lease.id, 'worker'), true);
  await ledger.requestStop(key, fresh.lease.id, 'budget');
  assert.equal(await ledger.settle(key.tenant, fresh.lease.id, 'worker', 130), true);
  assert.deepEqual(await ledger.reserve(key, 'voice', randomUUID(), ready), { allowed: false, reason: 'budget' });
});
