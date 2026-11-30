// The shared webhook processor (docs/adr/0015-commerce-and-stripe-boundary.md,
// "Webhook processing"). Order of work, for every provider:
//
//   1. verify       the caller verifies the signature or auth header first and
//                   passes only a verified event here; nothing unverified is
//                   ever stored
//   2. claim        one transaction takes an advisory lock on
//                   (provider, event id) and reads the row: an event already
//                   processed or skipped is answered as a duplicate
//   3. process      the handler runs on the same transaction, so its writes
//                   and the row's `processed` status commit together
//   4. on failure   the transaction rolls back, and a second, short one
//                   records `failed`, attempts + 1 and a scrubbed error; the
//                   caller answers 5xx so the provider retries
//
// Rows keep a hash of the body, never the body.
import { commitTransaction, createPayloadRequest, initTransaction, killTransaction, type Payload, type PayloadRequest } from 'payload';
import { lockKey } from './lock.ts';
import { scrubError, scrubText } from './scrub.ts';
import type { WebhookEnvironment, WebhookProvider } from './types.ts';

/** A verified event, reduced to what a row keeps. */
export interface VerifiedEvent {
  readonly provider: WebhookProvider;
  /** The provider's own event id (Stripe `evt_...`, RevenueCat `event.id`). */
  readonly eventId: string;
  readonly type: string;
  readonly environment: WebhookEnvironment;
  /** When the provider says the event happened, if it says. */
  readonly occurredAt?: Date | undefined;
  /** {@link import('./hash.ts').payloadHash} of the delivered body. */
  readonly payloadHash: string;
  /**
   * The id of what the event is about, when reconcile needs it to fetch the
   * state again (RevenueCat: the user id; RevenueCat has no event lookup).
   */
  readonly subject?: string | undefined;
  /**
   * The analytics event to send once this event is processed, kept on the
   * row so reconcile can send it too (RevenueCat: a PendingServerEvent from
   * src/revenuecat/events.ts). Registry properties and a user id only.
   */
  readonly serverEvent?: object | null | undefined;
}

/** What a handler did with the event. */
export type HandlerResult = 'processed' | 'skipped';

/** Runs inside the event's transaction; every write must pass `req`. */
export type EventHandler = (req: PayloadRequest) => Promise<HandlerResult>;

export type ProcessOutcome =
  | { readonly outcome: 'processed' | 'skipped'; readonly rowId: string | number }
  | { readonly outcome: 'duplicate'; readonly rowId: string | number }
  | { readonly outcome: 'failed'; readonly error: string };

/** Hooks later wiring connects to Sentry; never handed a body or a secret. */
export interface ProcessorHooks {
  readonly onError?: (domain: 'webhooks', error: unknown, context: { provider: WebhookProvider; type: string; eventId: string }) => void;
}

const MAX_ID = 255;

function assertEvent(event: VerifiedEvent): void {
  if (typeof event.eventId !== 'string' || event.eventId === '' || event.eventId.length > MAX_ID) throw new Error('A webhook event needs an id of 1 to 255 characters.');
  if (typeof event.type !== 'string' || event.type === '' || event.type.length > MAX_ID) throw new Error('A webhook event needs a type of 1 to 255 characters.');
  if (!/^[0-9a-f]{64}$/.test(event.payloadHash)) throw new Error('payloadHash must be a SHA-256 hex digest.');
}

const lockName = (event: Pick<VerifiedEvent, 'provider' | 'eventId'>) => `atelier:webhook:${event.provider}:${event.eventId}`;

