'use client';
import { Platform } from 'react-native';
import { createCommerceSession, type CommerceSession } from '@acme/auth';
import { auth, authOrigin } from '../account/auth-client';
import { atelierDemo } from './demo-mode';
import { commerceConfig } from './commerce-env';

let session: CommerceSession | null = null;

/**
 * The signed-in person's Medusa session (packages/auth, M2). Loaded only once
 * someone signs in, so a guest's bundle never carries the auth client for it.
 */
export function commerceSession(): CommerceSession {
  if (session) return session;
  const { baseUrl, publishableKey } = commerceConfig();
  const active = createCommerceSession({
    medusaURL: baseUrl,
    publishableKey,
    payloadURL: authOrigin(),
    auth: auth(),
    // Web sends the first-party Better Auth cookie; native sends the bearer token in sessionHeaders.
    credentials: Platform.OS === 'web' ? 'include' : 'omit',
  });
  // Demo carts never sign in to Medusa. Reauthenticate each account-settings request.
  if (!atelierDemo) session = active;
  return active;
}

export async function customerToken(): Promise<string | null> {
  const token = await commerceSession().token();
  return token.ok ? token.data : null;
}
