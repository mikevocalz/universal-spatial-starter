import { z } from 'zod';
import type { SquareOAuthConfig, SquareToken } from './oauth.ts';
import type { SquareTokenCipher } from './crypto.ts';
import type { PendingGrant, RevocationEvent, SquareConnection, SquareConnectionStore } from './store.ts';

type Row = Record<string, unknown>;
export interface SquareSql {
  query<RowType extends Row = Row>(sql: string, parameters?: unknown[]): Promise<{ rows: RowType[] }>;
}
export interface SquareDatabase extends SquareSql {
  transaction<T>(run: (tx: SquareSql) => Promise<T>): Promise<T>;
}
export interface SquarePgPool extends SquareSql {
  connect(): Promise<SquareSql & { release(): void }>;
}

/** Accepts a host-owned pg-compatible pool. Every transaction uses a single
 * checked-out connection, including on Neon. Do not use statement pooling. */
export function squarePostgresDatabase(pool: SquarePgPool): SquareDatabase {
  return {
    query: (sql, parameters) => pool.query(sql, parameters),
    async transaction(run) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await run(client);
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    },
  };
}
const date = z.coerce.date();
const grantRow = z.object({
  digest: z.string(), organization_id: z.string(), user_id: z.string(), session_id: z.string(),
  started_at: date, expires_at: date, scopes: z.array(z.string()),
});
const connectionRow = z.object({
  organization_id: z.string(), merchant_id: z.string(), state: z.enum(['active', 'disconnected', 'revoked']),
  scopes: z.array(z.string()), authorized_at: date, refreshed_at: date, expires_at: date, consent_intent_at: date,
  encrypted_token: z.string().nullable(),
});
const tokenSchema = z.object({
  access_token: z.string().min(1), refresh_token: z.string().min(1),
  merchant_id: z.string().min(1), expires_at: z.iso.datetime({ offset: true }),
});

