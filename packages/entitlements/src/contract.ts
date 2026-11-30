/**
 * The server entitlement contract, shared with the backend that enforces it:
 * GET /payload-api/entitlements/me (Better Auth session; 401 when signed out).
 * The field names and unions match the contract the backend PR implements;
 * change them only together with it.
 */

export const ENTITLEMENT_STATES = ['active', 'grace_period', 'billing_issue', 'cancelled_active_until', 'expired', 'none'] as const;
export type EntitlementState = (typeof ENTITLEMENT_STATES)[number];

export const ENTITLEMENT_STORES = ['app_store', 'play_store', 'rc_billing', 'stripe', 'promotional'] as const;
export type EntitlementStore = (typeof ENTITLEMENT_STORES)[number] | null;

export type EntitlementEnvironment = 'sandbox' | 'production';

export interface ServerEntitlement {
  readonly active: boolean;
  readonly state: EntitlementState;
  /** ISO 8601, or null for non-expiring grants and `none`. */
  readonly expiresAt: string | null;
  readonly store: EntitlementStore;
  readonly environment: EntitlementEnvironment;
  readonly willRenew: boolean;
  readonly billingIssueDetectedAt: string | null;
}

/** The 200 body. Every entitlement id in the plan config is present, `none` when absent. */
export interface EntitlementCheck {
  readonly userId: string;
  readonly checkedAt: string;
  readonly entitlements: Readonly<Record<string, ServerEntitlement>>;
}

export const ENTITLEMENTS_ME_PATH = '/payload-api/entitlements/me';

const isString = (v: unknown): v is string => typeof v === 'string';
const isIsoOrNull = (v: unknown): v is string | null => v === null || (isString(v) && Number.isFinite(Date.parse(v)));

function parseEntitlement(value: unknown): ServerEntitlement | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (typeof v.active !== 'boolean' || typeof v.willRenew !== 'boolean') return null;
  if (!(ENTITLEMENT_STATES as readonly unknown[]).includes(v.state)) return null;
  if (v.store !== null && !(ENTITLEMENT_STORES as readonly unknown[]).includes(v.store)) return null;
  if (v.environment !== 'sandbox' && v.environment !== 'production') return null;
  if (!isIsoOrNull(v.expiresAt) || !isIsoOrNull(v.billingIssueDetectedAt)) return null;
  return {
    active: v.active,
    state: v.state as EntitlementState,
    expiresAt: v.expiresAt,
    store: v.store as EntitlementStore,
    environment: v.environment,
    willRenew: v.willRenew,
    billingIssueDetectedAt: v.billingIssueDetectedAt,
  };
}

/**
 * Validates a response body. Anything malformed is rejected as a whole: a
 * partial parse could grant access the server did not.
 */
export function parseEntitlementCheck(body: unknown): EntitlementCheck | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (!isString(b.userId) || !b.userId || !isString(b.checkedAt) || !Number.isFinite(Date.parse(b.checkedAt))) return null;
  if (!b.entitlements || typeof b.entitlements !== 'object' || Array.isArray(b.entitlements)) return null;
  const entitlements: Record<string, ServerEntitlement> = {};
  for (const [id, raw] of Object.entries(b.entitlements as Record<string, unknown>)) {
    const parsed = parseEntitlement(raw);
    if (!parsed) return null;
    entitlements[id] = parsed;
  }
  return { userId: b.userId, checkedAt: b.checkedAt, entitlements };
}
