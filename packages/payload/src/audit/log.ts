// One way to write an audit row. Runs on the caller's `req`, so the row
// commits or rolls back with the change it describes.
import { randomUUID } from 'node:crypto';
import type { PayloadRequest } from 'payload';
import { readUserId } from '../access/roles.ts';
import { scrubText } from '../webhooks/scrub.ts';

export const AUDIT_ACTOR_TYPES = ['user', 'system', 'webhook'] as const;
export type AuditActorType = (typeof AUDIT_ACTOR_TYPES)[number];

/** A value an audit summary may hold. Objects and arrays are not kept: summaries stay flat. */
export type SummaryValue = string | number | boolean | null;
export type Summary = Readonly<Record<string, SummaryValue>>;

export interface AuditEntry {
  /** What happened, as `<area>.<verb>`, e.g. `stripe.customer.linked`. */
  readonly action: string;
  readonly actorType: AuditActorType;
  /** The collection or provider object the action touched, e.g. `users`. */
  readonly subjectType: string;
  readonly subjectId: string | number;
  readonly before?: Summary | null;
  readonly after?: Summary | null;
}

const MAX_SUMMARY_KEYS = 20;

/** Scrubs and bounds a summary: at most 20 keys, strings scrubbed and cut. */
export function cleanSummary(summary: Summary | null | undefined): Summary | null {
  if (summary === null || summary === undefined) return null;
  const out: Record<string, SummaryValue> = {};
  for (const [key, value] of Object.entries(summary).slice(0, MAX_SUMMARY_KEYS)) {
    out[key.slice(0, 64)] = typeof value === 'string' ? scrubText(value) : typeof value === 'number' && !Number.isFinite(value) ? null : value;
  }
  return out;
}

/** The request id from the platform's header, or a new one. */
export function requestIdOf(req: Pick<PayloadRequest, 'headers'> | undefined): string {
  const header = req?.headers?.get?.('x-request-id') ?? req?.headers?.get?.('x-vercel-id');
  return header !== null && header !== undefined && /^[A-Za-z0-9:._-]{1,128}$/.test(header) ? header : randomUUID();
}

export async function writeAuditLog(req: PayloadRequest, entry: AuditEntry): Promise<void> {
  const actor = entry.actorType === 'user' ? readUserId(req.user) : undefined;
  await req.payload.create({
    collection: 'audit-logs',
    data: {
      action: entry.action,
      actorType: entry.actorType,
      ...(actor === undefined ? {} : { actor }),
      subjectType: entry.subjectType,
      subjectId: String(entry.subjectId),
      before: cleanSummary(entry.before),
      after: cleanSummary(entry.after),
      requestId: requestIdOf(req),
    },
    depth: 0,
    overrideAccess: true,
    req,
  });
}
