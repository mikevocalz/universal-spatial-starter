'use client';
import { useCallback } from 'react';
import { useRouter } from 'solito/navigation';
import { AUTH_SCREENS } from '@acme/auth';

/** Web: replace the URL, so Back does not return to a sign-in form. */
export function useLeaveToAccount(): () => void {
  const router = useRouter();
  return useCallback(() => router.replace(AUTH_SCREENS.account), [router]);
}
