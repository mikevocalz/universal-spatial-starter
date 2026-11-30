import type { BillingCapabilities, BillingSurface } from './types.ts';

/** Mirrors `@acme/spatial/xr-host`; repeated here so this module stays pure. */
export type BillingXRHost = 'meta-horizon' | 'pico' | 'android-xr' | 'visionos' | null;

export interface SurfaceInput {
  readonly platform: 'ios' | 'android' | 'web' | (string & {});
  readonly xrHost: BillingXRHost;
}

/**
 * Which store a build may sell through. Decided by the host, never by a
 * feature flag or a server value.
 *
 * - Meta Horizon OS has no Google Mobile Services, so no Play Billing, and
 *   Meta requires its own Platform IAP for in-app purchases. PICO is not a
 *   RevenueCat store either. Both get `xr_account_only`.
 * - Android XR (Galaxy XR) ships Google Play, so it sells like any Android device.
 * - A native visionOS target cannot link react-native-purchases 12.0.0 (its
 *   podspec declares iOS and tvOS only), so it is account-only too. An iPad
 *   build running on Vision Pro reports no XR host and sells through the App Store.
 *
 * Sources and dates: docs/adr/0014-revenuecat-membership.md.
 */
export function resolveBillingSurface({ platform, xrHost }: SurfaceInput): BillingSurface {
  if (xrHost === 'meta-horizon' || xrHost === 'pico' || xrHost === 'visionos') return 'xr_account_only';
  if (platform === 'ios') return 'app_store';
  if (platform === 'android') return 'play_store';
  if (platform === 'web') return 'web_billing';
  return 'none';
}

const NONE: Omit<BillingCapabilities, 'surface'> = {
  purchase: false,
  restore: false,
  paywall: false,
  customerCenter: false,
  customerInfo: false,
};

/** What a configured adapter on this surface can do. */
export function capabilitiesFor(surface: BillingSurface): BillingCapabilities {
  switch (surface) {
    case 'app_store':
    case 'play_store':
      return { surface, purchase: true, restore: true, paywall: true, customerCenter: true, customerInfo: true };
    case 'web_billing':
      // Web Billing has no store receipt to restore: the same app user id is the restore.
      return { surface, purchase: true, restore: false, paywall: false, customerCenter: false, customerInfo: true };
    case 'xr_account_only':
    case 'none':
      return { surface, ...NONE };
  }
}

/** Capabilities of an adapter that could not start (no key, bad key, SDK error). */
export function unavailableCapabilities(surface: BillingSurface): BillingCapabilities {
  return { surface, ...NONE };
}
