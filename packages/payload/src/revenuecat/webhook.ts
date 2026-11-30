// `POST /payload-api/webhooks/revenuecat` (docs/billing/webhooks.md).
//
//   1. 503 when RevenueCat is not configured; 401 when the Authorization
//      header does not match REVENUECAT_WEBHOOK_AUTH_HEADER (nothing stored)
//   2. 400 for a body that is not a RevenueCat event; 413 over 256 KB
//   3. a sandbox event on a server that does not allow sandbox is recorded as
//      `skipped` and answered 200, so RevenueCat stops retrying it
//   4. an event already processed answers 200 at once, without a refetch
//   5. one transaction writes the webhook row, projections, entitlements and
//      audit rows (src/webhooks/processor.ts, src/revenuecat/sync.ts)
//   6. inside it, each user the event names is locked and only then read back
//      from RevenueCat's REST API (a 5 s limit per read), so a slow read can
//      never land after a newer one for the same user
//   7. server events are emitted only after that commit, with the RevenueCat
//      event id as eventId, by the run that processed the event (this
//      handler, or reconcile for a failed row), so a retry never double-counts
//   8. any failure answers 503 and RevenueCat retries; reconcile also retries
import type { Endpoint, PayloadRequest } from 'payload';
import { emitServerEvent, reportError } from '../hooks.ts';
import { payloadHash } from '../webhooks/hash.ts';
import { readJsonBody } from '../webhooks/body.ts';
import { processWebhookEvent, type EventHandler, type VerifiedEvent } from '../webhooks/processor.ts';
import { authHeaderMatches } from './auth.ts';
import { readRevenueCatEnv } from './env.ts';
import { parseRcWebhook, pendingServerEvent, userIdsOf, type PendingServerEvent, type RcEvent } from './events.ts';
import { fetchSubscriber, type FetchLike } from './rest.ts';
import { syncUser, type SyncResult } from './sync.ts';
import type { RcSubscriber } from '../entitlements/state.ts';

export const MAX_RC_BODY_BYTES = 256 * 1024;

const PRIVATE = { 'Cache-Control': 'private, no-store' } as const;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: PRIVATE });

/** The users an event names, as the row's `subject` ("12,40"), so reconcile can sync them again. */
export function subjectOf(event: RcEvent): string | undefined {
  const ids = userIdsOf(event).sort((a, b) => a - b);
  const joined = ids.join(',');
  return joined === '' ? undefined : joined.slice(0, 255);
}

export function toVerified(event: RcEvent, bodyText: string): VerifiedEvent {
  const subject = subjectOf(event);
  return {
    provider: 'revenuecat',
    eventId: event.id,
    type: event.type,
    environment: event.environment ?? 'unknown',
    occurredAt: event.occurredAt,
    payloadHash: payloadHash(bodyText),
    ...(subject === undefined ? {} : { subject }),
    serverEvent: pendingServerEvent(event),
  };
}

/**
 * Sends an event's server event after its commit, when the primary user's
 * sync produced a result. Only the run that processed the event calls this
 * (the webhook, or reconcile for a row that failed), so it is sent once.
 */
export function emitAfterCommit(pending: PendingServerEvent | null, results: readonly SyncResult[], eventId: string, occurredAt: Date): void {
  if (pending === null || !results.some((r) => String(r.userId) === pending.distinctId)) return;
  emitServerEvent({ ...pending, eventId, timestamp: occurredAt });
}

/** Users the event names that exist here, in ascending id order (the lock order). */
async function existingUsers(req: PayloadRequest, ids: readonly number[]): Promise<number[]> {
  if (ids.length === 0) return [];
  const found = await req.payload.find({ collection: 'users', where: { id: { in: [...ids] } }, limit: ids.length, depth: 0, overrideAccess: true, req });
  return found.docs.map((d) => Number(d.id)).sort((a, b) => a - b);
}

/** Reads one user's subscriber from RevenueCat. */
export type SubscriberReader = (userId: number) => Promise<RcSubscriber>;

/** The reader the webhook and reconcile use: RevenueCat's REST API with the secret key. */
export function restReader(secretApiKey: string, fetchImpl?: FetchLike): SubscriberReader {
  return (userId) => fetchSubscriber(String(userId), secretApiKey, fetchImpl);
}

/**
 * The handler that syncs `users` (ascending, the lock order) inside the
 * event's transaction. Each user's subscriber is read after that user's lock
 * is taken; a failed read throws, the transaction rolls back and the event is
 * recorded as failed.
 */
export function syncHandler(users: readonly number[], read: SubscriberReader, event: { id: string; occurredAt: Date } | null, allowSandbox: boolean, results: SyncResult[]): EventHandler {
  return async (req) => {
    if (users.length === 0) return 'skipped';
    for (const userId of users) {
      const result = await syncUser(req, { userId, load: () => read(userId), event, allowSandbox });
      if (result !== undefined) results.push(result);
    }
    return results.length === 0 ? 'skipped' : 'processed';
  };
}

export const revenueCatWebhookEndpoint: Endpoint = {
  path: '/webhooks/revenuecat',
  method: 'post',
  handler: async (req) => {
    const env = readRevenueCatEnv(process.env);
    if (env.status !== 'configured') return json({ error: 'not_configured' }, 503);
    if (!authHeaderMatches(req.headers.get('authorization'), env.authHeader)) return json({ error: 'unauthorized' }, 401);

    const body = await readJsonBody(req, MAX_RC_BODY_BYTES);
    if (body.kind === 'too-large') return json({ error: 'too_large' }, 413);
    if (body.kind === 'not-json') return json({ error: 'invalid_body' }, 400);
    const parsed = parseRcWebhook(body.value);
    if (!parsed.ok) return json({ error: 'invalid_event' }, 400);
    const event = parsed.event;
    const verified = toVerified(event, body.text);
    const hooks = { onError: (domain: 'webhooks', error: unknown, context: { provider: string; type: string; eventId: string }) => reportError(domain, error, context) };

    if (event.environment === 'sandbox' && !env.allowSandbox) {
      const outcome = await processWebhookEvent(req.payload, verified, async () => 'skipped', hooks);
      return outcome.outcome === 'failed' ? json({ error: 'retry' }, 503) : json({ status: 'skipped', reason: 'sandbox_not_allowed' });
    }

    // A delivery RevenueCat repeats after a lost 200: answer without a refetch.
    const seen = await req.payload.find({
      collection: 'webhook-events',
      where: { and: [{ provider: { equals: 'revenuecat' } }, { eventId: { equals: event.id } }, { status: { in: ['processed', 'skipped'] } }] },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });
    if (seen.docs.length > 0) return json({ status: 'duplicate' });

    const users = event.type === 'TEST' ? [] : await existingUsers(req, userIdsOf(event));
    const results: SyncResult[] = [];
    const handler = syncHandler(users, restReader(env.secretApiKey), { id: event.id, occurredAt: event.occurredAt }, env.allowSandbox, results);
    const outcome = await processWebhookEvent(req.payload, verified, handler, hooks);
    if (outcome.outcome === 'failed') return json({ error: 'retry' }, 503);
    if (outcome.outcome === 'processed') emitAfterCommit(pendingServerEvent(event), results, event.id, event.occurredAt);
    return json({ status: outcome.outcome });
  },
};