export function createSquarePostgresStore(
  database: SquareDatabase,
  config: Pick<SquareOAuthConfig, 'environment' | 'clientId'>,
  cipher: SquareTokenCipher,
): SquareConnectionStore {
  const namespace = JSON.stringify([config.environment, config.clientId]);
  const binding = (organizationId: string, merchantId: string) => ['square-credentials-v1', namespace, organizationId, merchantId];
  function decode(row: Row, decrypt = true): SquareConnection {
    const value = connectionRow.parse(row);
    let token: SquareToken | null = null;
    if (value.state === 'active' && decrypt) {
      if (!value.encrypted_token) throw new Error('Missing Square credentials');
      token = tokenSchema.parse(JSON.parse(cipher.open(value.encrypted_token, binding(value.organization_id, value.merchant_id))));
      if (token.merchant_id !== value.merchant_id) throw new Error('Square merchant binding mismatch');
    }
    return {
      organizationId: value.organization_id, merchantId: value.merchant_id, state: value.state,
      scopes: value.scopes, authorizedAt: value.authorized_at, refreshedAt: value.refreshed_at,
      expiresAt: value.expires_at, consentIntentAt: value.consent_intent_at, token,
    };
  }
  async function lock(tx: SquareSql, kind: string, id: string) {
    await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [JSON.stringify([namespace, kind, id])]);
  }
  async function load(tx: SquareSql, organizationId: string, forUpdate = false, decrypt = true) {
    const result = await tx.query(
      'SELECT * FROM square_merchant_connection WHERE namespace = $1 AND organization_id = $2' + (forUpdate ? ' FOR UPDATE' : ''),
      [namespace, organizationId],
    );
    const row = result.rows[0];
    return row ? decode(row, decrypt) : null;
  }
  async function write(tx: SquareSql, value: SquareConnection, consentIntentAt = value.consentIntentAt ?? value.authorizedAt) {
    const encrypted = value.state === 'active' && value.token
      ? cipher.seal(JSON.stringify(value.token), binding(value.organizationId, value.merchantId)) : null;
    if ((value.state === 'active') !== (encrypted !== null) || (value.token && value.token.merchant_id !== value.merchantId)) {
      throw new Error('Invalid Square connection');
    }
    await tx.query(
      'INSERT INTO square_merchant_connection (namespace, organization_id, merchant_id, state, encrypted_token, scopes, authorized_at, refreshed_at, expires_at, consent_intent_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ' +
      'ON CONFLICT (namespace, organization_id) DO UPDATE SET merchant_id=EXCLUDED.merchant_id, state=EXCLUDED.state, encrypted_token=EXCLUDED.encrypted_token, scopes=EXCLUDED.scopes, authorized_at=EXCLUDED.authorized_at, refreshed_at=EXCLUDED.refreshed_at, expires_at=EXCLUDED.expires_at, consent_intent_at=EXCLUDED.consent_intent_at, last_refresh_failure_at=NULL',
      [namespace, value.organizationId, value.merchantId, value.state, encrypted, value.scopes, value.authorizedAt, value.refreshedAt, value.expiresAt, consentIntentAt],
    );
  }
  return {
    namespace,
    async begin(grant: PendingGrant) {
      // Enforce one pending grant per user and organization in the database.
      // A single UPSERT is atomic even across workers; a failed insert does
      // not destroy the previous grant. Older concurrent requests cannot
      // overwrite a later grant that has already been persisted.
      const result = await database.query(
        'INSERT INTO square_oauth_grant (namespace,digest,organization_id,user_id,session_id,started_at,expires_at,scopes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ' +
        'ON CONFLICT (namespace,user_id,organization_id) DO UPDATE SET digest=EXCLUDED.digest, session_id=EXCLUDED.session_id, started_at=EXCLUDED.started_at, expires_at=EXCLUDED.expires_at, scopes=EXCLUDED.scopes ' +
        'WHERE square_oauth_grant.started_at <= EXCLUDED.started_at RETURNING digest',
        [namespace, grant.digest, grant.organizationId, grant.userId, grant.sessionId, grant.startedAt, grant.expiresAt, grant.scopes],
      );
      if (result.rows.length !== 1) throw new Error('A newer Square authorization already exists');
    },
    async consume(input) {
      // One statement, including expiry and the initiating session. Wrong
      // actors cannot consume another session's pending grant.
      const result = await database.query(
        'DELETE FROM square_oauth_grant WHERE namespace=$1 AND digest=$2 AND user_id=$3 AND session_id=$4 AND expires_at>$5 RETURNING *',
        [namespace, input.digest, input.userId, input.sessionId, input.now],
      );
      if (!result.rows[0]) return null;
      const row = grantRow.parse(result.rows[0]);
      return { digest: row.digest, organizationId: row.organization_id, userId: row.user_id,
        sessionId: row.session_id, startedAt: row.started_at, expiresAt: row.expires_at, scopes: row.scopes };
    },
    async connect(value, grantStartedAt = value.authorizedAt) {
      if (grantStartedAt > value.authorizedAt) throw new Error('Invalid Square consent timestamps');
      await database.transaction(async (tx) => {
        await lock(tx, 'organization', value.organizationId);
        await lock(tx, 'merchant', value.merchantId);
        const current = await load(tx, value.organizationId, true, false);
        if (current && ((current.consentIntentAt ?? current.authorizedAt) >= grantStartedAt || current.authorizedAt >= value.authorizedAt ||
          (current.state === 'active' && current.merchantId !== value.merchantId))) {
          throw new Error('Square connection changed; restart authorization');
        }
        const revoked = await tx.query(
          'SELECT 1 FROM square_revocation_event WHERE namespace=$1 AND merchant_id=$2 AND created_at >= $3 LIMIT 1',
          [namespace, value.merchantId, value.authorizedAt],
        );
        if (revoked.rows.length) throw new Error('Square authorization revoked; reconnect');
        // Unique merchant constraint prevents a different organization from
        // taking the same merchant (including previously disconnected records).
        await write(tx, value, grantStartedAt);
      });
    },
    get: (organizationId) => load(database, organizationId),
    async getMetadata(organizationId) {
      const connection = await load(database, organizationId, false, false);
      if (!connection) return null;
      const { token: _token, ...metadata } = connection;
      return metadata;
    },
    async mutate(organizationId, update) {
      return database.transaction(async (tx) => {
        await lock(tx, 'organization', organizationId);
        const current = await load(tx, organizationId, true);
        if (!current) return null;
        const next = await update(current);
        if (!next) return current;
        if (next.organizationId !== current.organizationId || next.merchantId !== current.merchantId ||
            next.authorizedAt.getTime() !== current.authorizedAt.getTime()) throw new Error('Cannot change Square connection identity');
        // Preserve the original intent watermark on ordinary token renewal.
        const value = { ...next, consentIntentAt: current.consentIntentAt ?? current.authorizedAt };
        await write(tx, value);
        return value;
      });
    },
    async disconnect(organizationId, revoke) {
      await database.transaction(async (tx) => {
        await lock(tx, 'organization', organizationId);
        // Only merchant metadata is needed to revoke with the application
        // secret. A missing historical AES key must never trap an active grant.
        const current = await load(tx, organizationId, true, false);
        if (!current || current.state !== 'active') return;
        await revoke(current.merchantId, tx);
        // Use the database clock after provider success. This also invalidates
        // callbacks that consumed their state before disconnect took the lock.
        await tx.query("UPDATE square_merchant_connection SET state='disconnected', encrypted_token=NULL, consent_intent_at=GREATEST(consent_intent_at,clock_timestamp()) WHERE namespace=$1 AND organization_id=$2",
          [namespace, organizationId]);
        await tx.query('DELETE FROM square_oauth_grant WHERE namespace=$1 AND organization_id=$2 AND started_at <= (SELECT consent_intent_at FROM square_merchant_connection WHERE namespace=$1 AND organization_id=$2)', [namespace, organizationId]);
      });
    },
    async listDue(_now, refreshedBefore, expiresBefore, limit, afterOrganizationId) {
      const result = await database.query(
        "SELECT organization_id FROM square_merchant_connection WHERE namespace=$1 AND state='active' AND (refreshed_at <= $2 OR expires_at <= $3) AND ($5::text IS NULL OR organization_id > $5) ORDER BY organization_id LIMIT $4",
        [namespace, refreshedBefore, expiresBefore, limit, afterOrganizationId ?? null],
      );
      return result.rows.map((row) => z.string().parse(row.organization_id));
    },
    async recordRevocation(event: RevocationEvent) {
      return database.transaction(async (tx) => {
        await lock(tx, 'merchant', event.merchantId);
        const result = await tx.query(
          'INSERT INTO square_revocation_event (namespace,event_id,merchant_id,created_at) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING event_id',
          [namespace, event.eventId, event.merchantId, event.createdAt],
        );
        if (!result.rows.length) return false;
        await tx.query(
          "UPDATE square_merchant_connection SET state='revoked', encrypted_token=NULL WHERE namespace=$1 AND merchant_id=$2 AND state='active' AND authorized_at <= $3",
          [namespace, event.merchantId, event.createdAt],
        );
        return true;
      });
    },
    async health(window) {
      const counts = await database.query(
        "SELECT count(*) FILTER (WHERE state='active')::int AS active, count(*) FILTER (WHERE state='disconnected')::int AS disconnected, " +
        "count(*) FILTER (WHERE state='revoked')::int AS revoked, " +
        "count(*) FILTER (WHERE state='active' AND (refreshed_at <= $2 OR expires_at <= $3))::int AS refresh_due, " +
        "count(*) FILTER (WHERE state='active' AND refreshed_at <= $4)::int AS renewal_overdue, " +
        "count(*) FILTER (WHERE state='active' AND expires_at <= $5)::int AS expired, " +
        '(SELECT count(*)::int FROM square_oauth_grant WHERE namespace=$1 AND expires_at > $5) AS pending_grants, ' +
        '(SELECT max(received_at) FROM square_revocation_event WHERE namespace=$1) AS last_revocation_received_at ' +
        'FROM square_merchant_connection WHERE namespace=$1',
        [namespace, window.refreshedBefore, window.expiresBefore, window.overdueBefore, window.now],
      );
      const count = z.number().int().nonnegative();
      const row = z.object({ active: count, disconnected: count, revoked: count, refresh_due: count, renewal_overdue: count,
        expired: count, pending_grants: count, last_revocation_received_at: date.nullable() }).parse(counts.rows[0]);
      return { active: row.active, disconnected: row.disconnected, revoked: row.revoked, refreshDue: row.refresh_due,
        renewalOverdue: row.renewal_overdue, expired: row.expired, pendingGrants: row.pending_grants,
        lastRevocationReceivedAt: row.last_revocation_received_at };
    },
    async recordRefreshFailure(organizationId, at) {
      await database.query('UPDATE square_merchant_connection SET last_refresh_failure_at=$3 WHERE namespace=$1 AND organization_id=$2',
        [namespace, organizationId, at]);
    },
    async recordWebhookDelivery(at) {
      await database.query('INSERT INTO square_webhook_delivery (namespace,last_verified_at) VALUES ($1,$2) ' +
        'ON CONFLICT (namespace) DO UPDATE SET last_verified_at=GREATEST(square_webhook_delivery.last_verified_at, EXCLUDED.last_verified_at)',
        [namespace, at]);
    },
    async signals(organizationId) {
      const result = await database.query(
        'SELECT (SELECT last_refresh_failure_at FROM square_merchant_connection WHERE namespace=$1 AND organization_id=$2) AS last_refresh_failure_at, ' +
        '(SELECT last_verified_at FROM square_webhook_delivery WHERE namespace=$1) AS last_verified_delivery_at, ' +
        '(SELECT max(e.created_at) FROM square_revocation_event e JOIN square_merchant_connection c ON c.namespace=e.namespace AND c.merchant_id=e.merchant_id ' +
        'WHERE c.namespace=$1 AND c.organization_id=$2) AS last_revocation_at',
        [namespace, organizationId],
      );
      const row = z.object({ last_refresh_failure_at: date.nullable(), last_verified_delivery_at: date.nullable(), last_revocation_at: date.nullable() })
        .parse(result.rows[0]);
      return { lastRefreshFailureAt: row.last_refresh_failure_at, lastVerifiedDeliveryAt: row.last_verified_delivery_at, lastRevocationAt: row.last_revocation_at };
    },
    async purgeExpiredGrants(now) {
      await database.query('DELETE FROM square_oauth_grant WHERE namespace=$1 AND expires_at <= $2', [namespace, now]);
    },
  };
}
