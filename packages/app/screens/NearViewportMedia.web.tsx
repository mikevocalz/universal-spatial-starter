'use client';

import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { View } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';

/** Reserve the image's aspect ratio, but don't fetch a full scene alongside the lead. */
export function NearViewportMedia({ children, className }: { children: ReactNode; className: string }) {
  const frame = useRef<HTMLElement>(null);
  const store = useInstanceStore(() => ({ mounted: false }));
  const mounted = useStore(store, (state) => state.mounted);

  useEffect(() => {
    if (mounted || !frame.current) return;
    const show = () => store.setState({ mounted: true });
    if (typeof IntersectionObserver === 'undefined') {
      show();
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      show();
    }, { rootMargin: '280px 0px' });
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, [mounted, store]);

  return <View ref={frame as Ref<never>} className={className}>{mounted ? children : null}</View>;
}
