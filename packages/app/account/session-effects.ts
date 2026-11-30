'use client';
import { useEffect } from 'react';
import { analytics } from '@acme/analytics/client';
import { setObservabilityUser } from '@acme/observability';
import { auth } from './auth-client';
import { billingIdentity } from './billing-identity.ts';
import { posthogIdentity, revenueCatIdentity, sentryIdentity } from './identity-sinks.ts';
import { createIdentityRelay, identityFromSession, type IdentitySink } from './session-identity.ts';
import { useGuestBagMergeOnSignIn } from './use-guest-bag-merge';

/** Every provider that follows the signed-in user. Add a provider's sink here. */
const IDENTITY_SINKS: readonly IdentitySink[] = [
  sentryIdentity(setObservabilityUser),
  posthogIdentity(analytics),
  revenueCatIdentity(billingIdentity.set),
];

const relay = createIdentityRelay(IDENTITY_SINKS);

/** Tells every identity sink about each confirmed sign-in and sign-out. */
export function useSessionIdentity(): void {
  const session = auth().useSession();
  const userId = identityFromSession(session);
  useEffect(() => relay.publish(userId), [userId]);
}

/**
 * Everything that follows the session, as one element the shell mounts once:
 * the guest bag merge and the provider identities. On web it loads from its
 * own chunk on the client only, so no route's first load pays for the auth
 * client and the server render never reads the session.
 */
export function SessionEffects(): null {
  useGuestBagMergeOnSignIn();
  useSessionIdentity();
  return null;
}
