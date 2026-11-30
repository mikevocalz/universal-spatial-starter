import { createContext } from 'react';
import type { BillingAdapter, PlanConfig } from '@acme/billing';
import type { ServerEntitlementResult } from './server-client.ts';
import type { EntitlementsCallbacks, EntitlementsStore } from './store.ts';

/** What the provider knows before any screen reads membership. */
export interface EntitlementsHostOptions extends EntitlementsCallbacks {
  readonly fetchServer?: () => Promise<ServerEntitlementResult>;
  readonly plan?: PlanConfig;
  readonly createAdapter?: () => Promise<BillingAdapter>;
}

/**
 * The provider's whole context value. The store is created by the first hook
 * that reads it (hooks.ts passes the factory in), so the provider mounted on
 * every route carries no store, zustand or billing code; only membership
 * screens and PremiumGate do.
 */
export class EntitlementsHost {
  readonly options: EntitlementsHostOptions;
  private appUserId: string | null | undefined;
  private store: EntitlementsStore | null = null;

  constructor(options: EntitlementsHostOptions, appUserId: string | null | undefined) {
    this.options = options;
    this.appUserId = appUserId;
  }

  storeOr(create: (options: EntitlementsHostOptions, appUserId: string | null | undefined) => EntitlementsStore): EntitlementsStore {
    this.store ??= create(this.options, this.appUserId);
    return this.store;
  }

  setAppUserId(appUserId: string | null | undefined): void {
    this.appUserId = appUserId;
    void this.store?.getState().setAppUserId(appUserId);
  }

  dispose(): void {
    this.store?.getState().dispose();
  }
}

export const EntitlementsContext = createContext<EntitlementsHost | null>(null);
