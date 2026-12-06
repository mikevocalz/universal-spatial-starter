'use client';
import { webReturnPath } from './room-return';
import { useCallback } from 'react';
import { useRouter } from 'solito/navigation';

/** Web: replace the URL, so Back does not return to a sign-in form. */
export function useLeaveToAccount(): () => void {
  const router = useRouter();
  return useCallback(() => {
    const from = new URLSearchParams(window.location.search).get('from');
    router.replace(webReturnPath(from));
  }, [router]);
}
