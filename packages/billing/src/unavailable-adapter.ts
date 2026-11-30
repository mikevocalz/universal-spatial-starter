import { unavailableCapabilities } from './surface.ts';
import { BillingError, type BillingAdapter, type BillingStatus, type BillingSurface } from './types.ts';

/**
 * The adapter for a build that cannot sell: no key, a rejected key, a headset
 * host (Meta Horizon OS, PICO, native visionOS), or an SDK that failed to start. Every read returns null; every
 * purchase path throws `not_configured` or `not_supported`, so a screen that
 * forgets to check capabilities fails loudly in development instead of
 * pretending to sell.
 */
export function createUnavailableAdapter({
  surface,
  status,
  reason,
}: {
  surface: BillingSurface;
  /** `ready` only for `xr_account_only`, where selling nothing is the design, not a fault. */
  status: Exclude<BillingStatus, 'configuring'>;
  reason: string;
}): BillingAdapter {
  const code = status === 'unconfigured' ? 'not_configured' : 'not_supported';
  const refuse = (): never => {
    throw new BillingError(code, reason);
  };
  return {
    capabilities: unavailableCapabilities(surface),
    status,
    reason,
    configure: async () => {},
    logIn: async () => null,
    logOut: async () => {},
    isAnonymous: () => true,
    getOfferings: async () => null,
    purchasePackage: async () => refuse(),
    restore: async () => null,
    getCustomerInfo: async () => null,
    presentPaywall: async () => 'not_presented',
    presentCustomerCenter: async () => refuse(),
    manageSubscriptionUrl: async () => null,
    onCustomerInfo: () => () => {},
  };
}
