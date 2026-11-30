import { sql } from '@payloadcms/db-postgres';
import type { PayloadRequest } from 'payload';

/** The slice of the Postgres adapter this module reads (as in wishlists/lock.ts). */
interface PostgresSessions {
  sessions?: Record<string | number, { db?: { execute: (query: unknown) => Promise<unknown> } } | undefined>;
}

/**
 * A transaction-scoped advisory lock on one string key, released when the
 * request's transaction ends. Throws without an open transaction on `req`.
 */
export async function lockKey(req: PayloadRequest, key: string): Promise<void> {
  const transactionID = await req.transactionID;
  const db = req.payload.db as unknown as PostgresSessions;
  const session = transactionID === undefined ? undefined : db.sessions?.[transactionID]?.db;
  if (session === undefined) throw new Error('lockKey needs an open transaction on req.');
  await session.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${key}))`);
}
