import { router, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { AUTH_SCREENS } from '@acme/auth';

/**
 * Native: back to the Account stack's root, however deep the sign-in screens
 * went (Account, then "Check your email", then "Go to sign in"). `back()`
 * would land on the screen before sign-in instead.
 */
export function useLeaveToAccount(): () => void {
  const { from } = useLocalSearchParams<{ from?: string }>();
  return useCallback(() => {
    const room = /^room-(new|[0-9]+)$/.exec(from ?? '')?.[1];
    if (room) router.replace({ pathname: '/spaces/[id]', params: { id: room } });
    else if (from === 'studio-plans') router.replace('/account/membership/plans');
    else if (from === 'membership') router.replace('/account/membership');
    else router.dismissTo(AUTH_SCREENS.account);
  }, [from]);
}
