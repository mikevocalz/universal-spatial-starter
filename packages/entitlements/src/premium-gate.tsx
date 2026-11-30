'use client';
import type { ReactNode } from 'react';
import { useEntitlementAccess, useEntitlementsStore } from './hooks.ts';
import type { EntitlementView } from './state.ts';

export interface PremiumGateLockedProps {
  readonly view: EntitlementView;
  /** The SDK reports access the server has not confirmed yet: say "checking", not "upgrade". */
  readonly verifying: boolean;
  /** Opens the paywall for this feature: native RevenueCat paywall, else the plans screen. */
  readonly openPaywall: () => void;
}

export interface PremiumGateProps {
  readonly entitlement: string;
  /** Plan feature id the gate guards, e.g. `hires-export`. Sent with the paywall context. */
  readonly feature: string;
  readonly children: ReactNode;
  /** What to show without access. Leave out to render nothing. */
  readonly locked?: (props: PremiumGateLockedProps) => ReactNode;
  /** Shown while neither the server nor the SDK has answered. Defaults to `locked`. */
  readonly pending?: ReactNode;
  /**
   * Routes to the in-app plans screen. Called when the surface has no native
   * paywall (web, Quest, PICO) or the native paywall did not open.
   */
  readonly onOpenPlans: () => void;
}

/**
 * Hides a Studio+ design tool from customers without the entitlement. A UI
 * convenience only: the API behind the tool checks the entitlement itself
 * (`requireEntitlement`), so a bypassed gate unlocks nothing.
 *
 * Never wrap commerce in it: buying furniture, the bag, checkout and
 * consultations stay open to everyone. Feature flags do not feed it either;
 * a flag can hide a tool from everyone, but cannot grant it.
 */
export function PremiumGate({ entitlement, feature, children, locked, pending, onOpenPlans }: PremiumGateProps) {
  const store = useEntitlementsStore();
  const { view, access } = useEntitlementAccess(entitlement);
  // Opens on the server's answer only (state.ts, `accessFor`): an SDK hint
  // with a failed or missing server check stays shut, as `verifying`.
  if (access === 'granted') return children;

  const openPaywall = () => {
    const state = store.getState();
    state.reportFeatureSelected(feature);
    void state.presentPaywall({ featureId: feature, source: 'premium_gate' }).then((presented) => {
      if (!presented) onOpenPlans();
    });
  };

  if (access === 'pending' && pending !== undefined) return pending;
  return locked ? locked({ view, verifying: access === 'verifying', openPaywall }) : null;
}
