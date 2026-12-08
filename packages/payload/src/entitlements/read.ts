// Reads a user's entitlements: the effective projection per entitlement, and
// the yes-or-no that premium APIs check. Every read takes the caller's `req`,
// so a check inside a write sees that write's transaction.
import { demoDb } from '../demo/db.ts';
import type { PayloadRequest } from 'payload';
import { readRevenueCatEnv, allowSandboxFrom } from '../revenuecat/env.ts';
import { ENTITLEMENT_IDS, type EntitlementId } from './plans.ts';
import { ACTIVE_STATES, effective, type EntitlementState, type Projection, type RcEnvironment, type Store } from './state.ts';

/** Whether sandbox projections count here (REVENUECAT_ALLOW_SANDBOX, else NODE_ENV). */
export function sandboxAllowed(): boolean {
  const env = readRevenueCatEnv(process.env);
  return env.status === 'configured' ? env.allowSandbox : allowSandboxFrom(process.env);
}

interface ProjectionDoc {
  entitlementId: string;
  environment: string;
  state: string;
  store?: string | null;
  productId?: string | null;
  periodEndsAt?: string | null;
  gracePeriodEndsAt?: string | null;
  willRenew?: boolean | null;
  billingIssueDetectedAt?: string | null;
}

export function fromDoc(doc: ProjectionDoc): Projection {
  return {
    entitlementId: doc.entitlementId as EntitlementId,
    environment: doc.environment as RcEnvironment,
    state: doc.state as EntitlementState,
    store: (doc.store ?? null) as Store | null,
    productId: doc.productId ?? null,
    periodEndsAt: doc.periodEndsAt ?? null,
    gracePeriodEndsAt: doc.gracePeriodEndsAt ?? null,
    willRenew: doc.willRenew === true,
    billingIssueDetectedAt: doc.billingIssueDetectedAt ?? null,
  };
}

export async function projectionsOf(req: PayloadRequest, userId: number | string): Promise<Projection[]> {
  const found = await req.payload.find({
    collection: 'subscription-projections',
    where: { user: { equals: userId } },
    limit: 100,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  });
  return found.docs.map((doc) => fromDoc(doc as unknown as ProjectionDoc));
}

/** The body of `GET /payload-api/entitlements/me` for one entitlement (packages/entitlements/src/contract.ts). */
export interface EntitlementView {
  readonly active: boolean;
  readonly state: EntitlementState;
  readonly expiresAt: string | null;
  readonly store: Store | null;
  /** For state `none`, the environment this server reads (production unless sandbox is allowed). */
  readonly environment: RcEnvironment;
  readonly willRenew: boolean;
  readonly billingIssueDetectedAt: string | null;
}

export function viewOf(p: Projection): EntitlementView {
  return {
    active: ACTIVE_STATES.has(p.state),
    state: p.state,
    expiresAt: p.periodEndsAt,
    store: p.store,
    environment: p.environment,
    willRenew: p.willRenew,
    billingIssueDetectedAt: p.billingIssueDetectedAt,
  };
}

/** An admin grant (`entitlements.source = 'admin'`) that is active and unexpired at `now`, if any. */
async function adminGrants(req: PayloadRequest, userId: number | string, now: number): Promise<Map<EntitlementId, string | null>> {
  const found = await req.payload.find({
    collection: 'entitlements',
    where: { and: [{ user: { equals: userId } }, { source: { equals: 'admin' } }, { active: { equals: true } }] },
    limit: 100,
    depth: 0,
    overrideAccess: true,
    req,
  });
  const out = new Map<EntitlementId, string | null>();
  for (const row of found.docs) {
    const expiresAt = (row.expiresAt as string | null | undefined) ?? null;
    if (expiresAt === null || Date.parse(expiresAt) > now) out.set(row.entitlementId as EntitlementId, expiresAt);
  }
  return out;
}

/**
 * Every entitlement id this server knows, with its effective projection.
 * RevenueCat projections decide; an active admin grant counts when RevenueCat
 * says the user holds nothing. `/entitlements/me` and `requireEntitlement`
 * both read this, so they never disagree.
 */
export async function effectiveOf(req: PayloadRequest, userId: number | string, now = Date.now()): Promise<Record<EntitlementId, Projection>> {
  const projections = await projectionsOf(req, userId);
  const grants = await adminGrants(req, userId, now);
  const allowSandbox = sandboxAllowed();
  const out = {} as Record<EntitlementId, Projection>;
  const demoHost = process.env.ATELIER_DEMO_STORE === 'true';
  const eligible = projections.filter((row) =>
    row.productId === 'atelier_demo_year' ? demoHost : row.environment !== 'sandbox' || allowSandbox,
  );
  for (const id of ENTITLEMENT_IDS) {
    // A legacy Atelier test-card projection retains its original expiry on a demo host.
    const best = effective(eligible, id, allowSandbox || (demoHost && eligible.some((row) => row.entitlementId === id && row.productId === 'atelier_demo_year')), now);
    const grant = grants.get(id);
    out[id] =
      !ACTIVE_STATES.has(best.state) && grant !== undefined
        ? { ...best, state: 'active', store: 'promotional', productId: null, periodEndsAt: grant, gracePeriodEndsAt: null, willRenew: false, billingIssueDetectedAt: null }
        : best;
  }
  if (demoHost && !ACTIVE_STATES.has(out.studio_plus.state)) {
    const demo = await demoDb().query('SELECT ends_at FROM payload.demo_memberships WHERE user_id=$1', [userId]);
    const end = demo.rows[0]?.ends_at;
    if (end) out.studio_plus = {
      entitlementId: 'studio_plus', environment: 'sandbox', state: new Date(end).getTime() > now ? 'active' : 'expired',
      store: null, productId: 'atelier_demo_year', periodEndsAt: new Date(end).toISOString(), willRenew: false,
      gracePeriodEndsAt: null, billingIssueDetectedAt: null,
    };
  }
  return out;
}

/** The contract's `entitlements` object: every known id, absent ones as `none`. */
export async function entitlementsOf(req: PayloadRequest, userId: number | string, now = Date.now()): Promise<Record<EntitlementId, EntitlementView>> {
  const all = await effectiveOf(req, userId, now);
  const out = {} as Record<EntitlementId, EntitlementView>;
  for (const id of ENTITLEMENT_IDS) out[id] = viewOf(all[id]);
  return out;
}

/** Whether `userId` holds `entitlementId` now; the same answer `/entitlements/me` gives. */
export async function holdsEntitlement(req: PayloadRequest, userId: number | string, entitlementId: EntitlementId, now = Date.now()): Promise<boolean> {
  const all = await effectiveOf(req, userId, now);
  return ACTIVE_STATES.has(all[entitlementId].state);
}
