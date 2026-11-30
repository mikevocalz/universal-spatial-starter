'use client';
import { use, useEffect } from 'react';
import { useStore } from 'zustand';
import { EntitlementsContext, type EntitlementsHostOptions } from './context.ts';
import { accessFor, chooseEntitlementView, type EntitlementAccess, type EntitlementView } from './state.ts';
import { createEntitlementsStore, type EntitlementsActions, type EntitlementsState, type EntitlementsStore } from './store.ts';

/** Creates the provider's store on first read. Creating it starts nothing: `start()` does. */
const createStore = ({ plan, createAdapter, ...callbacks }: EntitlementsHostOptions, appUserId: string | null | undefined): EntitlementsStore =>
  createEntitlementsStore({
    ...callbacks,
    plan,
    appUserId,
    // The factory and its key policy load with the first membership screen, not with every route.
    createAdapter: createAdapter ?? (() => import('@acme/billing/adapter').then((m) => m.createBillingAdapter(plan ? { plan } : {}))),
  });

export function useEntitlementsStore(): EntitlementsStore {
  const host = use(EntitlementsContext);
  if (!host) throw new Error('useEntitlement and PremiumGate need an <EntitlementsProvider> above them');
  return host.storeOr(createStore);
}

/** Reads one slice of membership state; starts billing on first use. */
export function useMembership<T>(selector: (state: EntitlementsState & EntitlementsActions) => T): T {
  const store = useEntitlementsStore();
  useEffect(() => {
    void store.getState().start();
  }, [store]);
  return useStore(store, selector);
}

/**
 * The current view of one entitlement: the server's answer when there is one,
 * otherwise the RevenueCat SDK's hint. Advisory only: the backend enforces.
 */
export function useEntitlement(entitlementId: string): EntitlementView {
  const server = useMembership((s) => s.server);
  const customerInfo = useMembership((s) => s.customerInfo);
  return chooseEntitlementView({ entitlementId, server, customerInfo });
}

/**
 * The view plus whether the feature opens. `verifying` keeps the SDK hint on
 * screen without opening anything until the server confirms it.
 */
export function useEntitlementAccess(entitlementId: string): { readonly view: EntitlementView; readonly access: EntitlementAccess } {
  const view = useEntitlement(entitlementId);
  const serverPhase = useMembership((s) => s.serverPhase);
  return { view, access: accessFor({ view, serverPhase }) };
}
