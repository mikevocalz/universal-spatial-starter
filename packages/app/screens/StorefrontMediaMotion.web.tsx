'use client';

import { useEffect, useRef, type ComponentProps, type ComponentType, type Ref } from 'react';
import { kineticMotion } from '@acme/theme';
import { View } from '@acme/ui/tw';
import { compileMotion, defineMotion } from 'kinetrell/core';
import { createGsapTimeline } from 'kinetrell/web/gsap';
import { useBrowserReducedMotion } from 'kinetrell/web/react';
import type { StorefrontMediaMotionProps } from './StorefrontMediaMotion.types';

const MotionView: ComponentType<ComponentProps<typeof View> & {
  dataSet?: { atelierMedia: StorefrontMediaMotionProps['mode'] };
}> = View;

const editorial = compileMotion(defineMotion({
  id: 'atelier-editorial-frame',
  initial: { image: { scale: kineticMotion.scale.imageSettle } },
  tracks: [{ target: 'image', to: { scale: 1 }, durationMs: kineticMotion.duration.narrative, ease: kineticMotion.ease.enter }],
}));

const gallery = compileMotion(defineMotion({
  id: 'atelier-gallery-frame',
  initial: { image: { scale: kineticMotion.scale.imageSettle } },
  tracks: [{ target: 'image', to: { scale: 1 }, durationMs: kineticMotion.duration.standard, ease: kineticMotion.ease.settle }],
}));

const card = compileMotion(defineMotion({
  id: 'atelier-catalog-frame',
  initial: { image: { scale: 1 } },
  tracks: [{ target: 'image', to: { scale: kineticMotion.scale.imageSettle }, durationMs: kineticMotion.duration.standard, ease: kineticMotion.ease.enter }],
}));

/** The approved picture stays visible before hydration, during motion, and on reduced motion. */
export function StorefrontMediaMotion({ children, className, mode, revision }: StorefrontMediaMotionProps) {
  const frame = useRef<HTMLElement>(null);
  const image = useRef<HTMLElement>(null);
  const lastRevision = useRef(revision);
  const hasSettled = useRef(false);
  const reduced = useBrowserReducedMotion('system');

  useEffect(() => {
    const lens = image.current;
    const container = frame.current;
    const changed = lastRevision.current !== revision;
    lastRevision.current = revision;
    if (!lens || !container || reduced || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timeline: ReturnType<typeof createGsapTimeline> | undefined;
    const cleanup = () => { timeline?.revert(); timeline = undefined; };

    if (mode === 'gallery') {
      if (changed) {
        timeline = createGsapTimeline(gallery, { image: lens }, { paused: true });
        timeline.play();
      }
      return cleanup;
    }
    if (mode === 'editorial') {
      if (hasSettled.current || typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver((entries) => {
        if (hasSettled.current || !entries.some((entry) => entry.isIntersecting)) return;
        hasSettled.current = true;
        observer.disconnect();
        timeline = createGsapTimeline(editorial, { image: lens }, { paused: true });
        timeline.play();
      }, { threshold: 0.16 });
      observer.observe(container);
      return () => { observer.disconnect(); cleanup(); };
    }

    const link = container.closest('a');
    if (!link) return;
    let hovered = false;
    let focused = false;
    const sync = () => {
      if (hovered || focused) {
        timeline ??= createGsapTimeline(card, { image: lens }, { paused: true });
        timeline.play();
      } else timeline?.reverse();
    };
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      hovered = true;
      sync();
    };
    const leave = () => { hovered = false; sync(); };
    const focus = () => { focused = link.matches(':focus-visible'); sync(); };
    const blur = () => { focused = false; sync(); };
    link.addEventListener('pointerenter', enter);
    link.addEventListener('pointerleave', leave);
    link.addEventListener('focus', focus);
    link.addEventListener('blur', blur);
    return () => {
      link.removeEventListener('pointerenter', enter);
      link.removeEventListener('pointerleave', leave);
      link.removeEventListener('focus', focus);
      link.removeEventListener('blur', blur);
      cleanup();
    };
  }, [mode, reduced, revision]);

  return (
    <MotionView ref={frame as Ref<never>} dataSet={{ atelierMedia: mode }} className={`overflow-hidden ${className ?? ''}`}>
      <View ref={image as Ref<never>} className="w-full">{children}</View>
    </MotionView>
  );
}
