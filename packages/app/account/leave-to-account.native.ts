import { router } from 'expo-router';
import { AUTH_SCREENS } from '@acme/auth';

/**
 * Native: back to the Account stack's root, however deep the sign-in screens
 * went (Account, then "Check your email", then "Go to sign in"). `back()`
 * would land on the screen before sign-in instead.
 */
const leave = () => router.dismissTo(AUTH_SCREENS.account);

export function useLeaveToAccount(): () => void {
  return leave;
}
