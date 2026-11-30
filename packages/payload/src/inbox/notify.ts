// How an open stream learns that a message was written (W8, the question
// docs/adr/0006-messaging-transport.md leaves to this workstream): Postgres
// LISTEN/NOTIFY on the database Payload already uses. No Redis, no broker.
//
// The Messages afterChange hook runs `pg_notify` on the request's own
// transaction, so Postgres delivers the notification only if the message
// commits. Each server process keeps one dedicated connection that LISTENs and
// fans notifications out to the streams it holds. A notification carries only
// the conversation id; the stream re-reads the thread from Payload, so a lost
// notification costs a poll interval, never a message.
import { sql } from '@payloadcms/db-postgres';
import type { CollectionAfterChangeHook, Payload, PayloadRequest } from 'payload';
import { relId } from './access.ts';

/** The channel name. Payload ids are digits, so the payload needs no escaping. */
export const INBOX_CHANNEL = 'atelier_inbox';

interface Executor {
  execute: (query: unknown) => Promise<unknown>;
}
interface PostgresAdapter {
  drizzle?: Executor;
  pool?: PgPool;
  sessions?: Record<string | number, { db?: Executor } | undefined>;
}
interface PgClient {
  query: (text: string) => Promise<unknown>;
  on: (event: 'notification' | 'error' | 'end', listener: (message?: { channel: string; payload?: string }) => void) => void;
  release: (error?: Error | boolean) => void;
}
interface PgPool {
  connect: () => Promise<PgClient>;
}

/** The executor for `req`'s open transaction, or the adapter's own connection. */
async function executorFor(req: PayloadRequest): Promise<Executor | undefined> {
  const db = req.payload.db as unknown as PostgresAdapter;
  const transactionID = await req.transactionID;
  if (transactionID !== undefined) {
    const session = db.sessions?.[transactionID]?.db;
    if (session !== undefined) return session;
  }
  return db.drizzle;
}

/** Notifies the streams of one conversation. Delivered when the surrounding transaction commits. */
export async function notifyConversation(req: PayloadRequest, conversationId: number | string): Promise<void> {
  const executor = await executorFor(req);
  if (executor === undefined) return;
  await executor.execute(sql`SELECT pg_notify(${INBOX_CHANNEL}, ${String(conversationId)})`);
}

/** Messages afterChange: a new message wakes its thread's streams. */
export const announceMessage: CollectionAfterChangeHook = async ({ doc, operation, req }) => {
  if (operation !== 'create') return doc;
  const conversation = relId((doc as { conversation?: unknown }).conversation);
  if (conversation !== undefined) await notifyConversation(req, conversation);
  return doc;
};

type Listener = () => void;

/** One LISTEN connection per process, shared by every stream it serves. */
class InboxListener {
  private client: PgClient | undefined;
  private connecting: Promise<boolean> | undefined;
  private readonly listeners = new Map<string, Set<Listener>>();

  // A plain field, not a parameter property: Node runs this file with type
  // stripping only, which refuses parameter properties.
  private readonly payload: Payload;

  constructor(payload: Payload) {
    this.payload = payload;
  }

  /** Calls `listener` whenever conversation `id` gets a message. Returns the unsubscribe function. */
  subscribe(id: string, listener: Listener): () => void {
    let set = this.listeners.get(id);
    if (set === undefined) {
      set = new Set();
      this.listeners.set(id, set);
    }
    set.add(listener);
    void this.ensureConnected();
    return () => {
      const current = this.listeners.get(id);
      current?.delete(listener);
      if (current?.size === 0) this.listeners.delete(id);
      if (this.listeners.size === 0) this.disconnect();
    };
  }

  /** True when notifications are arriving; streams poll faster when they are not. */
  get live(): boolean {
    return this.client !== undefined;
  }

  private ensureConnected(): Promise<boolean> {
    if (this.client !== undefined) return Promise.resolve(true);
    if (this.connecting !== undefined) return this.connecting;
    const pool = (this.payload.db as unknown as PostgresAdapter).pool;
    if (pool === undefined) return Promise.resolve(false);
    this.connecting = (async () => {
      try {
        const client = await pool.connect();
        client.on('notification', (message) => {
          if (message?.channel !== INBOX_CHANNEL || message.payload === undefined) return;
          for (const listener of this.listeners.get(message.payload) ?? []) listener();
        });
        // A dropped connection is replaced on the next subscribe; until then
        // every stream falls back to its poll.
        const drop = () => {
          if (this.client === client) this.client = undefined;
        };
        client.on('error', drop);
        client.on('end', drop);
        await client.query(`LISTEN ${INBOX_CHANNEL}`);
        this.client = client;
        return true;
      } catch (error) {
        this.payload.logger.warn({ err: error }, 'inbox: LISTEN failed; streams poll instead');
        return false;
      } finally {
        this.connecting = undefined;
      }
    })();
    return this.connecting;
  }

  private disconnect(): void {
    const client = this.client;
    this.client = undefined;
    if (client === undefined) return;
    client
      .query(`UNLISTEN ${INBOX_CHANNEL}`)
      .catch(() => undefined)
      .finally(() => client.release());
  }
}

const listeners = new WeakMap<Payload, InboxListener>();

/** The process's listener for `payload`'s database. */
export function inboxListener(payload: Payload): InboxListener {
  let listener = listeners.get(payload);
  if (listener === undefined) {
    listener = new InboxListener(payload);
    listeners.set(payload, listener);
  }
  return listener;
}
