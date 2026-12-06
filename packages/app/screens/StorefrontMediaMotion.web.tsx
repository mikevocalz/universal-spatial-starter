'use client';

import { useEffect, useRef, type ComponentProps, type ComponentType, type Ref } from 'react';
import { View } from '@acme/ui/tw';
import type { StorefrontMediaMotionProps } from './StorefrontMediaMotion.types';
import type { makeMediaTimeline } from './storefront-media-kinetrell.web';

type Runtime = typeof import('./storefront-media-kinetrell.web');
let runtime: Promise<Runtime> | undefined;

function loadMotion() {
  runtime ??= import('./storefront-media-kinetrell.web').catch((error: unknown) => {
    runtime = undefined;
    throw error;
  });
  return runtime;
}

const MotionView: ComponentType<ComponentProps<typeof View> & {
  dataSet?: { atelierMedia: StorefrontMediaMotionProps['mode'] };
}> = View;

/** The approved picture stays visible before hydration, during motion, and on reduced motion. */
export function StorefrontMediaMotion({ children, className, mode, revision }: StorefrontMediaMotionProps) {
  const frame = useRef<HTMLElement>(null);
  const image = useRef<HTMLElement>(null);
  const lastRevision = useRef(revision);
  const hasSettled = useRef(false);

  useEffect(() => {
    const lens = image.current;
    const container = frame.current;
    const changed = lastRevision.current !== revision;
    lastRevision.current = revision;
    if (!lens || !container || typeof window.matchMedia !== 'function') return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let disposed = false;
    let request = 0;
    let timeline: ReturnType<typeof makeMediaTimeline> | undefined;
    const reset = () => { request += 1; timeline?.revert(); timeline = undefined; };
    const onPreference = () => { if (preference.matches) reset(); };
    preference.addEventListener('change', onPreference);
    const cleanup = () => {
      disposed = true;
      preference.removeEventListener('change', onPreference);
      reset();
    };
    const play = (stillRelevant: () => boolean = () => true) => {
      if (disposed || preference.matches) return;
      const wanted = ++request;
      void loadMotion().then(({ makeMediaTimeline: create }) => {
        if (disposed || request !== wanted || preference.matches || !stillRelevant()) return;
        timeline ??= create(mode, lens);
        timeline.play();
      }).catch(() => { /* Photography and interaction don't depend on animation. */ });
    };

    if (mode === 'gallery') {
      if (changed) play();
      return cleanup;
    }
    if (mode === 'editorial') {
      if (preference.matches || hasSettled.current || typeof IntersectionObserver === 'undefined') return cleanup;
      const observer = new IntersectionObserver((entries) => {
        if (hasSettled.current || preference.matches || !entries.some((entry) => entry.isIntersecting)) return;
        hasSettled.current = true;
        observer.disconnect();
        play();
      }, { threshold: 0.16 });
      observer.observe(container);
      return () => { observer.disconnect(); cleanup(); };
    }

    const link = container.closest('a');
    if (!link) return cleanup;
    let hovered = false;
    let focused = false;
    const sync = () => {
      if (hovered || focused) {
        if (timeline) timeline.play();
        else play(() => hovered || focused);
      } else {
        request += 1;
        timeline?.reverse();
      }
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
  }, [mode, revision]);

  return (
    <MotionView ref={frame as Ref<never>} dataSet={{ atelierMedia: mode }} className={`overflow-hidden ${className ?? ''}`}>
      <View ref={image as Ref<never>} className="w-full">{children}</View>
    </MotionView>
  );
}
