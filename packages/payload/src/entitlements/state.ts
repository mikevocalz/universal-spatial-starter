// Pure derivation of an entitlement's state from a RevenueCat subscriber, and
// the read-time view of a stored projection. No I/O, so every lifecycle case
// is a unit test (src/__tests__/entitlements.test.ts).
//
// RevenueCat is the source of truth: the webhook only says "something changed
// for this user", and the server reads the subscriber back over the REST API
// before writing anything. That makes processing independent of event order.
import { productIdsFor, productMatches, type EntitlementId } from './plans.ts';

export const ENTITLEMENT_STATES = ['active', 'grace_period', 'billing_issue', 'cancelled_active_until', 'expired', 'none'] as const;
export type EntitlementState = (typeof ENTITLEMENT_STATES)[number];

export const STORES = ['app_store', 'play_store', 'rc_billing', 'stripe', 'promotional'] as const;
export type Store = (typeof STORES)[number];

export const RC_ENVIRONMENTS = ['sandbox', 'production'] as const;
export type RcEnvironment = (typeof RC_ENVIRONMENTS)[number];

/** States in which the user holds the entitlement. */
export const ACTIVE_STATES: ReadonlySet<EntitlementState> = new Set(['active', 'grace_period', 'billing_issue', 'cancelled_active_until']);

/** The slice of RevenueCat's `GET /v1/subscribers/{id}` answer this reads. */
export interface RcSubscription {
  readonly expires_date?: string | null;
  readonly purchase_date?: string | null;
  readonly grace_period_expires_date?: string | null;
  readonly unsubscribe_detected_at?: string | null;
  readonly billing_issues_detected_at?: string | null;
  readonly refunded_at?: string | null;
  readonly is_sandbox?: boolean;
  readonly store?: string;
}
export interface RcEntitlement {
  readonly expires_date?: string | null;
  readonly grace_period_expires_date?: string | null;
  readonly product_identifier?: string;
  readonly purchase_date?: string | null;
}
export interface RcSubscriber {
  readonly entitlements?: Readonly<Record<string, RcEntitlement>>;
  readonly subscriptions?: Readonly<Record<string, RcSubscription>>;
  readonly non_subscriptions?: Readonly<Record<string, readonly (RcSubscription & { id?: string })[]>>;
}

/** What one (user, entitlement, environment) projection row holds. */
export interface Projection {
  readonly entitlementId: EntitlementId;
  readonly environment: RcEnvironment;
  readonly state: EntitlementState;
  readonly store: Store | null;
  readonly productId: string | null;
  /** End of the paid period; `null` for a lifetime grant or no purchase. */
  readonly periodEndsAt: string | null;
  readonly gracePeriodEndsAt: string | null;
  readonly willRenew: boolean;
  readonly billingIssueDetectedAt: string | null;
}

export function toStore(value: string | undefined): Store | null {
  switch (value) {
    case 'app_store':
    case 'mac_app_store':
      return 'app_store';
    case 'play_store':
      return 'play_store';
    case 'rc_billing':
      return 'rc_billing';
    case 'stripe':
      return 'stripe';
    case 'promotional':
      return 'promotional';
    default:
      return null;
  }
}

function time(value: string | null | undefined): number | undefined {
  if (value === null || value === undefined) return undefined;
  const t = Date.parse(value);
  return Number.isNaN(t) ? undefined : t;
}

function iso(value: string | null | undefined): string | null {
  const t = time(value);
  return t === undefined ? null : new Date(t).toISOString();
}

function none(entitlementId: EntitlementId, environment: RcEnvironment): Projection {
  return { entitlementId, environment, state: 'none', store: null, productId: null, periodEndsAt: null, gracePeriodEndsAt: null, willRenew: false, billingIssueDetectedAt: null };
}

/** The state of one subscription at `now`. */
export function stateOf(sub: RcSubscription, now: number): EntitlementState {
  if (time(sub.refunded_at) !== undefined) return 'expired';
  const expires = time(sub.expires_date);
  const grace = time(sub.grace_period_expires_date);
  const billingIssue = time(sub.billing_issues_detected_at) !== undefined;
  // No expiry: a lifetime purchase or an open-ended promotional grant.
  if (sub.expires_date === null || sub.expires_date === undefined) return 'active';
  if (expires !== undefined && expires > now) {
    if (billingIssue) return 'billing_issue';
    if (time(sub.unsubscribe_detected_at) !== undefined) return 'cancelled_active_until';
    return 'active';
  }
  if (grace !== undefined && grace > now) return 'grace_period';
  return 'expired';
}

/**
 * When the access a projection gives ends: its paid period, or its grace
 * period when that ends later (the same end viewAt holds an active row to).
 * A lifetime grant never ends; `none` ends before anything.
 */
