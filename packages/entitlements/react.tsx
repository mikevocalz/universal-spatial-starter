// @acme/entitlements/react: the provider, hooks and PremiumGate.
export { EntitlementsProvider, type EntitlementsProviderProps } from './src/provider.tsx';
export { useEntitlement, useEntitlementAccess, useMembership, useEntitlementsStore } from './src/hooks.ts';
export { PremiumGate, type PremiumGateProps, type PremiumGateLockedProps } from './src/premium-gate.tsx';
