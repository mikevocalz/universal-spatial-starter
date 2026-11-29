// The membership plans this server knows, and the seed for the
// `membership-plans` collection. Studio+ is the only plan: annual only, sold
// only through RevenueCat (docs/adr/0016). The price here is display text and
// never an input to a charge or a check: what a store charged is the store's,
// and whether a user holds Studio+ is RevenueCat's answer, read back over its
// REST API.

/** Entitlement ids, as configured in RevenueCat. */
export const ENTITLEMENT_IDS = ['studio_plus'] as const;
export type EntitlementId = (typeof ENTITLEMENT_IDS)[number];

export function isEntitlementId(value: unknown): value is EntitlementId {
  return typeof value === 'string' && (ENTITLEMENT_IDS as readonly string[]).includes(value);
}

export interface PlanSeed {
  readonly slug: string;
  readonly name: string;
  readonly entitlementId: EntitlementId;
  readonly offeringId: string;
  readonly packageId: string;
  readonly appleProductId: string;
  readonly googleProductId: string;
  /** Display only, e.g. "$79.99 / year". */
  readonly displayPrice: string;
  readonly billingPeriod: 'annual';
  readonly features: readonly string[];
}

export const STUDIO_PLUS: PlanSeed = {
  slug: 'studio-plus',
  name: 'ATELIER STUDIO+',
  entitlementId: 'studio_plus',
  offeringId: 'studio_plus_default',
  packageId: '$rc_annual',
  appleProductId: 'atelier_studio_plus_annual',
  googleProductId: 'atelier_studio_plus',
  displayPrice: '$79.99 / year',
  billingPeriod: 'annual',
  features: ['Everything in Free', 'Unlimited room projects', 'Room project export'],
};

export const PLAN_SEEDS: readonly PlanSeed[] = [STUDIO_PLUS];

/**
 * Store product ids that grant `entitlementId`. A Google Play subscription
 * appears in RevenueCat as `<subscription id>:<base plan id>`, so a product
 * matches its id or that id followed by a colon.
 */
export function productIdsFor(entitlementId: EntitlementId): readonly string[] {
  return PLAN_SEEDS.filter((plan) => plan.entitlementId === entitlementId).flatMap((plan) => [plan.appleProductId, plan.googleProductId]);
}

export function productMatches(storeProductId: string, knownId: string): boolean {
  return storeProductId === knownId || storeProductId.startsWith(`${knownId}:`);
}
