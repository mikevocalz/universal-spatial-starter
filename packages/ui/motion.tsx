'use client';
/**
 * The kit's entrance presets, played by Kinetrell (motion-recipes/kinetic):
 * FadeIn, ScaleIn and SlideUp. Each is a grammar motion
 * (motion-recipes/kit-grammar.ts); pass `delay` to stagger and `reducedMotion`
 * for the authored reduced sibling (motionTokens in @acme/theme).
 */
import { useSyncExternalStore } from 'react';
import type { MotionDefinition } from 'kinetrell/core';
import {
  fadeInMotion,
  reducedEnterMotion,
  reducedStepMotion,
  scaleInMotion,
  slideUpMotion,
} from './motion-recipes/kit-grammar.ts';
import { KineticView, useKineticMotion, type KineticViewProps } from './motion-recipes/kinetic';

// SSR safety: server HTML renders CONTENT VISIBLE (no opacity-0 initial
// state; if hydration is slow or fails the page would be blank). The motion
// sets its first frame on the client, after hydration. (External-store read,
// not state.)
const noopSubscribe = () => () => {};
export const useHydrated = () =>
  useSyncExternalStore(noopSubscribe, () => true, () => false);

/**
 * Props for {@linkcode FadeIn}, {@linkcode ScaleIn} and {@linkcode SlideUp}:
 * any view prop, plus the stagger and the reduced sibling.
 */
export interface MotionPresetProps extends Omit<KineticViewProps, 'motion' | 'target' | 'transition'> {
  /** Delay in ms: stagger sibling entrances. */
  delay?: number;
  /**
   * Play the authored reduced-motion sibling instead of the full entrance: a
   * fade with no travel or scale, timed by the preset's motion token
   * (`motion-enter` for FadeIn and ScaleIn, `motion-step` for SlideUp).
   * Callers pass the app's reduced-motion setting. Without it, the full
   * entrance still rests at its end under the OS setting.
   * @default false
   */
  reducedMotion?: boolean;
}

function Preset({
  delay = 0,
  reducedMotion = false,
  full,
  reduced,
  ...props
}: MotionPresetProps & { full: MotionDefinition; reduced: MotionDefinition }) {
  const motion = useKineticMotion(reducedMotion ? reduced : full, {
    delayMs: delay,
    // The reduced sibling is the reduced-motion entrance, so it plays under the OS setting.
    reducedMotion: reducedMotion ? 'never' : 'system',
  });
  return <KineticView {...props} motion={motion} target="view" />;
}

/** Soft rise entrance: content blocks, empty states, list headers. Reduced: `motion-enter` fade. */
export const FadeIn = (props: MotionPresetProps) => <Preset {...props} full={fadeInMotion} reduced={reducedEnterMotion} />;

/** Pop entrance: dialog cards, badges, confirmation moments. Reduced: `motion-enter` fade, no scale. */
export const ScaleIn = (props: MotionPresetProps) => <Preset {...props} full={scaleInMotion} reduced={reducedEnterMotion} />;

/** Docked-surface entrance: toasts, tab-bar accessories, bottom docks. Reduced: `motion-step` fade. */
export const SlideUp = (props: MotionPresetProps) => <Preset {...props} full={slideUpMotion} reduced={reducedStepMotion} />;
