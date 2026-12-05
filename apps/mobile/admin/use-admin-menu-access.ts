import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { auth, payloadTransport } from '@acme/app/account/auth-client';

export function useAdminMenuAccess(open: boolean): boolean {
  const { user, isPending, error } = auth().useSession();
  const [active, setActive] = useState(() => AppState.currentState === 'active');
  const id = open && active && !isPending && !error ? user?.id : undefined;
  const [verified, setVerified] = useState<string>();
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      setVerified(undefined);
      setActive(state === 'active');
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    setVerified(undefined);
    if (!id) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    void (async () => {
      try {
        const transport = payloadTransport();
        const headers = await transport.headers?.();
        if (controller.signal.aborted) return;
        const response = await fetch(new URL('/payload-api/admin-workspace/access', transport.baseUrl).toString(), {
          headers, credentials: transport.credentials,
          method: 'GET', redirect: 'error', cache: 'no-store', signal: controller.signal,
        });
        const result = response.ok ? await response.json() as { principalId?: unknown } | null : null;
        if (!controller.signal.aborted && result?.principalId === id) setVerified(id);
      } catch {
        // No admin entry on an unavailable, rejected, or interrupted probe.
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      clearTimeout(timeout);
      controller.abort();
      setVerified(undefined);
    };
  }, [id]);
  return id !== undefined && verified === id;
}
