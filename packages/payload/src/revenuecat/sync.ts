// Writes what RevenueCat says about a user: one projection per entitlement
// per environment, the effective `entitlements` row, and an audit row for
// every change, all on the caller's `req` (the webhook event's transaction),
// so they commit or roll back together.
//
// Out-of-order safety: the subscriber is read back from RevenueCat only after
// this user's lock is taken, so reads and writes for one user happen in the
// same order. Whichever event or reconcile run writes last also read last,
// and the state written is RevenueCat's latest answer whatever order events
// come in. (Reading before the lock let a slow read that started first land
// after a newer one and put back the older state.) The `lastRcEvent*` markers
// only move forward: an older event arriving late never replaces a newer
// one's id and time.
import type { PayloadRequest } from 'payload';
import { writeAuditLog, type Summary } from '../audit/log.ts';
import { ENTITLEMENT_IDS } from '../entitlements/plans.ts';
import { fromDoc } from '../entitlements/read.ts';
import { ACTIVE_STATES, deriveProjection, effective, type Projection, type RcEnvironment, type RcSubscriber } from '../entitlements/state.ts';
import { lockKey } from '../webhooks/lock.ts';

export interface SyncInput {
  readonly userId: number;
  /**
   * Reads the user's subscriber from RevenueCat. Called once, while the
   * user's lock is held; a throw rolls the caller's transaction back.
   */
  readonly load: () => Promise<RcSubscriber>;
  /** The event that triggered the sync, or `null` for a reconcile run. */
  readonly event: { readonly id: string; readonly occurredAt: Date } | null;
  readonly allowSandbox: boolean;
  /** The clock, read after the load. Default `Date.now`. */
  readonly now?: () => number;
}

export interface SyncResult {
  readonly userId: number;
  readonly changed: boolean;
  readonly active: boolean;
}

function summary(p: Projection | undefined): Summary | null {
  if (p === undefined) return null;
  return { state: p.state, store: p.store, productId: p.productId, periodEndsAt: p.periodEndsAt, willRenew: p.willRenew, billingIssueDetectedAt: p.billingIssueDetectedAt };
}

function same(a: Projection | undefined, b: Projection): boolean {
  if (a === undefined) return false;
  const dates = (x: string | null) => (x === null ? null : Date.parse(x));
  return (
    a.state === b.state &&
    a.store === b.store &&
    a.productId === b.productId &&
    dates(a.periodEndsAt) === dates(b.periodEndsAt) &&
    dates(a.gracePeriodEndsAt) === dates(b.gracePeriodEndsAt) &&
    a.willRenew === b.willRenew &&
    dates(a.billingIssueDetectedAt) === dates(b.billingIssueDetectedAt)
  );
}

/** Latest of period end and grace end; `null` for a lifetime grant. */
function expiresAtOf(p: Projection): string | null {
  if (p.periodEndsAt === null) return null;
  const end = Date.parse(p.periodEndsAt);
  const grace = p.gracePeriodEndsAt === null ? end : Date.parse(p.gracePeriodEndsAt);
  return new Date(Math.max(end, grace)).toISOString();
}

/** The environments a sync writes: production, and sandbox only where it is allowed. */
export function syncedEnvironments(allowSandbox: boolean): RcEnvironment[] {
  return allowSandbox ? ['production', 'sandbox'] : ['production'];
}

