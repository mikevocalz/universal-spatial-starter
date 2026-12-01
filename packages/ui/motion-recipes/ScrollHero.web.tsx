'use client';
import { View as DomView } from '../html/elements.web';
import { use, useCallback, useRef, type ReactNode } from 'react';
import { kineticMotion } from '@acme/theme';
import { attachScrollTrigger } from 'kinetrell/web/gsap';
import { GsapMotionProvider, Motion, useBrowserReducedMotion } from 'kinetrell/web/react';
import { compiledScrollHero, reducedRest } from './grammar.ts';
import type { WebTimeline } from './in-view.web.ts';
import { SmoothScrollerContext } from './SmoothScroll.web.tsx';

export interface ScrollHeroProps {
  /** Decorative media behind the copy; drifts and pushes in as the page scrolls. */
  media: ReactNode;
  /** The hero copy; lifts away as the page scrolls. */
  children?: ReactNode;
  className?: string;
  copyClassName?: string;
}

/**
 * Web home hero scrubbed by scroll (ScrollTrigger through kinetrell/web/gsap
 * `attachScrollTrigger`). Inside a `SmoothScrollArea` it scrubs against that
 * scroller, which Lenis drives. Under reduced motion there is no trigger and
 * the hero rests on its first frame (`reducedMotionBehavior="pause"`).
 */
export function ScrollHero({ media, children, className, copyClassName }: ScrollHeroProps) {
  const section = useRef<HTMLDivElement | null>(null);
  const scrollerRef = use(SmoothScrollerContext);
  const reduced = useBrowserReducedMotion('system');
  const trigger = useRef<ReturnType<typeof attachScrollTrigger> | null>(null);

  const onTimeline = useCallback(
    (tl: WebTimeline) => {
      trigger.current?.kill();
      trigger.current = null;
      if (!tl || reduced || !section.current) return;
      trigger.current = attachScrollTrigger(tl, {
        trigger: section.current,
        scroller: scrollerRef?.current ?? undefined,
        start: 'top top',
        end: 'bottom top',
        scrub: kineticMotion.scrub,
      });
    },
    [reduced, scrollerRef],
  );

  return (
    <GsapMotionProvider
      motion={compiledScrollHero}
      autoplay={false}
      reducedMotion="system"
      reducedMotionBehavior={reducedRest['scroll-hero']}
      onTimeline={onTimeline}
    >
      <DomView ref={section} className={`relative ${className ?? ''}`}>
        <Motion.div target="media" aria-hidden className="pointer-events-none absolute inset-0">
          {media}
        </Motion.div>
        <Motion.div target="copy" className={`relative ${copyClassName ?? ''}`}>
          {children}
        </Motion.div>
      </DomView>
    </GsapMotionProvider>
  );
}
