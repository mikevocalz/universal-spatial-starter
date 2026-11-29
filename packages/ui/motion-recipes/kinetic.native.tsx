'use client';
/**
 * Native fork of the kit's Kinetrell binding: useMotion and MotionView from
 * kinetrell/native for grammar motions, MotionTransitionView for transitions.
 * Contract: ./kinetic.types.ts.
 */
import { useEffect, useMemo, useRef } from 'react';
import type { CompiledMotion, MotionDefinition, MotionState, TransitionDefinition } from 'kinetrell/core';
import { MotionTransitionView, MotionView, useMotion, type NativeMotionHandle } from 'kinetrell/native';
import { css } from '../html/css';
import { View } from '../tw';
import type {
  KineticMotion,
  KineticMotionOptions,
  KineticTransition,
  KineticTransitionOptions,
  KineticViewProps,
} from './kinetic.types.ts';

export type * from './kinetic.types.ts';

type NativeKineticMotion = { handle: NativeMotionHandle };
type NativeKineticTransition = {
  definition: TransitionDefinition;
  state: MotionState;
  options: KineticTransitionOptions;
};

const MotionHost = /*#__PURE__*/ css(MotionView, 'Kinetic.View');
const TransitionHost = /*#__PURE__*/ css(MotionTransitionView, 'Kinetic.TransitionView');

export function useKineticMotion(definition: MotionDefinition, options: KineticMotionOptions = {}): KineticMotion {
  const { autoplay = true, delayMs, playing = true, reducedMotion = 'system', onComplete } = options;
  const handle = useMotion(definition, { autoplay: false, delayMs, reducedMotion, onComplete });
  // Which compiled motion has been started, and the play state last applied
  // to it: the handle's identity also changes with the reduced-motion setting
  // or the delay, and that alone must not resume (or re-complete) a motion.
  const started = useRef<CompiledMotion | null>(null);
  const appliedPlaying = useRef(playing);

  useEffect(() => {
    if (!autoplay) return;
    if (started.current !== handle.compiled) {
      if (!playing) return;
      started.current = handle.compiled;
      appliedPlaying.current = true;
      handle.play();
      return;
    }
    if (appliedPlaying.current === playing) return;
    appliedPlaying.current = playing;
    if (playing) handle.resume();
    else handle.pause();
  }, [autoplay, handle, playing]);

  // useMotion cancels its playhead when its effects are torn down (unmount, or
  // StrictMode's rehearsal); a remount starts the motion again.
  useEffect(
    () => () => {
      started.current = null;
    },
    [],
  );

  return useMemo(() => ({ handle }) as NativeKineticMotion as unknown as KineticMotion, [handle]);
}

export function useKineticTransition(
  definition: TransitionDefinition,
  state: MotionState,
  options: KineticTransitionOptions = {},
): KineticTransition {
  return { definition, state, options } as NativeKineticTransition as unknown as KineticTransition;
}

export function KineticView({ motion, target, transition, ...props }: KineticViewProps) {
  if (transition) {
    const t = transition as unknown as NativeKineticTransition;
    return (
      <TransitionHost
        {...props}
        transition={t.definition}
        state={t.state}
        reducedMotion={t.options.reducedMotion ?? 'system'}
        onComplete={t.options.onComplete}
      />
    );
  }
  if (motion && target) {
    return <MotionHost {...props} motion={(motion as unknown as NativeKineticMotion).handle} target={target} />;
  }
  return <View {...props} />;
}
