'use client';

import { useEffect, useState } from 'react';
import { Link } from 'solito/link';
import { FOCUS_RING } from '@acme/ui/control-look';
import { auth, payloadTransport } from '../account/auth-client';

export default function WebAdminEntry({ href, mobile = false }: { href: string; mobile?: boolean }) {
  const { user, isPending, error } = auth().useSession();
  const [visible, setVisible] = useState(false);
  const [verified, setVerified] = useState<string>();
  const id = visible && !isPending && !error ? user?.id : undefined;
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 768px)');
    const reconsider = () => {
      setVerified(undefined);
      setVisible(document.visibilityState === 'visible' && desktop.matches !== mobile);
    };
    reconsider();
    desktop.addEventListener('change', reconsider);
    document.addEventListener('visibilitychange', reconsider);
    return () => {
      desktop.removeEventListener('change', reconsider);
      document.removeEventListener('visibilitychange', reconsider);
    };
  }, [mobile]);

  const [principal, setPrincipal] = useState(id);
  if (principal !== id) {
    setPrincipal(id);
    setVerified(undefined);
  }

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    void (async () => {
      try {
        const transport = payloadTransport();
        const response = await fetch(new URL('/payload-api/admin-workspace/access', transport.baseUrl).toString(), {
          credentials: transport.credentials, method: 'GET', redirect: 'error', cache: 'no-store', signal: controller.signal,
        });
        const body = response.ok ? await response.json() as { principalId?: unknown } | null : null;
        if (!controller.signal.aborted && body?.principalId === id) setVerified(id);
      } catch {
        // Fail closed, including when the workspace endpoint is not enabled.
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [id]);

  if (!id || verified !== id) return null;
  return <Link href={href} prefetch={false} aria-label="Open Atelier Admin" className={`flex min-h-11 items-center font-sans text-sm font-semibold text-text ${FOCUS_RING}`}>Admin</Link>;
}
