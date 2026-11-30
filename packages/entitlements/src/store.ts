import { createStore, type StoreApi } from 'zustand/vanilla';
import {
  BillingError,
  STUDIO_PLUS,
  type BillingAdapter,
  type BillingCapabilities,
  type BillingCustomerInfo,
  type BillingErrorCode,
  type BillingOffering,
  type BillingStatus,
  type BillingSurface,
  type PlanConfig,
} from '@acme/billing';
import type { EntitlementCheck } from './contract.ts';
import type { ServerEntitlementResult } from './server-client.ts';
import { accessFor, chooseEntitlementView, type EntitlementAccess, type EntitlementView } from './state.ts';

/**
 * Product events the provider reports, in the @acme/analytics registry's
 * names and property shapes (packages/analytics/src/core/events.ts), so the
 * app can forward them to `capture` as they are. Client events only: a
 * restore, like an activation, is counted by the server from the RevenueCat
 * webhook (`subscription_restored` is server-only), so the store emits none
 * for it. analytics-events.test.ts checks every emission against the registry.
 */
export type EntitlementsEventName = 'paywall_viewed' | 'premium_feature_selected' | 'subscription_checkout_started';
export type EntitlementsEventProps = Readonly<Record<string, string | number | boolean>>;
export type EntitlementsErrorDomain = 'purchase.revenuecat' | 'entitlements.sync';

export interface EntitlementsCallbacks {
  /** Client hints for analytics. A purchase is confirmed by the RevenueCat webhook, never by this. */
  readonly onEvent?: (name: EntitlementsEventName, props: EntitlementsEventProps) => void;
  /**
   * Engineering errors. The error carries a code and a short message only:
   * no SDK payload, receipt, customer id or card detail.
   */
  readonly onError?: (domain: EntitlementsErrorDomain, error: Error) => void;
  /** Development notes that are not errors (the server check is not deployed). Called once per message. */
  readonly warn?: (message: string) => void;
}

/**
 * `confirming`: the store charged; waiting on the server. `verifying`: the
 * server has not seen the purchase yet (webhook lag); the screen offers
 * "Check again". `pending`: the store will finish later (Ask to Buy, SCA).
 */
export type PurchasePhase = 'idle' | 'purchasing' | 'confirming' | 'confirmed' | 'verifying' | 'pending' | 'cancelled' | 'failed';
export type RestorePhase = 'idle' | 'restoring' | 'restored' | 'nothing_found' | 'failed';
/** `unavailable`: the backend answers 404 (endpoint not deployed); treated like `error`, but not reported. */
export type ServerPhase = 'not_wired' | 'loading' | 'ok' | 'signed_out' | 'unavailable' | 'error';
export type OfferingPhase = 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';
export type ManageOutcome = { readonly kind: 'customer_center' } | { readonly kind: 'url'; readonly url: string } | { readonly kind: 'none' };

/** Where a paywall was opened from, so the plans screen can lead with that feature. */
export interface PaywallContext {
  readonly featureId: string | null;
  readonly source: string;
}

export interface EntitlementsState {
  readonly plan: PlanConfig;
  readonly billingStatus: BillingStatus;
  readonly capabilities: BillingCapabilities | null;
  readonly customerInfo: BillingCustomerInfo | null;
  readonly offering: BillingOffering | null;
  readonly offeringPhase: OfferingPhase;
  readonly server: EntitlementCheck | null;
  readonly serverPhase: ServerPhase;
  readonly signedIn: boolean;
  readonly purchasePhase: PurchasePhase;
  readonly purchaseError: BillingErrorCode | null;
  readonly restorePhase: RestorePhase;
  readonly restoreError: BillingErrorCode | null;
  readonly paywallContext: PaywallContext | null;
}

export interface EntitlementsActions {
  /** Starts billing once; later calls only move the app user id. */
  start(): Promise<void>;
  /**
   * The canonical account id (Better Auth user id); null once a read
   * confirmed nobody is signed in; undefined while that is not known yet.
   */
  setAppUserId(appUserId: string | null | undefined): Promise<void>;
  refreshServer(): Promise<void>;
  loadOffering(): Promise<void>;
  purchase(packageId: string): Promise<void>;
  restore(): Promise<void>;
  /** Native paywall when the surface has one; returns false when the caller should route to the plans screen. */
  presentPaywall(context: PaywallContext): Promise<boolean>;
  setPaywallContext(context: PaywallContext | null): void;
  reportFeatureSelected(featureId: string): void;
  reportPaywallViewed(source: string): void;
  manage(): Promise<ManageOutcome>;
  resetPurchase(): void;
  view(entitlementId?: string, now?: number): EntitlementView;
  /** Whether the feature opens: only the server grants once it is wired (state.ts, `accessFor`). */
  access(entitlementId?: string, now?: number): EntitlementAccess;
  dispose(): void;
}

