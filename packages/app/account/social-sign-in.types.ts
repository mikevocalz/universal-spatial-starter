import type { AuthError, SocialProvider } from '@acme/auth';

export type SocialSignInProvider = SocialProvider;

/**
 * How a social attempt ended. `redirecting` is web only: the page is leaving
 * for the provider and the account screen finishes on return. `cancelled`
 * shows nothing: the person closed the sheet. `failed` without an error is a
 * provider-side failure; with one, the server answered.
 */
export type SocialSignInOutcome =
  | { kind: 'signed_in' }
  | { kind: 'redirecting' }
  | { kind: 'cancelled' }
  | { kind: 'failed'; error?: AuthError };

export interface SocialSignInOptions {
  /** Web: absolute URLs the provider round trip returns to. Ignored on native. */
  returnURL: string;
  errorURL: string;
}
