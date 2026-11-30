/**
 * App Store and Google Play through react-native-purchases 12.0.0, with the
 * RevenueCat-designed paywall and Customer Center from react-native-purchases-ui
 * 12.0.0. Expo Go's browser mode for both is stubbed out of native bundles
 * (apps/mobile/metro.config.js).
 * Reached only through a dynamic import in create-adapter.native.ts, so a
 * build without a key never evaluates the SDK.
 */
import Purchases, { LOG_LEVEL, type CustomerInfo, type PurchasesOffering, type PurchasesPackage } from 'react-native-purchases';
import RevenueCatUI, { PAYWALL_RESULT } from 'react-native-purchases-ui';
import { isUserCancellation, toBillingError } from './errors.ts';
import { matchesPlanPackage, normalizeCustomerInfo, normalizePackage, pickPackages, safeManagementUrl } from './normalize.ts';
import type { PlanConfig } from './plans.ts';
import { capabilitiesFor } from './surface.ts';
import {
  BillingError,
  type BillingAdapter,
  type BillingCustomerInfo,
  type BillingOffering,
  type BillingStatus,
  type CustomerInfoListener,
  type PaywallOutcome,
} from './types.ts';

const PAYWALL_OUTCOME: Record<PAYWALL_RESULT, PaywallOutcome> = {
  [PAYWALL_RESULT.PURCHASED]: 'purchased',
  [PAYWALL_RESULT.RESTORED]: 'restored',
  [PAYWALL_RESULT.CANCELLED]: 'cancelled',
  [PAYWALL_RESULT.NOT_PRESENTED]: 'not_presented',
  [PAYWALL_RESULT.ERROR]: 'error',
};

/** Where manage goes when Customer Center is unavailable and CustomerInfo has no managementURL. */
const STORE_SUBSCRIPTIONS = {
  app_store: 'https://apps.apple.com/account/subscriptions',
  play_store: 'https://play.google.com/store/account/subscriptions',
} as const;

export function createRevenueCatNativeAdapter({
  apiKey,
  surface,
  plan,
}: {
  apiKey: string;
  surface: 'app_store' | 'play_store';
  plan: PlanConfig;
}): BillingAdapter {
  let status: BillingStatus = 'configuring';
  let reason: string | null = null;
  let anonymous = true;
  let started: Promise<void> | null = null;
  let nativeOffering: PurchasesOffering | null = null;
  const listeners = new Set<CustomerInfoListener>();

  const emit = (info: CustomerInfo) => {
    const normalized = normalizeCustomerInfo(info);
    for (const listener of listeners) listener(normalized);
  };

  const ready = async () => {
    if (!started) throw new BillingError('not_configured', 'configure() has not run');
    await started;
    if (status !== 'ready') throw new BillingError('not_configured', reason ?? 'RevenueCat did not start');
  };

  const loadOffering = async (): Promise<PurchasesOffering | null> => {
    const offerings = await Purchases.getOfferings();
    nativeOffering = offerings.all[plan.offeringId] ?? null;
    return nativeOffering;
  };

  const findPackage = async (packageId: string): Promise<PurchasesPackage> => {
    const offering = nativeOffering ?? (await loadOffering());
    const pkg = offering?.availablePackages.find((p) => p.identifier === packageId);
    const expected = plan.packages.find((p) => p.id === packageId);
    if (!pkg || !expected || !matchesPlanPackage(normalizePackage(pkg), expected)) {
      throw new BillingError('not_supported', `Package ${packageId} does not match the configured plan in ${plan.offeringId}`);
    }
    return pkg;
  };

  const adapter: BillingAdapter = {
    capabilities: capabilitiesFor(surface),
    get status() {
      return status;
    },
    get reason() {
      return reason;
    },
    configure({ appUserId } = {}) {
      started ??= (async () => {
        try {
          // WARN keeps RevenueCat's debug lines (which print app user ids and receipts) out of device logs.
          await Purchases.setLogLevel(LOG_LEVEL.WARN);
          Purchases.configure({ apiKey, appUserID: appUserId ?? null });
          // configure({ appUserID: null }) reuses the id cached from the last
          // run, which may be a signed-in user's, so ask the SDK rather than
          // assume anonymous.
          anonymous = await Purchases.isAnonymous();
          Purchases.addCustomerInfoUpdateListener(emit);
          status = 'ready';
        } catch (error) {
          status = 'error';
          reason = toBillingError(error).message;
        }
      })();
      return started;
    },
    async logIn(appUserId) {
      await ready();
      try {
        const { customerInfo } = await Purchases.logIn(appUserId);
        anonymous = false;
        return normalizeCustomerInfo(customerInfo);
      } catch (error) {
        throw toBillingError(error);
      }
    },
    async logOut() {
      await ready();
      // RevenueCat rejects logOut for an anonymous id (error 22); there is nothing to undo.
      if (anonymous) return;
      try {
        await Purchases.logOut();
        anonymous = true;
      } catch (error) {
        throw toBillingError(error);
      }
    },
    isAnonymous: () => anonymous,
    async getOfferings(): Promise<BillingOffering | null> {
      await ready();
      try {
        const offering = await loadOffering();
        if (!offering) return null;
        return pickPackages(
          offering.identifier,
          offering.availablePackages.map(normalizePackage),
          plan.packages,
        );
      } catch (error) {
        throw toBillingError(error);
      }
    },
    async purchasePackage(packageId) {
      await ready();
      const pkg = await findPackage(packageId);
      try {
        const { customerInfo } = await Purchases.purchasePackage(pkg);
        return { kind: 'purchased', customerInfo: normalizeCustomerInfo(customerInfo) };
      } catch (error) {
        if (isUserCancellation(error)) return { kind: 'cancelled' };
        const billingError = toBillingError(error);
        if (billingError.code === 'payment_pending') return { kind: 'pending' };
        throw billingError;
      }
    },
    async restore(): Promise<BillingCustomerInfo | null> {
      await ready();
      try {
        return normalizeCustomerInfo(await Purchases.restorePurchases());
      } catch (error) {
        throw toBillingError(error);
      }
    },
    async getCustomerInfo() {
      await ready();
      try {
        return normalizeCustomerInfo(await Purchases.getCustomerInfo());
      } catch (error) {
        throw toBillingError(error);
      }
    },
    async presentPaywall() {
      await ready();
      try {
        // Only the reviewed offering (plan.offeringId): without it the caller falls back to the plans screen.
        const offering = nativeOffering ?? (await loadOffering());
        if (!offering) return 'not_presented';
        // Not presented when the entitlement is already active on this store account.
        const result = await RevenueCatUI.presentPaywallIfNeeded({ requiredEntitlementIdentifier: plan.entitlementId, offering, displayCloseButton: true });
        return PAYWALL_OUTCOME[result];
      } catch (error) {
        throw toBillingError(error);
      }
    },
    async presentCustomerCenter() {
      await ready();
      try {
        await RevenueCatUI.presentCustomerCenter();
      } catch (error) {
        throw toBillingError(error);
      }
    },
    async manageSubscriptionUrl() {
      await ready();
      try {
        return safeManagementUrl((await Purchases.getCustomerInfo()).managementURL) ?? STORE_SUBSCRIPTIONS[surface];
      } catch (error) {
        throw toBillingError(error);
      }
    },
    onCustomerInfo(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return adapter;
}
