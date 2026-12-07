/**
 * Account and sign-in copy. W5 moves these objects into Payload globals
 * (`account`, `sign-in`, `sign-up`, `verify-email`, `forgot-password`,
 * `reset-password`, the slugs in navigation/registry.ts); until then this
 * file is the only place these strings live. Copy deck: docs/design/COPY.md,
 * "Account and sign-in".
 *
 * Voice: plain, specific, unhurried. Sentence case. No urgency, no
 * exclamation marks. An error says what happened and what to do next.
 */

export const accountCopy = {
  title: 'Account',
  linksHeading: 'Account preferences',
  ordersHeading: 'Orders and delivery',
  ordersRowNote: 'Find receipts and open your order history.',
  trackingRowNote: 'Check the status of pieces on their way.',
  returnsRowNote: 'See eligible orders and start a return.',
  settingsHeading: 'Account settings',

  /** Signed out: the account tab is the sign-in chooser. */
  signedOutHeading: 'Sign in to ATELIER',
  signedOutBody: 'Your account keeps your orders, delivery addresses and saved rooms. Anything in your bag comes with you when you sign in.',
  passkey: 'Sign in with a passkey',
  apple: 'Sign in with Apple',
  google: 'Sign in with Google',
  email: 'Sign in with email',
  noAccount: 'New to ATELIER?',
  createAccount: 'Create an account',
  /** Shown when the social round trip came back with `?error=`. */
  providerFailed: 'That sign-in did not finish. Try again, or use another way to sign in.',

  /** Loading and failure while the session is read. */
  loading: 'Checking your account',
  sessionFailedTitle: 'We could not reach your account',
  sessionFailedBody: 'Check your connection, then try again. Your bag is safe on this device.',
  retry: 'Try again',

  /** Signed in. */
  signedInHeading: (name: string) => (name.trim() === '' ? 'Your account' : `Hello, ${name.trim()}`),
  signedInAs: 'Signed in as',
  verifiedLabel: 'Email confirmed',
  unverifiedTitle: 'Confirm your email address',
  unverifiedBody: (email: string) => `We sent a link to ${email}. Open it to confirm the address; until then we cannot send order updates there.`,
  resendVerification: 'Send the link again',
  resent: 'Sent. The link works for one hour.',
  verifiedBanner: 'Your email address is confirmed.',

  passkeysHeading: 'Passkeys',
  passkeysBody: 'A passkey signs you in with Face ID, Touch ID, your fingerprint or your device PIN. There is no password to remember.',
  passkeysNone: 'No passkey on this account yet.',
  passkeysCount: (n: number) => (n === 1 ? '1 passkey on this account.' : `${n} passkeys on this account.`),
  passkeysUnreadable: 'We could not load your passkeys just now.',
  addPasskey: 'Add a passkey',
  passkeyAdded: 'Passkey added. Next time, sign in with it.',
  passkeyUnsupported: 'This device cannot make passkeys for ATELIER yet. You can add one from the website.',

  signOut: 'Sign out',
  signOutBody: 'Signing out empties the bag on this device. Your account keeps a copy.',
  signingOut: 'Signing out',

  /** The row that opens Analytics and privacy (same words as its registry label and screen title). Works signed in or out. */
  privacyRow: 'Analytics and privacy',
  privacyRowNote: 'Choose whether usage data is shared, and see what it covers.',
} as const;

export const signInCopy = {
  title: 'Sign in',
  heading: 'Sign in with email',
  emailLabel: 'Email address',
  passwordLabel: 'Password',
  submit: 'Sign in',
  submitting: 'Signing in',
  forgot: 'Forgot your password?',
  noAccount: 'No account yet?',
  createAccount: 'Create one',
  otherWays: 'Other ways to sign in',
} as const;

export const signUpCopy = {
  title: 'Create an account',
  heading: 'Your details',
  body: 'We will send a link to confirm your email address.',
  nameLabel: 'Your name',
  nameHint: 'How we address you on orders and in the showroom.',
  emailLabel: 'Email address',
  passwordLabel: 'Password',
  passwordHint: (min: number) => `At least ${min} characters. A short sentence works well.`,
  submit: 'Create account',
  submitting: 'Creating your account',
  haveAccount: 'Already have an account?',
  signIn: 'Sign in',
} as const;

