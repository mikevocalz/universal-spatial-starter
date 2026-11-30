// The RevenueCat reconcile run (docs/billing/webhooks.md, "Reconcile").
// Nothing in this repo schedules it; the developer runs
// `pnpm --filter @acme/payload reconcile:entitlements` from a cron job.
//
//   1. retries RevenueCat webhook rows that failed or stuck in `received`,
//      by reading their users' subscribers again (RevenueCat has no event
//      lookup, so the row's `subject` names the users). A row it processes
//      sends the server event kept on it, after the commit, like the webhook
//   2. re-syncs users whose projection says active but whose period has
//      passed (a late or lost EXPIRATION), and users not synced for
//      `staleAfterHours`, looking only at the environments it updates
//      (production, and sandbox only where sandbox is allowed)
import { commitTransaction, createPayloadRequest, initTransaction, killTransaction, type Payload } from 'payload';
import { ACTIVE_STATES, type EntitlementState } from '../entitlements/state.ts';
import { reconcileWebhookEvents, type ReconcileReport, type ProcessorHooks } from '../webhooks/processor.ts';
import type { FetchLike } from './rest.ts';
import { parsePendingServerEvent } from './events.ts';
import { emitAfterCommit, restReader, syncHandler } from './webhook.ts';
import { syncedEnvironments, syncUser, type SyncResult } from './sync.ts';
import type { WebhookEnvironment } from '../webhooks/types.ts';

export interface RevenueCatReconcileOptions {
  readonly secretApiKey: string;
  readonly allowSandbox: boolean;
  readonly fetch?: FetchLike;
  /** Most users re-synced in step 2. Default 200. */
  readonly limit?: number;
  /** Re-sync users not synced for this long. Default 24 hours. */
  readonly staleAfterHours?: number;
  readonly hooks?: ProcessorHooks;
  readonly now?: () => number;
}

export interface RevenueCatReconcileReport {
  readonly events: ReconcileReport;
  readonly usersSynced: number;
  readonly usersFailed: number;
}

function usersOf(subject: string | null | undefined): number[] {
  if (typeof subject !== 'string') return [];
  return subject
    .split(',')
    .filter((s) => /^[1-9][0-9]{0,14}$/.test(s))
    .map(Number);
}

export async function reconcileRevenueCat(payload: Payload, options: RevenueCatReconcileOptions): Promise<RevenueCatReconcileReport> {
  const now = options.now ?? Date.now;
  const read = restReader(options.secretApiKey, options.fetch);
  const events = await reconcileWebhookEvents(payload, {
    provider: 'revenuecat',
    ...(options.hooks === undefined ? {} : { hooks: options.hooks }),
    refetch: async (eventId, row) => {
      const environment = row.environment as WebhookEnvironment;
      const event = {
        provider: 'revenuecat' as const,
        eventId,
        type: row.type,
        environment,
        payloadHash: row.payloadHash,
        ...(row.occurredAt ? { occurredAt: new Date(row.occurredAt) } : {}),
        ...(row.subject ? { subject: row.subject } : {}),
      };
      // Only a row that says sandbox is skipped; `unknown` (a TRANSFER that
      // did not say) syncs, and the sync reads each environment itself.
      if (environment === 'sandbox' && !options.allowSandbox) return { event, handler: async () => 'skipped' };
      const users = usersOf(row.subject).sort((a, b) => a - b);
      const occurredAt = row.occurredAt ? new Date(row.occurredAt) : new Date(now());
      const results: SyncResult[] = [];
      const pending = parsePendingServerEvent(row.serverEvent);
      return {
        event,
        handler: syncHandler(users, read, { id: eventId, occurredAt }, options.allowSandbox, results),
        onProcessed: () => emitAfterCommit(pending, results, eventId, occurredAt),
      };
    },
  });

  const at = now();
  const activeStates = [...ACTIVE_STATES] as EntitlementState[];
  // Only rows this run updates: syncUser leaves sandbox rows alone where
  // sandbox is not allowed, so their syncedAt never moves, and oldest-first
  // they would fill every batch ahead of production users.
  const environments = syncedEnvironments(options.allowSandbox);
  const due = await payload.find({
    collection: 'subscription-projections',
    where: {
      and: [
        { environment: { in: environments } },
        {
          or: [
            { and: [{ state: { in: activeStates } }, { periodEndsAt: { less_than: new Date(at).toISOString() } }] },
            { syncedAt: { less_than: new Date(at - (options.staleAfterHours ?? 24) * 3_600_000).toISOString() } },
          ],
        },
      ],
    },
    sort: 'syncedAt',
    limit: options.limit ?? 200,
    depth: 0,
    overrideAccess: true,
  });
  const userIds = [...new Set(due.docs.map((d) => Number(typeof d.user === 'object' && d.user !== null ? d.user.id : d.user)))];
  let usersSynced = 0;
  let usersFailed = 0;
  for (const userId of userIds) {
    const req = await createPayloadRequest({ payload });
    const owns = await initTransaction(req);
    try {
      await syncUser(req, { userId, load: () => read(userId), event: null, allowSandbox: options.allowSandbox, now });
      if (owns) await commitTransaction(req);
      usersSynced += 1;
    } catch (error) {
      if (owns) await killTransaction(req).catch(() => undefined);
      options.hooks?.onError?.('webhooks', error, { provider: 'revenuecat', type: 'reconcile', eventId: `user:${userId}` });
      usersFailed += 1;
    }
  }
  return { events, usersSynced, usersFailed };
}
