import type { BillingCustomerInfo, StoreName } from '@acme/billing';
import type { EntitlementCheck, EntitlementState, EntitlementStore } from './contract.ts';

/** What a screen reads about one entitlement. */
export interface EntitlementView {
  readonly entitlementId: string;
  readonly state: EntitlementState;
  /** Access right now. True for active, grace_period and cancelled_active_until. */
  readonly active: boolean;
  /** Renewal or end date in epoch ms; null for none, or a grant that never ends. */
  readonly expiresAt: number | null;
  readonly willRenew: boolean;
  readonly store: EntitlementStore | 'test_store' | 'other';
  readonly isSandbox: boolean;
  readonly billingIssueDetectedAt: number | null;
  /** `server` is authoritative; `client` is the SDK's hint; `none` means nothing to show yet. */
  readonly source: 'server' | 'client' | 'none';
}

export const NO_ENTITLEMENT = (entitlementId: string): EntitlementView => ({
  entitlementId,
  state: 'none',
  active: false,
  expiresAt: null,
  willRenew: false,
  store: null,
  isSandbox: false,
  billingIssueDetectedAt: null,
  source: 'none',
});

function viewStore(store: StoreName): EntitlementView['store'] {
  return store;
}

/**
 * Maps a RevenueCat CustomerInfo snapshot to one of six states. Pure; the
 * test file walks every RevenueCat lifecycle state through it.
 *
 * - active: entitled, renewing, no billing problem (trials and intro offers included).
 * - grace_period: entitled while the store retries a failed renewal
 *   (App Store billing grace period, Play grace period, Web Billing retries).
 * - billing_issue: the retry continues but access is paused (Play account
 *   hold, App Store billing retry after grace). `willRenew` is still true.
 * - cancelled_active_until: auto-renew is off; access lasts until `expiresAt`.
 * - expired: had it, does not now. Refunds land here too: RevenueCat revokes
 *   the entitlement at once, and the refund reason (a CANCELLATION webhook with
 *   cancel_reason CUSTOMER_SUPPORT; there is no REFUND event) only reaches the
 *   server.
 * - none: never had it.
 *
 * An active snapshot whose expiry has passed with no billing issue is treated
 * as expired: it is a stale cache (offline device), not a grant.
 */
export function resolveEntitlementState(
  customerInfo: BillingCustomerInfo | null | undefined,
  entitlementId: string,
  now?: number,
): EntitlementView {
  const e = customerInfo?.entitlements[entitlementId];
  if (!e) return NO_ENTITLEMENT(entitlementId);
  // Read the clock only with a snapshot in hand: a prerender (no CustomerInfo)
  // must not touch Date.now(), which Next's static rendering treats as dynamic.
  const at = now ?? Date.now();
  const base = {
    entitlementId,
    expiresAt: e.expiresAt,
    willRenew: e.willRenew,
    store: viewStore(e.store),
    isSandbox: e.isSandbox,
    billingIssueDetectedAt: e.billingIssueDetectedAt,
    source: 'client' as const,
  };
  const stale = e.expiresAt !== null && e.expiresAt <= at && e.billingIssueDetectedAt === null;
  if (e.isActive && !stale) {
    if (e.billingIssueDetectedAt !== null) return { ...base, state: 'grace_period', active: true };
    if (!e.willRenew || e.unsubscribeDetectedAt !== null) return { ...base, state: 'cancelled_active_until', active: true };
    return { ...base, state: 'active', active: true };
  }
  if (e.billingIssueDetectedAt !== null && e.willRenew) return { ...base, state: 'billing_issue', active: false };
  return { ...base, state: 'expired', active: false };
}

/** The server's answer for one entitlement, in the same view shape. */
export function viewFromServer(check: EntitlementCheck, entitlementId: string): EntitlementView {
  const e = check.entitlements[entitlementId];
  if (!e) return { ...NO_ENTITLEMENT(entitlementId), source: 'server' };
  const ms = (iso: string | null) => (iso === null ? null : Date.parse(iso));
  return {
    entitlementId,
    state: e.state,
    active: e.active,
    expiresAt: ms(e.expiresAt),
    willRenew: e.willRenew,
    store: e.store,
    isSandbox: e.environment === 'sandbox',
    billingIssueDetectedAt: ms(e.billingIssueDetectedAt),
    source: 'server',
  };
}

/**
 * Server answer wins when there is one. CustomerInfo is shown only while the
 * server has not answered, is not wired yet, or the customer is signed out
 * (an anonymous purchase the server cannot see until they sign in).
 */
export function chooseEntitlementView({
  entitlementId,
  server,
  customerInfo,
  now,
}: {
  entitlementId: string;
  server: EntitlementCheck | null;
  customerInfo: BillingCustomerInfo | null;
  now?: number;
}): EntitlementView {
  if (server) return viewFromServer(server, entitlementId);
  return resolveEntitlementState(customerInfo, entitlementId, now);
}

/**
 * Whether a gated feature opens, as distinct from what the screen shows.
 *
 * - `granted`: the server says active. Only the server grants once it is
 *   wired (`fetchServer` passed). Before that (`not_wired`), the SDK hint is
 *   all there is, and it decides.
 * - `verifying`: the SDK says active but the server has not confirmed it:
 *   still loading, the endpoint is not deployed yet (404, `unavailable`),
 *   the request failed (network, 5xx, malformed), or the person is signed out. The hint stays on screen
 *   and the feature stays shut.
 * - `pending`: neither has answered.
 * - `locked`: no access.
 */
export type EntitlementAccess = 'granted' | 'verifying' | 'pending' | 'locked';

export function accessFor({ view, serverPhase }: { view: EntitlementView; serverPhase: 'not_wired' | 'loading' | 'ok' | 'signed_out' | 'unavailable' | 'error' }): EntitlementAccess {
  if (view.source === 'server') return view.active ? 'granted' : 'locked';
  if (view.source === 'none') return 'pending';
  if (serverPhase === 'not_wired') return view.active ? 'granted' : 'locked';
  return view.active ? 'verifying' : 'locked';
}
