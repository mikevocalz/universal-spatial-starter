// The Overview and Health views' data: counts and rows from webhook-events
// and audit-logs, read with the viewer's own access, so a staff role that
// may not read the logs sees "not permitted" and no numbers.
import type { PayloadRequest } from 'payload';
import { MEDUSA_OWNED_PREFIXES } from '../stripe/events.ts';
import { WEBHOOK_PROVIDERS, WEBHOOK_STATUSES, type WebhookProvider, type WebhookStatus } from '../webhooks/types.ts';

export interface FailedEventRow {
  readonly id: string | number;
  readonly provider: string;
  readonly type: string;
  readonly attempts: number;
  readonly lastError: string | null;
  readonly receivedAt: string;
}

export interface AuditRow {
  readonly id: string | number;
  readonly action: string;
  readonly actorType: string;
  readonly subject: string;
  readonly createdAt: string;
}

export type Overview =
  | { readonly permitted: false }
  | {
      readonly permitted: true;
      readonly counts: Readonly<Record<WebhookProvider, Readonly<Record<WebhookStatus, number>>>>;
      readonly lastReceived: Readonly<Record<WebhookProvider, string | null>>;
      /** Stripe events of Medusa's types that reached this repo's endpoint: a subscription mistake. */
      readonly misroutedStripeEvents: number;
      readonly failed: readonly FailedEventRow[];
      readonly audit: readonly AuditRow[];
    };

export async function loadOverview(req: PayloadRequest, { rows = 20 } = {}): Promise<Overview> {
  const { payload } = req;
  const asViewer = { overrideAccess: false, user: req.user, req } as const;
  try {
    const counts = {} as Record<WebhookProvider, Record<WebhookStatus, number>>;
    const lastReceived = {} as Record<WebhookProvider, string | null>;
    for (const provider of WEBHOOK_PROVIDERS) {
      counts[provider] = {} as Record<WebhookStatus, number>;
      for (const status of WEBHOOK_STATUSES) {
        const { totalDocs } = await payload.count({ collection: 'webhook-events', where: { and: [{ provider: { equals: provider } }, { status: { equals: status } }] }, ...asViewer });
        counts[provider][status] = totalDocs;
      }
      const latest = await payload.find({ collection: 'webhook-events', where: { provider: { equals: provider } }, sort: '-receivedAt', limit: 1, depth: 0, ...asViewer });
      lastReceived[provider] = latest.docs[0]?.receivedAt ?? null;
    }
    const misrouted = await payload.count({
      collection: 'webhook-events',
      where: { and: [{ provider: { equals: 'stripe' } }, { or: MEDUSA_OWNED_PREFIXES.map((prefix) => ({ type: { like: prefix } })) }] },
      ...asViewer,
    });
    const failed = await payload.find({ collection: 'webhook-events', where: { status: { equals: 'failed' } }, sort: '-updatedAt', limit: rows, depth: 0, ...asViewer });
    const audit = await payload.find({ collection: 'audit-logs', sort: '-createdAt', limit: rows, depth: 0, ...asViewer });
    return {
      permitted: true,
      counts,
      lastReceived,
      misroutedStripeEvents: misrouted.totalDocs,
      failed: failed.docs.map((doc) => ({
        id: doc.id,
        provider: doc.provider,
        type: doc.type,
        attempts: doc.attempts ?? 0,
        lastError: doc.lastError ?? null,
        receivedAt: doc.receivedAt,
      })),
      audit: audit.docs.map((doc) => ({ id: doc.id, action: doc.action, actorType: doc.actorType, subject: `${doc.subjectType} ${doc.subjectId}`, createdAt: doc.createdAt })),
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'Forbidden') return { permitted: false };
    throw error;
  }
}
