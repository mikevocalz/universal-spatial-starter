'use client';
// Out of the React Compiler: it renders a few times per visit and the iOS
// bundle is at its budget (docs/perf/budgets.json, ADR 0014).
'use no memo';
import { useEffect, useState, type ReactNode } from 'react';
import { EntitlementsContext, EntitlementsHost, type EntitlementsHostOptions } from './context.ts';

export interface EntitlementsProviderProps extends EntitlementsHostOptions {
  readonly children: ReactNode;
  /**
   * Canonical account id (the Better Auth user id) as an opaque string; null
   * once a read confirmed nobody is signed in (RevenueCat then uses an
   * anonymous id); undefined while the session is not known yet.
   */
  readonly appUserId: string | null | undefined;
}

/**
 * Holds membership state for the tree. It is mounted on every route, so it
 * only keeps a slot: the store, zustand and the billing factory load with the
 * first membership screen or PremiumGate (`useMembership`), and billing starts
 * there too, so the RevenueCat SDK stays off the startup path. Options are
 * read once, when that first reader creates the store.
 */
export function EntitlementsProvider({ children, appUserId, fetchServer, plan, createAdapter, onEvent, onError, warn }: EntitlementsProviderProps) {
  const [host] = useState(() => new EntitlementsHost({ fetchServer, plan, createAdapter, onEvent, onError, warn }, appUserId));

  useEffect(() => host.setAppUserId(appUserId), [host, appUserId]);

  useEffect(() => () => host.dispose(), [host]);

  return <EntitlementsContext value={host}>{children}</EntitlementsContext>;
}