export function accessEndsAt(p: Projection): number {
  if (p.periodEndsAt === null) return p.state === 'none' ? -1 : Number.MAX_SAFE_INTEGER;
  const end = Date.parse(p.periodEndsAt);
  const grace = p.gracePeriodEndsAt === null ? undefined : Date.parse(p.gracePeriodEndsAt);
  return grace !== undefined && grace > end ? grace : end;
}

/**
 * Orders candidates: active before inactive, then the later access end, so a
 * subscription in grace through next week beats one paid through tomorrow.
 */
function rank(p: Projection): [number, number] {
  return [ACTIVE_STATES.has(p.state) ? 1 : 0, accessEndsAt(p)];
}

/** The better of two candidates; on a tie, `a`. deriveProjection and effective both rank with it. */
export function better(a: Projection, b: Projection): Projection {
  const [aa, ae] = rank(a);
  const [ba, be] = rank(b);
  if (aa !== ba) return aa > ba ? a : b;
  return ae >= be ? a : b;
}

function fromSubscription(entitlementId: EntitlementId, environment: RcEnvironment, productId: string, sub: RcSubscription, now: number): Projection {
  const state = stateOf(sub, now);
  const refunded = time(sub.refunded_at) !== undefined;
  return {
    entitlementId,
    environment,
    state,
    store: toStore(sub.store),
    productId,
    periodEndsAt: iso(sub.expires_date),
    gracePeriodEndsAt: iso(sub.grace_period_expires_date),
    willRenew: ACTIVE_STATES.has(state) && !refunded && time(sub.unsubscribe_detected_at) === undefined && sub.expires_date !== null && sub.expires_date !== undefined,
    billingIssueDetectedAt: iso(sub.billing_issues_detected_at),
  };
}

/**
 * The projection of `entitlementId` in `environment` for `subscriber` at
 * `now`. Looks at every subscription to a product that grants the
 * entitlement (the plan's store products plus the one RevenueCat names on
 * the entitlement), keeps those from the right environment, and takes the
 * best. Sandbox and production purchases never mix.
 */
export function deriveProjection(subscriber: RcSubscriber, entitlementId: EntitlementId, environment: RcEnvironment, now: number): Projection {
  const known = [...productIdsFor(entitlementId)];
  const entitlement = subscriber.entitlements?.[entitlementId];
  const named = entitlement?.product_identifier;
  if (typeof named === 'string' && named !== '') known.push(named);
  const wantSandbox = environment === 'sandbox';
  let best = none(entitlementId, environment);
  const consider = (productId: string, sub: RcSubscription, renews: boolean) => {
    if (!known.some((id) => productMatches(productId, id))) return;
    if ((sub.is_sandbox === true) !== wantSandbox) return;
    const projection = fromSubscription(entitlementId, environment, productId, sub, now);
    best = better(renews ? projection : { ...projection, willRenew: false }, best);
  };
  for (const [productId, sub] of Object.entries(subscriber.subscriptions ?? {})) consider(productId, sub, true);
  // A non-subscription purchase carries no end of its own. For a
  // non-renewing product with a duration, RevenueCat puts the end on the
  // entitlement it grants, so that end applies; only when RevenueCat gives
  // none is it a lifetime grant. (Reading every such purchase as lifetime
  // kept a one-year pass active for ever.)
  const namedEnd = entitlement?.expires_date ?? null;
  for (const [productId, purchases] of Object.entries(subscriber.non_subscriptions ?? {})) {
    const end = typeof named === 'string' && productMatches(productId, named) ? namedEnd : null;
    for (const purchase of purchases) consider(productId, { ...purchase, expires_date: purchase.expires_date ?? end }, false);
  }
  return best;
}

/**
 * A stored projection as seen at `now`. A period can end between webhooks
 * (RevenueCat's EXPIRATION can lag), so an active-looking row whose period
 * and grace have both passed reads as `expired`.
 */
export function viewAt(p: Projection, now: number): Projection {
  if (!ACTIVE_STATES.has(p.state) || p.periodEndsAt === null) return p;
  const end = Date.parse(p.periodEndsAt);
  const grace = p.gracePeriodEndsAt === null ? undefined : Date.parse(p.gracePeriodEndsAt);
  if (end > now) return p;
  if (grace !== undefined && grace > now) return { ...p, state: 'grace_period' };
  return { ...p, state: 'expired', willRenew: false };
}

/** The projection that counts for a user: the best one among the environments this server allows. */
export function effective(projections: readonly Projection[], entitlementId: EntitlementId, allowSandbox: boolean, now: number): Projection {
  let best = none(entitlementId, allowSandbox ? 'sandbox' : 'production');
  let seen = false;
  for (const p of projections) {
    if (p.entitlementId !== entitlementId) continue;
    if (p.environment === 'sandbox' && !allowSandbox) continue;
    const view = viewAt(p, now);
    best = seen ? better(view, best) : view;
    seen = true;
  }
  return best;
}
