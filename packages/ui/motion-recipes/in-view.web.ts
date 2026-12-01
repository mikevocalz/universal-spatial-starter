'use client';
/**
 * Plays a Kinetrell web timeline the first time its element enters the
 * viewport of whatever scrolls it (window or a nested scroller), then lets
 * go. Under reduced motion the provider has already settled the timeline and
 * this never plays it.
 *
 * Focus settles it: a keyboard user can tab into the element before it has
 * been seen (a focus move scrolls it in on the same frame), and nothing they
 * can focus is ever transparent or offset. `settleIfInView` skips the reveal
 * for an element already on screen when its timeline is built, so a picture
 * the visitor is looking at is never covered and drawn back.
 */
import { useCallback, useEffect, useRef } from 'react';
import { useBrowserReducedMotion, type GsapMotionProviderProps } from 'kinetrell/web/react';

export type WebTimeline = Parameters<NonNullable<GsapMotionProviderProps['onTimeline']>>[0];

const onScreen = (node: Element) => {
  const r = node.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
};

export function usePlayInView<E extends Element>({ settleIfInView = false }: { settleIfInView?: boolean } = {}) {
  const element = useRef<E | null>(null);
  const timeline = useRef<WebTimeline>(null);
  const seen = useRef(false);
  const reduced = useBrowserReducedMotion('system');

  const onTimeline = useCallback(
    (tl: WebTimeline) => {
      timeline.current = tl;
      if (tl && !seen.current && settleIfInView && element.current && onScreen(element.current)) seen.current = true;
      // A rebuilt timeline (a module added, the motion setting flipped) after
      // the reveal has been seen shows its end state; it does not replay.
      if (tl && seen.current) tl.progress(1);
    },
    [settleIfInView],
  );

  useEffect(() => {
    const node = element.current;
    if (!node || reduced) return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      seen.current = true;
      timeline.current?.play();
      observer.disconnect();
    });
    const settle = () => {
      if (seen.current && timeline.current?.progress() === 1) return;
      seen.current = true;
      observer.disconnect();
      timeline.current?.progress(1);
    };
    observer.observe(node);
    node.addEventListener('focusin', settle);
    return () => {
      observer.disconnect();
      node.removeEventListener('focusin', settle);
    };
  }, [reduced]);

  return { element, onTimeline };
}
