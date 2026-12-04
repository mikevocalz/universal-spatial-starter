import { sql } from '@payloadcms/db-postgres';
import type { PayloadRequest } from 'payload';

/**
 * A transaction-scoped advisory lock on one string key, released when the
 * request's transaction ends. Throws without an open transaction on `req`.
 */
export async function lockKey(req: PayloadRequest, key: string): Promise<void> {
  const transactionID = await req.transactionID;
  const db = req.payload.db;
  const session = transactionID === undefined ? undefined : db.sessions?.[transactionID]?.db;
  // The adapter types sessions for SQLite too; only a Postgres transaction has execute.
  if (session === undefined || !('execute' in session)) throw new Error('lockKey needs an open transaction on req.');
  await session.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${key}))`);
}
