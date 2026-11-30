/**
 * Deep links the app receives before Expo Router matches them. Google's
 * sign-in returns to `dev.spatialstarter.app:/oauthredirect`; expo-auth-session
 * reads that redirect from the browser session, but on Android the same
 * intent also reaches the router, which has no such screen. Send it to the
 * Account stack, where the sign-in started.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return path.includes('oauthredirect') ? '/account' : path;
}
