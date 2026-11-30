'use client';
// Out of the React Compiler: it renders a few times per visit and the iOS
// bundle is at its budget (docs/perf/budgets.json, ADR 0014).
'use no memo';
import { createContext, use, useSyncExternalStore, type ReactNode } from 'react';
import { fetchServerEntitlement, type EntitlementsCallbacks, type ServerEntitlementResult } from '@acme/entitlements';
import { EntitlementsProvider } from '@acme/entitlements/provider';
import { captureDomainError } from '@acme/observability';
import { entitlementsTransport } from '../account/auth-client';
import { billingIdentity } from '../account/billing-identity.ts';

const SignInContext = createContext<(() => void) | null>(null);

/** The sign-in entry the auth workstream provides; null until it exists. */
export function useMembershipSignIn(): (() => void) | null {
  return use(SignInContext);
}

export interface MembershipProviderProps extends EntitlementsCallbacks {
  readonly children: ReactNode;
  /**
   * Better Auth user id, as an opaque string. Defaults to the signed-in user
   * the session effects confirm (account/billing-identity.ts): null once a
   * read confirmed nobody is signed in, undefined until then.
   */
  readonly appUserId?: string | null;
  /**
   * The server check, GET /payload-api/entitlements/me, with the auth
   * client's transport: the session cookie on web, the bearer header on
   * native. Until that endpoint is deployed it answers 404: the store keeps
   * the SDK hint as "verifying" without opening any feature
   * (packages/entitlements/src/state.ts, `accessFor`), warns once in
   * development and reports nothing to Sentry. 5xx, network failures and
   * malformed bodies are reported as `entitlements.sync`.
   */
  readonly fetchServer?: () => Promise<ServerEntitlementResult>;
  /** Opens sign-in; the plans screen offers it before purchase when present. */
  readonly onRequestSignIn?: () => void;
}

/**
 * Membership state for both apps. Billing does not start here: the first
 * membership screen or PremiumGate that reads it starts the SDK.
 */
export function MembershipProvider({ children, appUserId, fetchServer = fetchAccountEntitlement, onRequestSignIn, onEvent, onError = reportError, warn = devWarn }: MembershipProviderProps) {
  const signedInUser = useSyncExternalStore(billingIdentity.subscribe, billingIdentity.get, serverIdentity);
  return (
    <EntitlementsProvider appUserId={appUserId === undefined ? signedInUser : appUserId} fetchServer={fetchServer} onEvent={onEvent} onError={onError} warn={warn}>
      <SignInContext value={onRequestSignIn ?? null}>{children}</SignInContext>
    </EntitlementsProvider>
  );
}

// On the server nobody is known yet: undefined, so nothing is logged out.
const serverIdentity = (): undefined => undefined;

/** Billing and sync errors go to Sentry under their domain; the store has already stripped SDK detail. */
const reportError = (domain: 'purchase.revenuecat' | 'entitlements.sync', error: Error): void => captureDomainError(domain, error);

const devWarn = (message: string): void => {
  if (process.env.NODE_ENV !== 'production') console.warn(`[membership] ${message}`);
};

function fetchAccountEntitlement(): Promise<ServerEntitlementResult> {
  return fetchServerEntitlement(entitlementsTransport());
}
