// @acme/billing: RevenueCat behind one BillingAdapter (docs/adr/0014).
// The platform adapter factory is a separate entry, `@acme/billing/adapter`,
// so server code and Node tests read plans and types without an SDK.
export { BILLING_PLANS, STUDIO_PLUS, planForEntitlement } from './src/plans.ts';
export type { KnownEntitlementId, PlanConfig, PlanFeature, PlanPackageConfig, PlanPeriod, StudioPlusFeatureId } from './src/plans.ts';
export { BillingError } from './src/types.ts';
export type {
  BillingAdapter,
  BillingCapabilities,
  BillingCustomerInfo,
  BillingEntitlement,
  BillingErrorCode,
  BillingOffering,
  BillingPackage,
  BillingStatus,
  BillingSurface,
  CustomerInfoListener,
  EntitlementPeriodType,
  PaywallOutcome,
  PurchaseOutcome,
  StoreName,
} from './src/types.ts';
export { capabilitiesFor, resolveBillingSurface, type BillingXRHost } from './src/surface.ts';
export { checkRevenueCatKey, type KeyCheck } from './src/key-policy.ts';
export { normalizeCustomerInfo, safeManagementUrl } from './src/normalize.ts';
export { isUserCancellation, toBillingError } from './src/errors.ts';
export { createUnavailableAdapter } from './src/unavailable-adapter.ts';

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeBilling } from './__treeshake-probe.ts';