/** Syncs one user. Returns `undefined` when the user does not exist here. */
export async function syncUser(req: PayloadRequest, input: SyncInput): Promise<SyncResult | undefined> {
  const { userId, event, allowSandbox } = input;
  // Serialises every read and write of this user's billing state: two events
  // for the same user (or an event and a reconcile run) never interleave.
  await lockKey(req, `atelier:entitlements:${userId}`);
  const user = await req.payload.findByID({ collection: 'users', id: userId, depth: 0, overrideAccess: true, disableErrors: true, req });
  if (user === null || user === undefined) return undefined;
  const subscriber = await input.load();
  const now = (input.now ?? Date.now)();

  const environments = syncedEnvironments(allowSandbox);
  const existing = await req.payload.find({
    collection: 'subscription-projections',
    where: { user: { equals: userId } },
    limit: 100,
    pagination: false,
    depth: 0,
    overrideAccess: true,
    req,
  });
  const syncedAt = new Date(now).toISOString();
  const current: Projection[] = [];
  let changed = false;

  for (const entitlementId of ENTITLEMENT_IDS) {
    for (const environment of environments) {
      const next = deriveProjection(subscriber, entitlementId, environment, now);
      const doc = existing.docs.find((d) => d.entitlementId === entitlementId && d.environment === environment);
      const before = doc === undefined ? undefined : fromDoc(doc as never);
      current.push(next);
      // Nothing to record for an entitlement the user never had.
      if (doc === undefined && next.state === 'none') continue;
      const lastAt = doc?.lastRcEventAt ? Date.parse(doc.lastRcEventAt) : undefined;
      const newer = event !== null && (lastAt === undefined || event.occurredAt.getTime() >= lastAt);
      const data = {
        user: userId,
        entitlementId,
        environment,
        state: next.state,
        store: next.store,
        productId: next.productId,
        periodEndsAt: next.periodEndsAt,
        gracePeriodEndsAt: next.gracePeriodEndsAt,
        willRenew: next.willRenew,
        billingIssueDetectedAt: next.billingIssueDetectedAt,
        syncedAt,
        ...(newer ? { lastRcEventId: event.id, lastRcEventAt: event.occurredAt.toISOString() } : {}),
      };
      const written =
        doc === undefined
          ? await req.payload.create({ collection: 'subscription-projections', data, depth: 0, overrideAccess: true, req })
          : await req.payload.update({ collection: 'subscription-projections', id: doc.id, data, depth: 0, overrideAccess: true, req });
      if (!same(before, next)) {
        changed = true;
        await writeAuditLog(req, {
          action: 'entitlements.projection.changed',
          actorType: event === null ? 'system' : 'webhook',
          subjectType: 'subscription-projections',
          subjectId: written.id,
          before: summary(before),
          after: { ...summary(next), environment, ...(event === null ? {} : { rcEventId: event.id }) },
        });
      }
    }
  }

  // Rows for environments this server no longer reads stay, but do not count.
  const others = existing.docs.filter((d) => !environments.includes(d.environment as RcEnvironment)).map((d) => fromDoc(d as never));
  let anyActive = false;
  for (const entitlementId of ENTITLEMENT_IDS) {
    const best = effective([...current, ...others], entitlementId, allowSandbox, now);
    const active = ACTIVE_STATES.has(best.state);
    anyActive ||= active;
    const expiresAt = active ? expiresAtOf(best) : best.periodEndsAt;
    const found = await req.payload.find({
      collection: 'entitlements',
      where: { and: [{ user: { equals: userId } }, { entitlementId: { equals: entitlementId } }] },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      req,
    });
    const row = found.docs[0];
    // An admin grant is the admin's to change; the sync leaves it as it is.
    if (row?.source === 'admin') continue;
    if (row === undefined && !active && best.state === 'none') continue;
    const sameRow =
      row !== undefined &&
      row.active === active &&
      row.source === 'revenuecat' &&
      (row.expiresAt ? Date.parse(row.expiresAt) : null) === (expiresAt === null ? null : Date.parse(expiresAt));
    if (sameRow) continue;
    const data = { user: userId, entitlementId, active, expiresAt, source: 'revenuecat' as const };
    const written =
      row === undefined
        ? await req.payload.create({ collection: 'entitlements', data, depth: 0, overrideAccess: true, req })
        : await req.payload.update({ collection: 'entitlements', id: row.id, data, depth: 0, overrideAccess: true, req });
    changed = true;
    await writeAuditLog(req, {
      action: active ? 'entitlements.granted' : row?.active === true ? 'entitlements.revoked' : 'entitlements.changed',
      actorType: event === null ? 'system' : 'webhook',
      subjectType: 'entitlements',
      subjectId: written.id,
      before: row === undefined ? null : { active: row.active === true, expiresAt: row.expiresAt ?? null, source: row.source ?? null },
      after: { active, expiresAt, source: 'revenuecat', ...(event === null ? {} : { rcEventId: event.id }) },
    });
  }
  return { userId, changed, active: anyActive };
}