export type EntitlementsStore = StoreApi<EntitlementsState & EntitlementsActions>;

export interface CreateEntitlementsStoreOptions extends EntitlementsCallbacks {
  readonly createAdapter: () => Promise<BillingAdapter>;
  /** Omit until the backend endpoint ships; the store then shows the SDK hint alone. */
  readonly fetchServer?: () => Promise<ServerEntitlementResult>;
  readonly plan?: PlanConfig;
  /** undefined (the default) means "not known yet": nothing is logged out until a read confirms null. */
  readonly appUserId?: string | null;
}

/** Strips SDK detail before an error leaves the package. */
function sanitized(error: unknown): Error {
  const code: BillingErrorCode = error instanceof BillingError ? error.code : 'unknown';
  const clean = new Error(`billing ${code}`);
  clean.name = 'BillingError';
  return clean;
}

const codeOf = (error: unknown): BillingErrorCode => (error instanceof BillingError ? error.code : 'unknown');

/** The registry's `store` for a surface that can sell, or null (headsets and unconfigured builds sell nothing). */
function analyticsStore(surface: BillingSurface | 'none'): 'app_store' | 'play_store' | 'web' | null {
  switch (surface) {
    case 'app_store':
      return 'app_store';
    case 'play_store':
      return 'play_store';
    case 'web_billing':
      return 'web';
    default:
      return null;
  }
}

