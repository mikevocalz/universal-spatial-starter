import { sql } from '@payloadcms/db-postgres';
import type { PayloadRequest } from 'payload';

/**
 * Takes a transaction-scoped Postgres advisory lock on one user's wishlist.
 * The lock is released when the request's transaction commits or rolls back.
 * Throws when `req` has no open transaction: without one the lock would be
 * released at once and protect nothing.
 */
export async function lockWishlist(req: PayloadRequest, customer: number | string): Promise<void> {
  const transactionID = await req.transactionID;
  const db = req.payload.db;
  const session = transactionID === undefined ? undefined : db.sessions?.[transactionID]?.db;
  // The adapter types sessions for SQLite too; only a Postgres transaction has execute.
  if (session === undefined || !('execute' in session)) throw new Error('lockWishlist needs an open transaction on req.');
  await session.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`atelier:wishlist:${String(customer)}`}))`);
}
