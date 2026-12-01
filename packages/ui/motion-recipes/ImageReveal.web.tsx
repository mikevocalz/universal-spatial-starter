'use client';
import { View as DomView } from '../html/elements.web';
import { GsapMotionProvider, Motion } from 'kinetrell/web/react';
import { compiledImageReveal } from './grammar.ts';
import { useHydrated } from './hydrated.web.ts';
import { usePlayInView } from './in-view.web.ts';
import type { ImageRevealProps } from './ImageReveal.types.ts';

/**
 * Web: the veil draws back the first time the frame scrolls into view. The
 * veil exists only after hydration, so server HTML shows the picture. A frame
 * already on screen when the veil mounts rests at once: the reveal is for
 * photographs below the first screen, never the one the visitor is looking
 * at (and so never the LCP image).
 */
export function ImageReveal({ className, children }: ImageRevealProps) {
  const hydrated = useHydrated();
  const { element, onTimeline } = usePlayInView<HTMLDivElement>({ settleIfInView: true });
  return (
    <GsapMotionProvider motion={compiledImageReveal} autoplay={false} reducedMotion="system" onTimeline={onTimeline}>
      <DomView ref={element} data-motion="image-reveal" className={`relative overflow-hidden ${className ?? ''}`}>
        <Motion.div target="image" className="absolute inset-0">
          {children}
        </Motion.div>
        {hydrated ? (
          <Motion.div target="veil" aria-hidden className="pointer-events-none absolute inset-0 origin-bottom bg-surface-sunken" />
        ) : null}
      </DomView>
    </GsapMotionProvider>
  );
}
