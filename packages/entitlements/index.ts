// @acme/entitlements: what the customer may use, and who decides (docs/adr/0014).
// The server's answer (GET /payload-api/entitlements/me) is authoritative; the
// RevenueCat SDK's CustomerInfo is an optimistic hint while it loads. React
// bindings live at `@acme/entitlements/react`.
export {
  ENTITLEMENT_STATES,
  ENTITLEMENT_STORES,
  ENTITLEMENTS_ME_PATH,
  parseEntitlementCheck,
  type EntitlementCheck,
  type EntitlementEnvironment,
  type EntitlementState,
  type EntitlementStore,
  type ServerEntitlement,
} from './src/contract.ts';
export { fetchServerEntitlement, type FetchServerEntitlementOptions, type ServerEntitlementResult } from './src/server-client.ts';
export { NO_ENTITLEMENT, accessFor, chooseEntitlementView, resolveEntitlementState, viewFromServer, type EntitlementAccess, type EntitlementView } from './src/state.ts';
export {
  createEntitlementsStore,
  type CreateEntitlementsStoreOptions,
  type EntitlementsActions,
  type EntitlementsCallbacks,
  type EntitlementsErrorDomain,
  type EntitlementsEventName,
  type EntitlementsEventProps,
  type EntitlementsState,
  type EntitlementsStore,
  type ManageOutcome,
  type OfferingPhase,
  type PaywallContext,
  type PurchasePhase,
  type RestorePhase,
  type ServerPhase,
} from './src/store.ts';

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeEntitlements } from './__treeshake-probe.ts';