async function findRow(req: PayloadRequest, event: Pick<VerifiedEvent, 'provider' | 'eventId'>) {
  const found = await req.payload.find({
    collection: 'webhook-events',
    where: { and: [{ provider: { equals: event.provider } }, { eventId: { equals: event.eventId } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  });
  return found.docs[0];
}

/**
 * Processes one verified event exactly once per (provider, event id).
 * Safe to call again for the same event: a processed or skipped row answers
 * `duplicate`, a failed one is retried.
 */
export async function processWebhookEvent(payload: Payload, event: VerifiedEvent, handler: EventHandler, hooks: ProcessorHooks = {}): Promise<ProcessOutcome> {
  assertEvent(event);
  const req = await createPayloadRequest({ payload });
  const owns = await initTransaction(req);
  try {
    await lockKey(req, lockName(event));
    const existing = await findRow(req, event);
    if (existing !== undefined && (existing.status === 'processed' || existing.status === 'skipped')) {
      if (owns) await commitTransaction(req);
      return { outcome: 'duplicate', rowId: existing.id };
    }
    const now = new Date().toISOString();
    const base = {
      provider: event.provider,
      eventId: event.eventId,
      type: scrubText(event.type),
      environment: event.environment,
      payloadHash: event.payloadHash,
      ...(event.occurredAt === undefined ? {} : { occurredAt: event.occurredAt.toISOString() }),
      ...(event.subject === undefined ? {} : { subject: event.subject }),
      ...(event.serverEvent == null ? {} : { serverEvent: event.serverEvent }),
    };
    const row =
      existing === undefined
        ? await req.payload.create({ collection: 'webhook-events', data: { ...base, status: 'received', receivedAt: now, attempts: 1 }, depth: 0, overrideAccess: true, req })
        : await req.payload.update({
            collection: 'webhook-events',
            id: existing.id,
            data: { status: 'received', attempts: (existing.attempts ?? 0) + 1 },
            depth: 0,
            overrideAccess: true,
            req,
          });
    const result = await handler(req);
    await req.payload.update({
      collection: 'webhook-events',
      id: row.id,
      data: { status: result, processedAt: new Date().toISOString(), lastError: null },
      depth: 0,
      overrideAccess: true,
      req,
    });
    if (owns) await commitTransaction(req);
    return { outcome: result, rowId: row.id };
  } catch (error) {
    if (owns) {
      try {
        await killTransaction(req);
      } catch (rollbackError) {
        payload.logger.error({ err: rollbackError }, 'webhook rollback failed');
      }
    }
    const message = scrubError(error);
    try {
      hooks.onError?.('webhooks', error, { provider: event.provider, type: event.type, eventId: event.eventId });
    } catch {
      // A failing reporter must not hide the failure record below.
    }
    await recordFailure(payload, event, message);
    return { outcome: 'failed', error: message };
  }
}

/** Records a failed attempt in its own transaction, after the handler's rolled back. */
async function recordFailure(payload: Payload, event: VerifiedEvent, message: string): Promise<void> {
  const req = await createPayloadRequest({ payload });
  const owns = await initTransaction(req);
  try {
    await lockKey(req, lockName(event));
    const existing = await findRow(req, event);
    if (existing === undefined) {
      await req.payload.create({
        collection: 'webhook-events',
        data: {
          provider: event.provider,
          eventId: event.eventId,
          type: scrubText(event.type),
          environment: event.environment,
          payloadHash: event.payloadHash,
          ...(event.occurredAt === undefined ? {} : { occurredAt: event.occurredAt.toISOString() }),
          ...(event.subject === undefined ? {} : { subject: event.subject }),
          ...(event.serverEvent == null ? {} : { serverEvent: event.serverEvent }),
          status: 'failed',
          receivedAt: new Date().toISOString(),
          attempts: 1,
          lastError: message,
        },
        depth: 0,
        overrideAccess: true,
        req,
      });
    } else if (existing.status !== 'processed' && existing.status !== 'skipped') {
      await req.payload.update({
        collection: 'webhook-events',
        id: existing.id,
        data: { status: 'failed', attempts: (existing.attempts ?? 0) + 1, lastError: message },
        depth: 0,
        overrideAccess: true,
        req,
      });
    }
    if (owns) await commitTransaction(req);
  } catch (error) {
    if (owns) await killTransaction(req).catch(() => undefined);
    // The provider still gets a 5xx and retries; the failure is logged.
    payload.logger.error({ err: new Error(scrubError(error)) }, 'could not record a failed webhook event');
  }
}

/** The stored row reconcile hands a refetcher. */
export interface StoredEvent {
  readonly eventId: string;
  readonly type: string;
  readonly environment: string;
  readonly subject?: string | null;
  readonly occurredAt?: string | null;
  readonly payloadHash: string;
  readonly serverEvent?: unknown;
}

/** Fetches a provider's event (or its subject's state) again, verified by the provider's API. `null` when the provider no longer has it. */
export type EventRefetcher = (
  eventId: string,
  row: StoredEvent,
) => Promise<{
  event: VerifiedEvent;
  handler: EventHandler;
  /** Runs after the commit, only when this run processed the event (never on a duplicate). */
  onProcessed?: () => void;
} | null>;

export interface ReconcileOptions {
  readonly provider: WebhookProvider;
  /** Retry rows whose last attempt is at least this old. Default 5 minutes. */
  readonly olderThanMinutes?: number;
  /** Most rows per run. Default 50. */
  readonly limit?: number;
  /** Give up on a row after this many attempts. Default 10. */
  readonly maxAttempts?: number;
  readonly refetch: EventRefetcher;
  readonly hooks?: ProcessorHooks;
}

export interface ReconcileReport {
  readonly examined: number;
  readonly processed: number;
  readonly failed: number;
  /** The provider no longer has the event (Stripe keeps events for 30 days). */
  readonly gone: number;
}

/**
 * The reconcile entry point: retries failed rows (and rows stuck in
 * `received`, from a crash mid-transaction) by fetching each event from the
 * provider again. No body was stored, so the provider's copy is the only
 * source. Scheduled by the developer (docs/billing/webhooks.md); nothing in
 * this repo schedules it.
 */
export async function reconcileWebhookEvents(payload: Payload, options: ReconcileOptions): Promise<ReconcileReport> {
  const cutoff = new Date(Date.now() - (options.olderThanMinutes ?? 5) * 60_000).toISOString();
  const rows = await payload.find({
    collection: 'webhook-events',
    where: {
      and: [
        { provider: { equals: options.provider } },
        { status: { in: ['failed', 'received'] } },
        { updatedAt: { less_than: cutoff } },
        { attempts: { less_than: options.maxAttempts ?? 10 } },
      ],
    },
    sort: 'updatedAt',
    limit: options.limit ?? 50,
    depth: 0,
    overrideAccess: true,
  });
  let processed = 0;
  let failed = 0;
  let gone = 0;
  for (const row of rows.docs) {
    const fetched = await options.refetch(String(row.eventId), row as unknown as StoredEvent).catch(() => undefined);
    if (fetched === null) {
      gone += 1;
      continue;
    }
    if (fetched === undefined) {
      failed += 1;
      continue;
    }
    const result = await processWebhookEvent(payload, fetched.event, fetched.handler, options.hooks);
    if (result.outcome === 'failed') failed += 1;
    else processed += 1;
    if (result.outcome === 'processed') fetched.onProcessed?.();
  }
  return { examined: rows.docs.length, processed, failed, gone };
}
