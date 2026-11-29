'use client';
import { useEffect, useMemo } from 'react';
import { compileMotion, type MotionDefinition } from 'kinetrell/core';
import { createGsapTimeline } from 'kinetrell/web/gsap';
import { useInstanceStore, useStore } from '../use-instance-store';

/** Intro progress, 0 to 1. A plain number on web, the playing motion on native. */
export type IntroProgress = number;

/**
 * Chart intro on web: the grammar intro (barIntroMotion and its siblings) as
 * a GSAP timeline over a plain object, on GSAP's ticker.
 *
 * On CanvasKit, Skia props fed from Reanimated shared values do not draw
 * (static props do, see use-web-phase), so web copies the progress into a
 * per-instance zustand store on each timeline update and the canvas redraws
 * for the length of the intro only. Reduced motion starts at 1.
 */
export function useIntro(intro: MotionDefinition, reduced: boolean): IntroProgress {
  const compiled = useMemo(() => compileMotion(intro), [intro]);
  const store = useInstanceStore(() => ({ p: reduced ? 1 : 0 }));
  const p = useStore(store, (s) => s.p);
  useEffect(() => {
    if (reduced) {
      store.setState({ p: 1 });
      return;
    }
    const value = { p: 0 };
    const timeline = createGsapTimeline(compiled, { intro: value }, { paused: true });
    timeline.eventCallback('onUpdate', () => store.setState({ p: value.p }));
    timeline.play();
    return () => {
      timeline.kill();
    };
  }, [compiled, reduced, store]);
  return reduced ? 1 : p;
}

/** Map the progress to a Skia prop value. `map` must be a worklet (native runs it on the UI thread). */
export function useIntroValue<T>(progress: IntroProgress, map: (p: number) => T): T {
  return map(progress);
}
