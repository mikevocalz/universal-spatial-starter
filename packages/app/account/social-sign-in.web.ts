'use client';
import { auth } from './auth-client.web';
import type { SocialSignInOptions, SocialSignInOutcome, SocialSignInProvider } from './social-sign-in.types';

/** Offer only the redirect flows the web server has credentials for. */
export function isSocialProviderSupported(provider: SocialSignInProvider): boolean {
  return provider === 'apple' ? process.env.NEXT_PUBLIC_AUTH_APPLE_ENABLED === 'true'
    : process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED === 'true';
}

/**
 * Web: Better Auth sends the browser to Apple or Google and back to
 * `returnURL` (or `errorURL` with `?error=<code>`). The client follows the
 * redirect itself, so a resolved `ok` means the page is leaving.
 */
export async function startSocialSignIn(provider: SocialSignInProvider, { returnURL, errorURL }: SocialSignInOptions): Promise<SocialSignInOutcome> {
  const result = await auth().signIn({ method: 'social', provider, callbackURL: returnURL, errorCallbackURL: errorURL });
  return result.ok ? { kind: 'redirecting' } : { kind: 'failed', error: result.error };
}
