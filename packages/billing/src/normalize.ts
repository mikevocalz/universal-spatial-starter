/**
 * Converts both RevenueCat SDK shapes (react-native-purchases: ISO strings;
 * purchases-js: Date objects) into the one `BillingCustomerInfo` the app
 * reads. The input types are structural slices, so this module imports no SDK
 * and runs under `node --test`.
 */
import type { PlanPackageConfig } from './plans.ts';
import type { BillingCustomerInfo, BillingEntitlement, BillingOffering, BillingPackage, EntitlementPeriodType, StoreName } from './types.ts';

type DateLike = string | number | Date | null | undefined;

export interface SdkEntitlementLike {
  readonly identifier: string;
  readonly isActive: boolean;
  readonly willRenew: boolean;
  readonly periodType?: string | null;
  readonly store?: string | null;
  readonly productIdentifier: string;
  readonly isSandbox: boolean;
  readonly latestPurchaseDate?: DateLike;
  readonly expirationDate?: DateLike;
  readonly unsubscribeDetectedAt?: DateLike;
  readonly billingIssueDetectedAt?: DateLike;
}

export interface SdkCustomerInfoLike {
  readonly entitlements: { readonly all: Readonly<Record<string, SdkEntitlementLike>> };
  readonly managementURL: string | null;
  readonly requestDate?: DateLike;
}

function toMillis(value: DateLike): number | null {
  if (value === null || value === undefined || value === '') return null;
  const ms = value instanceof Date ? value.getTime() : typeof value === 'number' ? value : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

const STORES: Record<string, StoreName> = {
  APP_STORE: 'app_store',
  MAC_APP_STORE: 'app_store',
  app_store: 'app_store',
  PLAY_STORE: 'play_store',
  play_store: 'play_store',
  RC_BILLING: 'rc_billing',
  rc_billing: 'rc_billing',
  STRIPE: 'stripe',
  stripe: 'stripe',
  PROMOTIONAL: 'promotional',
  promotional: 'promotional',
  TEST_STORE: 'test_store',
  test_store: 'test_store',
};

function toStore(value: string | null | undefined): StoreName {
  return (value && STORES[value]) || 'other';
}

function toPeriodType(value: string | null | undefined): EntitlementPeriodType {
  switch (value?.toLowerCase()) {
    case 'normal':
      return 'normal';
    case 'trial':
      return 'trial';
    case 'intro':
      return 'intro';
    case 'prepaid':
      return 'prepaid';
    default:
      return 'unknown';
  }
}

export function normalizeEntitlement(e: SdkEntitlementLike): BillingEntitlement {
  return {
    identifier: e.identifier,
    isActive: e.isActive,
    willRenew: e.willRenew,
    periodType: toPeriodType(e.periodType),
    store: toStore(e.store),
    productIdentifier: e.productIdentifier,
    isSandbox: e.isSandbox,
    latestPurchaseAt: toMillis(e.latestPurchaseDate),
    expiresAt: toMillis(e.expirationDate),
    unsubscribeDetectedAt: toMillis(e.unsubscribeDetectedAt),
    billingIssueDetectedAt: toMillis(e.billingIssueDetectedAt),
  };
}

/** Only https management links pass; anything else becomes null. */
export function safeManagementUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function normalizeCustomerInfo(info: SdkCustomerInfoLike, now: number = Date.now()): BillingCustomerInfo {
  const entitlements: Record<string, BillingEntitlement> = {};
  for (const [id, entitlement] of Object.entries(info.entitlements.all)) entitlements[id] = normalizeEntitlement(entitlement);
  return {
    entitlements,
    managementUrl: safeManagementUrl(info.managementURL),
    requestedAt: toMillis(info.requestDate) ?? now,
  };
}

export interface SdkPackageLike {
  readonly identifier: string;
  readonly product: {
    readonly identifier: string;
    readonly priceString: string;
    readonly currencyCode: string;
    readonly title: string;
    readonly subscriptionPeriod?: string | null;
  };
}

export function normalizePackage(pkg: SdkPackageLike): BillingPackage {
  return {
    id: pkg.identifier,
    productId: pkg.product.identifier,
    priceString: pkg.product.priceString,
    currencyCode: pkg.product.currencyCode,
    period: pkg.product.subscriptionPeriod ?? null,
    title: pkg.product.title,
  };
}

/** Match the displayed renewal period as well as the RevenueCat package ID. */
export function matchesPlanPackage(pkg: BillingPackage, expected: Pick<PlanPackageConfig, 'id' | 'period'>): boolean {
  return pkg.id === expected.id && pkg.period === expected.period;
}

/** Use configured cadence and ordering, never whichever package happens to come first. */
export function pickPackages(
  offeringId: string,
  packages: readonly BillingPackage[],
  expected: readonly Pick<PlanPackageConfig, 'id' | 'period'>[],
): BillingOffering {
  return { id: offeringId, packages: expected.flatMap((config) => packages.find((pkg) => matchesPlanPackage(pkg, config)) ?? []) };
}