export function createEntitlementsStore(options: CreateEntitlementsStoreOptions): EntitlementsStore {
  const plan = options.plan ?? STUDIO_PLUS;
  let adapter: BillingAdapter | null = null;
  let starting: Promise<void> | null = null;
  let unsubscribe: (() => void) | null = null;
  let appUserId: string | null | undefined = options.appUserId;
  // The account the billing SDK is known to follow: set only once configure or
  // logIn has succeeded for it, so a failed or unfinished switch never matches.
  let identifiedAs: string | null | undefined;
  // The SDK step of the latest account switch, which billing actions wait for.
  let identitySwitch: Promise<void> = Promise.resolve();
  let serverRequest = 0;
  const warned = new Set<string>();

  const emitEvent = (name: EntitlementsEventName, props: EntitlementsEventProps) => {
    try {
      options.onEvent?.(name, props);
    } catch {
      // A broken analytics callback must not break billing.
    }
  };
  const warnOnce = (message: string) => {
    if (warned.has(message)) return;
    warned.add(message);
    try {
      options.warn?.(message);
    } catch {
      // Same as below.
    }
  };
  const emitError = (domain: EntitlementsErrorDomain, error: unknown) => {
    try {
      options.onError?.(domain, sanitized(error));
    } catch {
      // Same as above.
    }
  };

  const store = createStore<EntitlementsState & EntitlementsActions>()((set, get) => {
    const surface = () => get().capabilities?.surface ?? 'none';
    const signedIn = () => typeof appUserId === 'string';

    /**
     * Confirmed signed out, but the SDK still follows an identified user: on
     * native, configure({ appUserID: null }) reuses the id cached from the
     * last run (the session expired while the app was closed), and a sign-out
     * can race a lazy start. Asks the SDK itself, never a cached flag.
     */
    const logOutIfIdentified = async () => {
      if (appUserId !== null || !adapter || adapter.status !== 'ready' || !adapter.capabilities.customerInfo) return;
      if (adapter.isAnonymous()) return;
      try {
        await adapter.logOut();
        identifiedAs = null;
        set({ customerInfo: await adapter.getCustomerInfo() });
      } catch (error) {
        emitError('entitlements.sync', error);
      }
    };

    /**
     * True only when the SDK follows the account that is signed in now. Waits for
     * a switch in flight, retries a logIn that failed earlier, and stays false if
     * that fails too, so a purchase or restore can never land on the previous
     * account or an anonymous id.
     */
    const ensureIdentified = async (): Promise<boolean> => {
      await identitySwitch;
      const want = appUserId;
      if (typeof want !== 'string' || !adapter || adapter.status !== 'ready' || !adapter.capabilities.customerInfo) return false;
      if (identifiedAs === want) return true;
      try {
        const info = await adapter.logIn(want);
        identifiedAs = want;
        if (appUserId === want) set({ customerInfo: info });
      } catch (error) {
        emitError('entitlements.sync', error);
        return false;
      }
      return appUserId === want;
    };

    const syncAfterPurchase = async () => {
      // The SDK result is a hint; the server, fed by the RevenueCat webhook, decides.
      await get().refreshServer();
      // Confirmed only on the server's word; a failed or missing check keeps "verifying".
      set({ purchasePhase: get().access() === 'granted' ? 'confirmed' : 'verifying' });
    };

    return {
      plan,
      billingStatus: 'configuring',
      capabilities: null,
      customerInfo: null,
      offering: null,
      offeringPhase: 'idle',
      server: null,
      serverPhase: options.fetchServer ? 'loading' : 'not_wired',
      signedIn: typeof appUserId === 'string',
      purchasePhase: 'idle',
      purchaseError: null,
      restorePhase: 'idle',
      restoreError: null,
      paywallContext: null,

      start() {
        starting ??= (async () => {
          try {
            adapter = await options.createAdapter();
            set({ capabilities: adapter.capabilities });
            const configuredAs = appUserId;
            await adapter.configure({ appUserId: configuredAs });
            set({ billingStatus: adapter.status });
            // configure with an id identifies the SDK as that account.
            if (adapter.status === 'ready' && typeof configuredAs === 'string') identifiedAs = configuredAs;
            if (adapter.status !== 'ready') {
              set({ offeringPhase: adapter.capabilities.purchase ? 'unavailable' : 'idle' });
            } else if (adapter.capabilities.customerInfo) {
              unsubscribe = adapter.onCustomerInfo((info) => set({ customerInfo: info }));
              set({ customerInfo: await adapter.getCustomerInfo() });
              await logOutIfIdentified();
            }
          } catch (error) {
            set({ billingStatus: 'error' });
            emitError('entitlements.sync', error);
          }
          await get().refreshServer();
        })();
        return starting;
      },

      async setAppUserId(next) {
        if (next === appUserId || next === undefined) return;
        appUserId = next;
        // An answer still in flight is for the previous account: drop it.
        serverRequest += 1;
        set({ signedIn: typeof next === 'string', server: null, serverPhase: options.fetchServer ? 'loading' : 'not_wired' });
        const previous = identitySwitch;
        const sdkStep = (async () => {
          await previous;
          await get().start();
          if (next === null) await logOutIfIdentified();
          else if (adapter?.status === 'ready' && adapter.capabilities.customerInfo) {
            try {
              const info = await adapter.logIn(next);
              identifiedAs = next;
              // A newer switch has taken over; its own logIn sets the customer.
              if (appUserId === next) set({ customerInfo: info });
            } catch (error) {
              // identifiedAs keeps the old account, so billing stays blocked until a logIn succeeds.
              emitError('entitlements.sync', error);
            }
          }
        })();
        identitySwitch = sdkStep.catch(() => {});
        await sdkStep;
        if (appUserId === next) await get().refreshServer();
      },

      async refreshServer() {
        if (!options.fetchServer) return;
        const request = ++serverRequest;
        set({ serverPhase: 'loading' });
        const result = await options.fetchServer();
        if (request !== serverRequest) return;
        if (result.kind === 'ok') {
          // Belt and braces with the request counter: an answer for another
          // account than the one the app now follows never lands.
          if (appUserId !== undefined && result.check.userId !== appUserId) {
            set({ server: null, serverPhase: 'error' });
            return;
          }
          set({ server: result.check, serverPhase: 'ok', signedIn: signedIn() });
          if (get().purchasePhase === 'verifying' && get().access() === 'granted') set({ purchasePhase: 'confirmed' });
        }
        else if (result.kind === 'signed_out') set({ server: null, serverPhase: 'signed_out', signedIn: false });
        else if (result.kind === 'unavailable') {
          // 404: the endpoint is not deployed here yet. Locked and verifying, not a fault to report.
          set({ serverPhase: 'unavailable' });
          warnOnce('GET /payload-api/entitlements/me answered 404, so membership stays "verifying" until the endpoint is deployed');
        }
        else {
          // Keep the last good answer; a failed refresh is not a revocation.
          set({ serverPhase: 'error' });
          emitError('entitlements.sync', new BillingError(result.reason === 'network' ? 'network' : 'unknown', `entitlements ${result.reason}`));
        }
      },

      async loadOffering() {
        await get().start();
        if (!adapter || adapter.status !== 'ready' || !adapter.capabilities.purchase) {
          set({ offeringPhase: 'unavailable' });
          return;
        }
        set({ offeringPhase: 'loading' });
        try {
          const offering = await adapter.getOfferings();
          set({ offering, offeringPhase: offering && offering.packages.length > 0 ? 'ready' : 'unavailable' });
        } catch (error) {
          set({ offeringPhase: 'error' });
          emitError('purchase.revenuecat', error);
        }
      },

      async purchase(packageId) {
        // Every purchase belongs to a Better Auth account, so the server can match it (ADR 0014).
        if (!signedIn()) return;
        await get().start();
        if (!signedIn() || !adapter || get().purchasePhase === 'purchasing' || get().purchasePhase === 'confirming') return;
        if (!(await ensureIdentified())) return set({ purchasePhase: 'failed', purchaseError: 'network' });
        set({ purchasePhase: 'purchasing', purchaseError: null });
        const checkoutStore = analyticsStore(surface());
        const placement = get().paywallContext?.source;
        if (checkoutStore !== null) {
          emitEvent('subscription_checkout_started', { plan_id: plan.entitlementId, store: checkoutStore, ...(placement ? { placement } : {}) });
        }
        try {
          const outcome = await adapter.purchasePackage(packageId);
          if (outcome.kind === 'cancelled') return set({ purchasePhase: 'cancelled' });
          if (outcome.kind === 'pending') return set({ purchasePhase: 'pending' });
          set({ customerInfo: outcome.customerInfo, purchasePhase: 'confirming' });
          await syncAfterPurchase();
        } catch (error) {
          set({ purchasePhase: 'failed', purchaseError: codeOf(error) });
          emitError('purchase.revenuecat', error);
        }
      },

      async restore() {
        if (!signedIn()) return;
        await get().start();
        if (!signedIn() || !adapter) return;
        if (!(await ensureIdentified())) return set({ restorePhase: 'failed', restoreError: 'network' });
        set({ restorePhase: 'restoring', restoreError: null });
        try {
          const info = await adapter.restore();
          set({ customerInfo: info });
          await get().refreshServer();
          const active = get().view().active;
          set({ restorePhase: active ? 'restored' : 'nothing_found' });
        } catch (error) {
          set({ restorePhase: 'failed', restoreError: codeOf(error) });
          emitError('purchase.revenuecat', error);
        }
      },

      async presentPaywall(context) {
        set({ paywallContext: context });
        // Signed out: the plans screen, which asks for sign-in before any purchase.
        if (!signedIn()) return false;
        await get().start();
        if (!signedIn() || !adapter || adapter.status !== 'ready' || !adapter.capabilities.paywall) return false;
        if (!(await ensureIdentified())) return false;
        get().reportPaywallViewed(context.source);
        try {
          const outcome = await adapter.presentPaywall();
          if (outcome === 'not_presented' || outcome === 'error') return false;
          if (outcome === 'purchased' || outcome === 'restored') {
            set({ customerInfo: await adapter.getCustomerInfo() });
            await syncAfterPurchase();
          }
          return true;
        } catch (error) {
          emitError('purchase.revenuecat', error);
          return false;
        }
      },

      setPaywallContext(context) {
        set({ paywallContext: context });
      },

      reportFeatureSelected(featureId) {
        // `gated`: the feature did not open for this person (only the server grants once it is wired).
        emitEvent('premium_feature_selected', { feature: featureId, gated: get().access() !== 'granted' });
      },

      reportPaywallViewed(source) {
        emitEvent('paywall_viewed', { placement: source });
      },

      async manage() {
        await get().start();
        if (!adapter || adapter.status !== 'ready') return { kind: 'none' };
        // Customer Center where the surface has it; if it cannot open, the store's page below.
        if (adapter.capabilities.customerCenter) {
          let shown = false;
          try {
            await adapter.presentCustomerCenter();
            shown = true;
          } catch (error) {
            emitError('purchase.revenuecat', error);
          }
          if (shown) {
            try {
              set({ customerInfo: await adapter.getCustomerInfo() });
            } catch (error) {
              emitError('entitlements.sync', error);
            }
            await get().refreshServer();
            return { kind: 'customer_center' };
          }
        }
        try {
          const url = await adapter.manageSubscriptionUrl();
          return url ? { kind: 'url', url } : { kind: 'none' };
        } catch (error) {
          emitError('purchase.revenuecat', error);
          return { kind: 'none' };
        }
      },

      resetPurchase() {
        set({ purchasePhase: 'idle', purchaseError: null, restorePhase: 'idle', restoreError: null });
      },

      view(entitlementId = plan.entitlementId, now) {
        const { server, customerInfo } = get();
        return chooseEntitlementView({ entitlementId, server, customerInfo, now });
      },

      access(entitlementId = plan.entitlementId, now) {
        return accessFor({ view: get().view(entitlementId, now), serverPhase: get().serverPhase });
      },

      dispose() {
        unsubscribe?.();
        unsubscribe = null;
      },
    };
  });
  return store;
}
