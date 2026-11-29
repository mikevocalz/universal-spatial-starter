'use client';
/**
 * Plays a Kinetrell web timeline the first time its element enters the
 * viewport of whatever scrolls it (window or a nested scroller), then lets
 * go. Under reduced motion the provider has already settled the timeline and
 * this never plays it.
 */
import { useCallback, useEffect, useRef } from 'react';
import { useBrowserReducedMotion, type GsapMotionProviderProps } from 'kinetrell/web/react';

export type WebTimeline = Parameters<NonNullable<GsapMotionProviderProps['onTimeline']>>[0];

export function usePlayInView<E extends Element>() {
  const element = useRef<E | null>(null);
  const timeline = useRef<WebTimeline>(null);
  const seen = useRef(false);
  const reduced = useBrowserReducedMotion('system');

  const onTimeline = useCallback((tl: WebTimeline) => {
    timeline.current = tl;
    // A rebuilt timeline (a module added, the motion setting flipped) after
    // the reveal has been seen shows its end state; it does not replay.
    if (tl && seen.current) tl.progress(1);
  }, []);

  useEffect(() => {
    const node = element.current;
    if (!node || reduced) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.current = true;
      timeline.current?.play();
      observer.disconnect();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [reduced]);

  return { element, onTimeline };
}
