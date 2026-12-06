/**
 * RevenueCat Web Billing through @revenuecat/purchases-js 1.79.0. Its checkout
 * is RevenueCat's own (Stripe as the payment gateway), rendered by the SDK in
 * a modal on the page; card data never touches app code. The SDK is imported
 * on first `configure`, so its ~1.3 MB module stays out of every route's
 * initial JavaScript.
 *
 * This is the only Studio+ purchase path on the web (docs/adr/0014).
 */
import type { CustomerInfo, Offering, Package, Purchases as PurchasesInstance } from '@revenuecat/purchases-js';
import { isUserCancellation, toBillingError } from './errors.ts';
import { matchesPlanPackage, normalizeCustomerInfo, normalizePackage, pickPackages, type SdkPackageLike } from './normalize.ts';
import type { PlanConfig } from './plans.ts';
import { capabilitiesFor } from './surface.ts';
import { BillingError, type BillingAdapter, type BillingStatus, type CustomerInfoListener } from './types.ts';

const ANON_KEY = 'acme.billing.anonymous-id';

/**
 * An anonymous Web Billing id survives a reload, so a guest who pays and
 * refreshes still sees their membership. It is RevenueCat's own random
 * `$RCAnonymousID:` value, not personal data. Storage can be blocked
 * (private mode, policy); then the id lives for the tab only.
 */
function readAnonymousId(): string | null {
  try {
    const value = globalThis.localStorage?.getItem(ANON_KEY) ?? null;
    return value?.startsWith('$RCAnonymousID:') ? value : null;
  } catch {
    return null;
  }
}

function writeAnonymousId(value: string | null) {
  try {
    if (value) globalThis.localStorage?.setItem(ANON_KEY, value);
    else globalThis.localStorage?.removeItem(ANON_KEY);
  } catch {
    // Storage blocked: keep the id in memory only.
  }
}

function asSdkPackage(pkg: Package): SdkPackageLike {
  const product = pkg.webBillingProduct;
  return {
    identifier: pkg.identifier,
    product: {
      identifier: product.identifier,
      priceString: product.currentPrice.formattedPrice,
      currencyCode: product.currentPrice.currency,
      title: product.title,
      subscriptionPeriod: product.normalPeriodDuration,
    },
  };
}

export function createRevenueCatWebAdapter({ apiKey, plan }: { apiKey: string; plan: PlanConfig }): BillingAdapter {
  let status: BillingStatus = 'configuring';
  let reason: string | null = null;
  let sdk: typeof import('@revenuecat/purchases-js') | null = null;
  let instance: PurchasesInstance | null = null;
  let started: Promise<void> | null = null;
  let offering: Offering | null = null;
  const listeners = new Set<CustomerInfoListener>();

  const emit = (info: CustomerInfo) => {
    const normalized = normalizeCustomerInfo(info);
    for (const listener of listeners) listener(normalized);
    return normalized;
  };

  const ready = async (): Promise<PurchasesInstance> => {
    if (!started) throw new BillingError('not_configured', 'configure() has not run');
    await started;
    if (!instance) throw new BillingError('not_configured', reason ?? 'RevenueCat Web Billing did not start');
    return instance;
  };

  const loadOffering = async (purchases: PurchasesInstance) => {
    const offerings = await purchases.getOfferings();
    offering = offerings.all[plan.offeringId] ?? null;
    return offering;
  };

  return {
    capabilities: capabilitiesFor('web_billing'),
    get status() {
      return status;
    },
    get reason() {
      return reason;
    },
    configure({ appUserId } = {}) {
      started ??= (async () => {
        try {
          sdk = await import('@revenuecat/purchases-js');
          const id = appUserId ?? readAnonymousId() ?? sdk.Purchases.generateRevenueCatAnonymousAppUserId();
          if (!appUserId) writeAnonymousId(id);
          sdk.Purchases.setLogLevel(sdk.LogLevel.Warn);
          instance = sdk.Purchases.configure({ apiKey, appUserId: id });
          if (!instance.isSandbox()) {
            // The key policy already refuses production keys; this guards a key that slips through.
            instance.close();
            instance = null;
            throw new BillingError('invalid_key', 'RevenueCat reports a production Web Billing key; this starter runs in sandbox only');
          }
          status = 'ready';
        } catch (error) {
          status = 'error';
          reason = toBillingError(error).message;
        }
      })();
      return started;
    },
    async logIn(appUserId) {
      const purchases = await ready();
      try {
        // identifyUser aliases an anonymous id to the account, so a guest purchase follows the sign-in.
        const info = purchases.isAnonymous() ? (await purchases.identifyUser(appUserId)).customerInfo : await purchases.changeUser(appUserId);
        writeAnonymousId(null);
        return emit(info);
      } catch (error) {
        throw toBillingError(error);
      }
    },
    async logOut() {
      const purchases = await ready();
      if (purchases.isAnonymous() || !sdk) return;
      const id = sdk.Purchases.generateRevenueCatAnonymousAppUserId();
      writeAnonymousId(id);
      try {
        emit(await purchases.changeUser(id));
      } catch (error) {
        throw toBillingError(error);
      }
    },
    isAnonymous: () => instance?.isAnonymous() ?? true,
    async getOfferings() {
      const purchases = await ready();
      try {
        const current = await loadOffering(purchases);
        if (!current) return null;
        return pickPackages(
          current.identifier,
          current.availablePackages.map((p) => normalizePackage(asSdkPackage(p))),
          plan.packages,
        );
      } catch (error) {
        throw toBillingError(error);
      }
    },
    async purchasePackage(packageId) {
      const purchases = await ready();
      const current = offering ?? (await loadOffering(purchases));
      const rcPackage = current?.availablePackages.find((p) => p.identifier === packageId);
      const expected = plan.packages.find((p) => p.id === packageId);
      if (!rcPackage || !expected || !matchesPlanPackage(normalizePackage(asSdkPackage(rcPackage)), expected)) {
        throw new BillingError('not_supported', `Package ${packageId} does not match the configured plan in ${plan.offeringId}`);
      }
      try {
        const { customerInfo } = await purchases.purchase({ rcPackage });
        return { kind: 'purchased', customerInfo: emit(customerInfo) };
      } catch (error) {
        if (isUserCancellation(error)) return { kind: 'cancelled' };
        const billingError = toBillingError(error);
        if (billingError.code === 'payment_pending') return { kind: 'pending' };
        throw billingError;
      }
    },
    // Web Billing has no store receipt; access follows the app user id.
    restore: async () => adapterCustomerInfo(),
    getCustomerInfo: async () => adapterCustomerInfo(),
    presentPaywall: async () => 'not_presented',
    async presentCustomerCenter() {
      throw new BillingError('not_supported', 'Customer Center is native only; use manageSubscriptionUrl() on the web');
    },
    async manageSubscriptionUrl() {
      const info = await adapterCustomerInfo();
      return info?.managementUrl ?? null;
    },
    onCustomerInfo(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };

  async function adapterCustomerInfo() {
    const purchases = await ready();
    try {
      return emit(await purchases.getCustomerInfo());
    } catch (error) {
      throw toBillingError(error);
    }
  }
}
