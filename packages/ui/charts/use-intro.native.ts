import type { MotionDefinition } from 'kinetrell/core';
import { useMotion, useMotionValue, type NativeMotionHandle, type SharedValue } from 'kinetrell/native';

/** Intro progress on the UI thread: the playing intro motion. */
export type IntroProgress = NativeMotionHandle;

/**
 * Chart intro on native: a grammar intro (barIntroMotion and its siblings)
 * played by kinetrell/native. Skia reads shared values directly, so the intro
 * never re-renders React. Reduced motion (our flag or the OS setting) rests
 * it at 1.
 */
export function useIntro(intro: MotionDefinition, reduced: boolean): IntroProgress {
  return useMotion(intro, { autoplay: !reduced, reducedMotion: reduced ? 'always' : 'system' });
}

/** Map the progress to a Skia prop on the UI thread. `map` must be a worklet. */
export function useIntroValue<T>(progress: IntroProgress, map: (p: number) => T): SharedValue<T> {
  return useMotionValue(progress, 'intro', 'p', map);
}