export const verifyEmailCopy = {
  title: 'Check your email',
  heading: 'One more step',
  body: (email: string) => `We sent a link to ${email}. Open it on this device or any other to confirm your address, then sign in.`,
  bodyNoEmail: 'We sent you a link. Open it on this device or any other to confirm your address, then sign in.',
  resend: 'Send the link again',
  resent: 'Sent. The link works for one hour.',
  signIn: 'Go to sign in',
  wrongAddress: 'Wrong address? Create the account again with the right one.',
} as const;

export const forgotPasswordCopy = {
  title: 'Reset password',
  heading: 'Reset your password',
  body: 'Enter the email address on your account and we will send a link to choose a new password.',
  emailLabel: 'Email address',
  submit: 'Send the link',
  submitting: 'Sending',
  sentHeading: 'Check your email',
  sentBody: (email: string) => `If ${email} has an ATELIER account, a reset link is on its way. It works for one hour.`,
  backToSignIn: 'Back to sign in',
} as const;

export const resetPasswordCopy = {
  title: 'New password',
  heading: 'Choose a new password',
  passwordLabel: 'New password',
  passwordHint: (min: number) => `At least ${min} characters.`,
  confirmLabel: 'Type it again',
  mismatch: 'The two passwords are different.',
  submit: 'Save new password',
  submitting: 'Saving',
  doneHeading: 'Password changed',
  doneBody: 'Sign in with your new password. Other devices stay signed out until they sign in again.',
  signIn: 'Sign in',
  missingToken: 'This page needs the link from your reset email. Ask for a new one.',
  requestAgain: 'Send a new link',
} as const;

/** Field checks that run before anything is sent. */
export const fieldCopy = {
  emailRequired: 'Enter your email address.',
  emailShape: 'That email address is missing something. Check for the @ and the part after it.',
  passwordRequired: 'Enter your password.',
  passwordShort: (min: number) => `Use at least ${min} characters.`,
  passwordLong: 'Use 128 characters or fewer.',
  nameRequired: 'Enter your name.',
} as const;

/**
 * What a failed call says, by Better Auth error code. Sign-in failures never
 * say whether the address has an account (account enumeration).
 */
export const authErrorCopy: Readonly<Record<string, string>> = {
  INVALID_EMAIL_OR_PASSWORD: 'That email and password do not match. Check both, or reset your password.',
  EMAIL_NOT_VERIFIED: 'Confirm your email address first. The link is in your inbox, and you can send it again.',
  USER_ALREADY_EXISTS: 'That address already has an account. Sign in, or reset the password.',
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'That address already has an account. Sign in, or reset the password.',
  PASSWORD_TOO_SHORT: 'That password is too short.',
  PASSWORD_TOO_LONG: 'That password is too long.',
  INVALID_TOKEN: 'This link has expired or was already used. Ask for a new one.',
  TOO_MANY_REQUESTS: 'Too many tries in a row. Wait a minute, then try again.',
  NETWORK: 'We could not reach ATELIER. Check your connection, then try again.',
  PASSKEY_NOT_FOUND: 'This device has no passkey for ATELIER. Sign in another way, then add one.',
  CHALLENGE_NOT_FOUND: 'The passkey request timed out. Try again.',
  AUTHENTICATION_FAILED: 'The passkey did not match. Try again, or sign in another way.',
  ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED: 'This device already has a passkey for your account.',
  PREVIOUSLY_REGISTERED: 'This device already has a passkey for your account.',
  UNKNOWN: 'Something went wrong on our side. Try again in a moment.',
};

const GENERIC = 'Something went wrong on our side. Try again in a moment.';

/** The message for a failed call. Unlisted codes get the generic line; any 429 reads as rate limited. */
export function authErrorMessage(error: { readonly code: string; readonly status: number }): string {
  if (error.status === 429) return authErrorCopy.TOO_MANY_REQUESTS ?? GENERIC;
  return authErrorCopy[error.code] ?? GENERIC;
}
