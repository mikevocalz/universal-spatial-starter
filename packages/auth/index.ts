// @acme/auth: the one auth client web and native share (docs/AUTH-CONTRACT.md).
export { AuthError } from './src/AuthError.ts';
export type { AuthDataResult, AuthResult } from './src/AuthResult.ts';
export { createAuth } from './src/createAuth.ts';
export { createCommerceSession } from './src/commerce.ts';
export type { BusinessInvoice, BusinessPaymentTerms, BusinessPurchases, BusinessQuote, CommerceCart, CommerceFailure, CommerceResult, CommerceSession, CommerceSessionOptions, NotificationPreferenceChange, NotificationPreferences, Rewards, RewardsEntry } from './src/commerce.ts';
export type { Auth, CreateAuthOptions, SessionTokenStore, SessionUser } from './src/createAuth.ts';
export type { PasskeyAuthenticator, PasskeySummary } from './src/passkey.ts';
export {
  APP_ORIGIN,
  APP_SCHEME,
  AUTH_BASE_PATH,
  AUTH_SCREENS,
  NATIVE_TOKEN_KEY,
  PAYLOAD_API_PATH,
  appURL,
} from './src/paths.ts';
export { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, isPlausibleEmail, passwordProblem, type PasswordProblem } from './src/policy.ts';
export type { SignInRequest, SocialProvider } from './src/SignInRequest.ts';
export type { SignUpRequest } from './src/SignUpRequest.ts';
export { toAuthResult } from './src/toAuthResult.ts';
