/** Social providers the server enables (spec §W4: passkey, Apple, Google, email). */
export type SocialProvider = 'apple' | 'google';

/**
 * One sign-in attempt, by method. Passed to `signIn` on the object returned
 * by `createAuth`.
 */
export type SignInRequest =
  | { method: 'email'; email: string; password: string; rememberMe?: boolean }
  | { method: 'passkey' }
  | {
      /** Web: Better Auth sends the browser to the provider and back. */
      method: 'social';
      provider: SocialProvider;
      /** Absolute URL to land on after the provider redirects back. */
      callbackURL: string;
      /** Absolute URL the server redirects to with `?error=<code>` on failure. */
      errorCallbackURL?: string;
    }
  | {
      /** Native: a token from the system sheet, verified by the server (no redirect). */
      method: 'id-token';
      provider: SocialProvider;
      token: string;
      /** The raw nonce the token was requested with. */
      nonce?: string;
      accessToken?: string;
      /** Apple sends the name only on the first authorization. */
      name?: { firstName?: string; lastName?: string };
    };
