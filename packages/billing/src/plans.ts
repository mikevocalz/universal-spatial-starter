/**
 * The membership plans the app sells, as data. Identifiers here must match the
 * RevenueCat project, App Store Connect and Play Console (docs/billing/revenuecat.md).
 * Prices are not here on purpose: the price a customer sees always comes from
 * the store through the RevenueCat offering, localized to their storefront.
 *
 * ATELIER sells one plan, STUDIO+ annual (owner decision 8, revised 2026-11-29).
 * To add a monthly plan, add a package to `packages` (for example
 * `{ id: '$rc_monthly', period: 'P1M', ... }`) and the matching products in the
 * stores and the offering; the UI lists every package the offering returns
 * that this config knows.
 */

export type PlanPeriod = 'P1M' | 'P1Y';

export interface PlanPackageConfig {
  /** RevenueCat package identifier in the offering, e.g. `$rc_annual`. */
  readonly id: string;
  readonly period: PlanPeriod;
  /** App Store Connect product id. */
  readonly appleProductId: string;
  /** Play Console subscription id (RevenueCat stores it as `<id>:<base plan>`). */
  readonly googleProductId: string;
  /** RevenueCat Web Billing product id. */
  readonly webProductId: string;
}

export interface PlanFeature {
  readonly id: string;
  readonly label: string;
}

export interface PlanConfig {
  /** RevenueCat entitlement identifier; the one key access checks read. */
  readonly entitlementId: string;
  /** RevenueCat offering identifier. */
  readonly offeringId: string;
  readonly name: string;
  /** Packages in display order; the first is the default selection. */
  readonly packages: readonly PlanPackageConfig[];
  /** What the paid plan adds. */
  readonly features: readonly PlanFeature[];
  /** What every customer has without the plan, for the comparison. */
  readonly freeFeatures: readonly PlanFeature[];
}

export const STUDIO_PLUS = {
  entitlementId: 'studio_plus',
  offeringId: 'studio_plus_default',
  name: 'Studio+',
  packages: [
    {
      id: '$rc_annual',
      period: 'P1Y',
      appleProductId: 'atelier_studio_plus_annual',
      googleProductId: 'atelier_studio_plus',
      webProductId: 'atelier_studio_plus_annual',
    },
  ],
  features: [
    { id: 'unlimited-rooms', label: 'Unlimited saved room projects' },
    { id: 'advanced-editor', label: 'Advanced spatial room editor' },
    { id: 'premium-materials', label: 'Premium materials and finishes' },
    { id: 'advanced-placement', label: 'Advanced furniture placement tools' },
    { id: 'lighting', label: 'Lighting simulations' },
    { id: 'advanced-customization', label: 'Advanced room customization' },
    { id: 'hires-export', label: 'High-resolution design exports' },
    { id: 'cloud-sync', label: 'Cloud sync of room projects' },
    { id: 'xr-presentations', label: 'Premium immersive XR presentations' },
    { id: 'cross-device', label: 'Premium design tools on every device' },
  ],
  freeFeatures: [
    { id: 'browse', label: 'Browse furniture and collections' },
    { id: 'buy', label: 'Buy furniture and decor' },
    { id: 'wishlist', label: 'Save pieces to wishlists' },
    { id: 'configure', label: 'Basic product configuration' },
    { id: 'preview-3d-ar', label: 'Preview furniture in 3D and AR' },
    { id: 'room-planner', label: 'Basic room planner' },
    { id: 'one-room', label: 'Save one room project' },
    { id: 'consultations', label: 'Request consultations' },
    { id: 'showroom', label: 'Standard immersive showroom' },
  ],
} as const satisfies PlanConfig;

export type StudioPlusFeatureId = (typeof STUDIO_PLUS.features)[number]['id'];

/** Every plan the app knows. Entitlement ids here are the full set the server reports. */
export const BILLING_PLANS: readonly PlanConfig[] = [STUDIO_PLUS];

/** The entitlement ids this build ships plans for. */
export type KnownEntitlementId = typeof STUDIO_PLUS.entitlementId;

export function planForEntitlement(entitlementId: string, plans: readonly PlanConfig[] = BILLING_PLANS): PlanConfig | undefined {
  return plans.find((plan) => plan.entitlementId === entitlementId);
}
