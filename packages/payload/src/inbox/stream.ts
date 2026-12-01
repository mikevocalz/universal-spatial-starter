// `GET /payload-api/conversations/:id/stream?after=<iso>`: server-sent events
// for one open thread (docs/adr/0006-messaging-transport.md, decision 2).
// Served from the storefront's Payload mount in apps/web, authenticated with
// the Better Auth session like every other Payload route (cookie on web,
// bearer on native through expo/fetch).
//
// The stream never holds the only copy of a message. It sends what Payload
// has after the client's cursor, wakes on the Postgres notification from
// notify.ts, polls as a backstop, and closes itself after STREAM_LIFETIME_MS
// so the client reconnects with its cursor. Hosts that cap response length
// (serverless functions) therefore see bounded requests.
import type { Endpoint, PayloadRequest } from 'payload';
import { sideOf } from './access.ts';
import { messageCursorToken, parseMessageCursor } from './cursor.ts';
import { readMessages, loadThread } from './endpoints.ts';
import { fail, routeId } from './http.ts';
import { MAX_STREAMS_PER_USER, MESSAGE_PAGE_SIZE } from './limits.ts';
import { readUserId } from '../access/roles.ts';
import { inboxListener } from './notify.ts';
import { messageViews } from './views.ts';

/** How long one stream stays open before asking the client to reconnect. */
export const STREAM_LIFETIME_MS = 4 * 60_000;
/** Backstop poll while notifications arrive, and while they do not. */
const POLL_LIVE_MS = 30_000;
const POLL_FALLBACK_MS = 5_000;
/** A comment line often enough that proxies do not close an idle stream. */
const HEARTBEAT_MS = 15_000;

const encoder = new TextEncoder();
const frame = (event: string, data: unknown) => encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);

/** Open streams per user in this process (security review M4). */
const openStreams = new Map<string, number>();

export const streamEndpoint: Endpoint = {
  path: '/:id/stream',
  method: 'get',
  handler: async (req: PayloadRequest) => {
    const thread = await loadThread(req, routeId(req));
    if (!thread.ok) return thread.response;
    const conversationId = String(thread.doc.id);
    const userKey = String(readUserId(req.user));
    if ((openStreams.get(userKey) ?? 0) >= MAX_STREAMS_PER_USER) return fail(429, 'Too many open conversations on this account. Close one and try again.');
    openStreams.set(userKey, (openStreams.get(userKey) ?? 0) + 1);
    let counted = true;
    const release = () => {
      if (!counted) return;
      counted = false;
      const left = (openStreams.get(userKey) ?? 1) - 1;
      if (left <= 0) openStreams.delete(userKey);
      else openStreams.set(userKey, left);
    };
    const listener = inboxListener(req.payload);
    let cursor = parseMessageCursor(req.query?.after) ?? { at: new Date().toISOString() };

    let closed = false;
    let running = false;
    let again = false;
    const timers: ReturnType<typeof setInterval>[] = [];
    let unsubscribe: (() => void) | undefined;

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const close = () => {
          if (closed) return;
          closed = true;
          release();
          unsubscribe?.();
          for (const timer of timers) clearInterval(timer);
          try {
            controller.close();
          } catch {
            // Already closed by the client.
          }
        };
        const send = (chunk: Uint8Array) => {
          if (closed) return;
          try {
            controller.enqueue(chunk);
          } catch {
            close();
          }
        };

        // Reads and sends whatever is newer than the cursor. Runs one at a
        // time; a wake-up during a read schedules one more.
        const flush = async (): Promise<void> => {
          if (closed) return;
          if (running) {
            again = true;
            return;
          }
          running = true;
          try {
            // Access is checked again on every read, against the thread and
            // the reader as they are now: a reassigned advisor, a changed role
            // or a deleted account stops receiving at the next read.
            const [current, reader] = await Promise.all([
              req.payload.findByID({ collection: 'conversations', id: conversationId, depth: 0, overrideAccess: true, req }).catch(() => null),
              req.payload.findByID({ collection: 'users', id: userKey, depth: 0, overrideAccess: true, req }).catch(() => null),
            ]);
            if (!current || !reader || sideOf(reader, { customer: current.customer, staff: current.staff }) === undefined) {
              send(frame('gone', {}));
              close();
              return;
            }
            for (;;) {
              const docs = await readMessages(req, conversationId, { after: cursor });
              if (docs.length === 0) break;
              for (const view of await messageViews(req, docs)) send(frame('message', view));
              const last = docs[docs.length - 1]!;
              const next = parseMessageCursor(`${last.createdAt}~${last.id}`);
              if (!next) break;
              cursor = next;
              if (docs.length < MESSAGE_PAGE_SIZE) break;
            }
          } catch (error) {
            req.payload.logger.warn({ err: error }, `inbox: stream read failed for conversation ${conversationId}`);
          } finally {
            running = false;
            if (again && !closed) {
              again = false;
              void flush();
            }
          }
        };

        send(encoder.encode('retry: 3000\n\n'));
        send(frame('ready', { cursor: messageCursorToken(cursor) }));
        unsubscribe = listener.subscribe(conversationId, () => void flush());
        timers.push(setInterval(() => send(encoder.encode(': ping\n\n')), HEARTBEAT_MS));
        let lastPoll = Date.now();
        timers.push(
          setInterval(() => {
            const every = listener.live ? POLL_LIVE_MS : POLL_FALLBACK_MS;
            if (Date.now() - lastPoll < every) return;
            lastPoll = Date.now();
            void flush();
          }, POLL_FALLBACK_MS),
        );
        const opened = Date.now();
        timers.push(
          setInterval(() => {
            if (Date.now() - opened < STREAM_LIFETIME_MS) return;
            send(frame('reconnect', { cursor: messageCursorToken(cursor) }));
            close();
          }, 10_000),
        );
        // Anything written between the client's last read and this stream opening.
        void flush();
      },
      cancel() {
        closed = true;
        release();
        unsubscribe?.();
        for (const timer of timers) clearInterval(timer);
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'private, no-store, no-transform',
        Connection: 'keep-alive',
        // Turns off response buffering in nginx-style proxies.
        'X-Accel-Buffering': 'no',
      },
    });
  },
};
