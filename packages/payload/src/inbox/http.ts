// Request and response helpers shared by the Inbox endpoints (W8).
import { sql } from '@payloadcms/db-postgres';
import { commitTransaction, initTransaction, killTransaction, type CollectionSlug, type PayloadRequest, type Where } from 'payload';
import { MAX_INBOX_BODY_BYTES } from './limits.ts';

const PRIVATE = { 'Cache-Control': 'private, no-store' } as const;

/** A private JSON answer; nothing an Inbox endpoint returns may be cached. */
export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: PRIVATE });
}

/** A JSON error in Payload's `{ errors: [{ message }] }` shape. */
export function fail(status: number, message: string): Response {
  return json({ errors: [{ message }] }, status);
}

export type Body = { ok: true; value: Record<string, unknown> } | { ok: false; response: Response };

/** Reads a JSON object body, refusing anything over {@link MAX_INBOX_BODY_BYTES} before it is parsed. */
export async function readBody(req: PayloadRequest): Promise<Body> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > MAX_INBOX_BODY_BYTES) return { ok: false, response: fail(413, 'The body is too large.') };
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  const reader = req.body?.getReader();
  if (reader !== undefined) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > MAX_INBOX_BODY_BYTES) {
        await reader.cancel();
        return { ok: false, response: fail(413, 'The body is too large.') };
      }
      chunks.push(value);
    }
  }
  const text = new TextDecoder().decode(Buffer.concat(chunks));
  if (text.trim() === '') return { ok: true, value: {} };
  try {
    const value = JSON.parse(text) as unknown;
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return { ok: false, response: fail(400, 'The body must be a JSON object.') };
    return { ok: true, value: value as Record<string, unknown> };
  } catch {
    return { ok: false, response: fail(400, 'The body must be JSON.') };
  }
}

/** The route's `:id`, or `undefined`. */
export function routeId(req: PayloadRequest): string | undefined {
  const id = req.routeParams?.id;
  if (typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)) return id;
  if (typeof id === 'number') return String(id);
  return undefined;
}

/** A trimmed string of at most `max` characters, or `undefined` when missing or blank. */
export function text(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed === '' || trimmed.length > max ? undefined : trimmed;
}

/** The slice of the Postgres adapter the lock reads (as in bags/lock.ts). */
interface PostgresSessions {
  sessions?: Record<string | number, { db?: { execute: (query: unknown) => Promise<unknown> } } | undefined>;
}

/**
 * A transaction-scoped Postgres advisory lock on `key`, released when the
 * request's transaction ends. Throws without an open transaction, where the
 * lock would protect nothing.
 */
export async function lockKey(req: PayloadRequest, key: string): Promise<void> {
  const transactionID = await req.transactionID;
  const db = req.payload.db as unknown as PostgresSessions;
  const session = transactionID === undefined ? undefined : db.sessions?.[transactionID]?.db;
  if (session === undefined) throw new Error('lockKey needs an open transaction on req.');
  await session.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`atelier:${key}`}))`);
}

/**
 * Runs `work` in a transaction on `req`: committed when it returns, rolled
 * back when it throws. Only the transaction's owner commits or rolls back.
 */
export async function inTransaction<T>(req: PayloadRequest, work: () => Promise<T>): Promise<T> {
  const owner = await initTransaction(req);
  try {
    const result = await work();
    if (owner) await commitTransaction(req);
    return result;
  } catch (error) {
    if (owner) {
      try {
        await killTransaction(req);
      } catch (rollbackError) {
        req.payload.logger.error({ err: rollbackError }, 'inbox rollback failed');
      }
    }
    throw error;
  }
}

/**
 * A 429 when `collection` already holds `max` rows matching `where`, or
 * `undefined` to go on. Counted in Postgres, so the limit holds across server
 * processes without a shared cache.
 */
export async function overLimit(req: PayloadRequest, collection: CollectionSlug, where: Where, max: number, message: string): Promise<Response | undefined> {
  const { totalDocs } = await req.payload.count({ collection, where, overrideAccess: true, req });
  return totalDocs >= max ? fail(429, message) : undefined;
}

/** An ISO time `ms` milliseconds ago. */
export const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
