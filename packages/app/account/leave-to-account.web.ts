'use client';
import { useCallback } from 'react';
import { useRouter } from 'solito/navigation';
import { AUTH_SCREENS } from '@acme/auth';

/** Web: replace the URL, so Back does not return to a sign-in form. */
export function useLeaveToAccount(): () => void {
  const router = useRouter();
  return useCallback(() => {
    const from = new URLSearchParams(window.location.search).get('from');
    const room = /^room-(new|[0-9]+)$/.exec(from ?? '')?.[1];
    const target = room ? `/spaces/${room}` : from === 'studio-plans' ? '/account/membership/plans' : from === 'membership' ? '/account/membership' : AUTH_SCREENS.account;
    router.replace(target);
  }, [router]);
}
