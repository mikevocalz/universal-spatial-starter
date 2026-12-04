import { randomUUID } from 'node:crypto';
import { evaluateAdmission, type StopReason } from './concierge-policy.ts';

type Mode = 'voice' | 'video';
type State = 'reserved' | 'active' | 'closing' | 'settled';
type Key = { tenant: string; customer: string; conversation: string };
type Window = {
  period_start: string; period_end: Date; verified_until: Date; cap_micros: string;
  voice_micros: string | null; video_micros: string | null; max_seconds: number;
};
type Row = { id: string; mode: Mode; state: State; expires_at: Date; stop_reason: StopReason | null };
type Lease = { id: string; mode: Mode; state: State; expiresAt: string; stopReason: StopReason | null };
export interface ConciergeTransaction {
  query<T extends Record<string, unknown> = Record<string, unknown>>(sql: string, parameters?: unknown[]): Promise<{ rows: T[] }>;
}
export interface ConciergeDatabase {
  transaction<T>(run: (tx: ConciergeTransaction) => Promise<T>): Promise<T>;
}
type Denied = 'unavailable' | 'existing-session' | 'usage-unverified' | 'budget' | 'idempotency-conflict';
type Result = { allowed: true; lease: Lease; created: boolean } | { allowed: false; reason: Denied };

const asLease = (row: Row): Lease => ({ id: row.id, mode: row.mode, state: row.state, expiresAt: row.expires_at.toISOString(), stopReason: row.stop_reason });

async function locked<T>(db: ConciergeDatabase, tenant: string, run: (tx: ConciergeTransaction) => Promise<T>): Promise<T> {
  // Every write serializes by tenant, including reconciliation. Budget reads
  // and lease insert share a transaction on one connection.
  return db.transaction(async (tx) => {
    await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [JSON.stringify(['atelier-concierge-v1', tenant])]);
    return run(tx);
  });
}
async function clock(tx: ConciergeTransaction): Promise<Date> {
  const now = (await tx.query<{ now: Date }>('SELECT clock_timestamp() AS now')).rows[0]?.now;
  if (!(now instanceof Date) || !Number.isFinite(now.valueOf())) throw new Error('Missing concierge database clock');
  return now;
}

/** Internal only. Principal and conversation must come from the authenticated
 * owner check, tenant from server configuration. Provider calls stay outside
 * DB transactions and must claim the resulting lease once before starting. */
export function createConciergeLedger(db: ConciergeDatabase) {
  return {
    async reserve(key: Key, mode: Mode, requestId: string, ready: Readonly<Record<Mode, boolean>>): Promise<Result> {
      if (!ready[mode]) return { allowed: false, reason: 'unavailable' };
      return locked(db, key.tenant, async (tx) => {
        const now = await clock(tx);
        const params = [key.tenant, key.customer, key.conversation];
        const replay = (await tx.query<Row & { conversation: string }>(
          'SELECT * FROM atelier_concierge.lease WHERE tenant=$1 AND customer=$2 AND request_id=$3',
          [key.tenant, key.customer, requestId],
        )).rows[0];
        if (replay) return replay.mode === mode && replay.conversation === key.conversation
          ? { allowed: true, lease: asLease(replay), created: false }
          : { allowed: false, reason: 'idempotency-conflict' };
        const window = (await tx.query<Window>(
          'SELECT period_start::text, period_end, verified_until, cap_micros, voice_micros, video_micros, max_seconds FROM atelier_concierge.budget WHERE tenant=$1 AND period_start<=$2 AND period_end>$2 ORDER BY period_start DESC LIMIT 1',
          [key.tenant, now],
        )).rows[0];
        if (!window || window.verified_until <= now) return { allowed: false, reason: 'usage-unverified' };
        const previous = (await tx.query(
          "SELECT id FROM atelier_concierge.lease WHERE tenant=$1 AND period_start<>$2 AND state<>'settled' LIMIT 1",
          [key.tenant, window.period_start],
        )).rows;
        if (previous.length) return { allowed: false, reason: 'usage-unverified' };
        const active = (await tx.query(
          "SELECT id FROM atelier_concierge.lease WHERE tenant=$1 AND customer=$2 AND state<>'settled' LIMIT 1",
          params.slice(0, 2),
        )).rows;
        const spent = (await tx.query<{ charged: string }>(
          'SELECT COALESCE(SUM(COALESCE(actual_micros,reserved_micros)),0)::text AS charged FROM atelier_concierge.lease WHERE tenant=$1 AND period_start=$2',
          [key.tenant, window.period_start],
        )).rows[0]?.charged;
        if (spent === undefined) throw new Error('Missing concierge ledger balance');
        const remaining = Math.max(0, Number(window.cap_micros) - Number(spent));
        const estimate = mode === 'voice' ? window.voice_micros : window.video_micros;
        const decision = evaluateAdmission({
          mode, authenticated: true, available: true, activeLiveSession: active.length > 0,
          usageVerified: Number.isSafeInteger(Number(spent)),
          remainingBudgetMicros: remaining, estimatedLeaseMicros: estimate === null ? null : Number(estimate),
        });
        if (!decision.allowed) return { allowed: false, reason: decision.reason === 'sign-in' ? 'unavailable' : decision.reason };
        const expiresAt = new Date(Math.min(+now + window.max_seconds * 1000, +window.period_end, +window.verified_until));
        if (expiresAt <= now) return { allowed: false, reason: 'usage-unverified' };
        const row = (await tx.query<Row>(
          'INSERT INTO atelier_concierge.lease (id,tenant,customer,conversation,request_id,mode,period_start,reserved_micros,expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
          [randomUUID(), ...params, requestId, mode, window.period_start, decision.reserveMicros, expiresAt],
        )).rows[0];
        if (!row) throw new Error('Concierge reservation did not persist');
        return { allowed: true, lease: asLease(row), created: true };
      });
    },
    /** A single worker wins; a crash after claiming never makes the same
     * lease startable again. Expired/reserved rows still hold their budget. */
    async claim(tenant: string, id: string, worker: string): Promise<boolean> {
      return locked(db, tenant, async (tx) => (await tx.query(
        "UPDATE atelier_concierge.lease SET state='active', worker=$3 WHERE tenant=$1 AND id=$2 AND state='reserved' AND expires_at>clock_timestamp() RETURNING id",
        [tenant, id, worker],
      )).rows.length === 1);
    },
    async requestStop(key: Key, id: string, reason: StopReason): Promise<Lease | null> {
      return locked(db, key.tenant, async (tx) => {
        const row = (await tx.query<Row>(
          "UPDATE atelier_concierge.lease SET state=CASE WHEN state='settled' THEN state ELSE 'closing' END, stop_reason=COALESCE(stop_reason,$5) WHERE tenant=$1 AND customer=$2 AND conversation=$3 AND id=$4 RETURNING *",
          [key.tenant, key.customer, key.conversation, id, reason],
        )).rows[0];
        return row ? asLease(row) : null;
      });
    },
    /** Used by the teardown worker, independent of connected clients. A
     * timeout never releases reserved funds before teardown and reconciliation. */
    async expire(tenant: string): Promise<number> {
      return locked(db, tenant, async (tx) => (await tx.query(
        "UPDATE atelier_concierge.lease SET state='closing', stop_reason='maximum-duration' WHERE tenant=$1 AND state IN ('active','reserved') AND expires_at<=clock_timestamp() RETURNING id",
        [tenant],
      )).rows.length);
    },
    /** Worker-only after verifying close and measured/provider charge. Do not
     * cap actual spend at the estimate: an overage must suppress new starts. */
    async settle(tenant: string, id: string, worker: string | null, actualMicros: number): Promise<boolean> {
      if (!Number.isSafeInteger(actualMicros) || actualMicros < 0) return false;
      return locked(db, tenant, async (tx) => (await tx.query(
        "UPDATE atelier_concierge.lease SET state='settled', actual_micros=$4 WHERE tenant=$1 AND id=$2 AND worker IS NOT DISTINCT FROM $3 AND (state='closing' OR (state='settled' AND actual_micros=$4)) AND (worker IS NOT NULL OR $4=0) RETURNING id",
        [tenant, id, worker, actualMicros],
      )).rows.length === 1);
    },
  };
}
