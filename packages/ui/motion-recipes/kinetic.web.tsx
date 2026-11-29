'use client';
/**
 * Web fork of the kit's Kinetrell binding. A grammar motion becomes a GSAP
 * timeline (kinetrell/web/gsap createGsapTimeline) over the views' DOM nodes
 * once every target has mounted; a transition is gsapTransitionTo on its
 * node. Both run on GSAP's ticker, the page's one animation loop.
 * Contract: ./kinetic.types.ts.
 */
import { useLayoutEffect, useMemo, useRef, type Ref } from 'react';
import type { ViewStyle } from 'react-native';
import {
  compileMotion,
  compileTransition,
  type CompiledMotion,
  type CompiledTransition,
  type MotionDefinition,
  type MotionState,
  type TransitionDefinition,
} from 'kinetrell/core';
import { createGsapTimeline, gsapTransitionTo, settleReducedMotion } from 'kinetrell/web/gsap';
import { useBrowserReducedMotion } from 'kinetrell/web/react';
import { View } from '../tw';
import type {
  KineticMotion,
  KineticMotionOptions,
  KineticTransition,
  KineticTransitionOptions,
  KineticViewProps,
} from './kinetic.types.ts';

export type * from './kinetic.types.ts';

type Timeline = ReturnType<typeof createGsapTimeline>;

class WebMotion {
  compiled: CompiledMotion;
  options: KineticMotionOptions = {};
  reduced = false;
  private nodes: Record<string, HTMLElement> = {};
  private timeline: Timeline | null = null;
  private built: CompiledMotion | null = null;
  private started = false;

  constructor(compiled: CompiledMotion) {
    this.compiled = compiled;
  }

  register(target: string, node: HTMLElement | null) {
    if (node) {
      if (this.nodes[target] === node) return;
      this.nodes[target] = node;
    } else {
      if (!this.nodes[target]) return;
      delete this.nodes[target];
    }
    this.kill();
    this.sync();
  }

  /** Builds the timeline once every target is on the page, and applies play state. */
  sync() {
    const required = Object.keys(this.compiled.initial);
    if (!required.every((target) => this.nodes[target])) {
      this.kill();
      return;
    }
    if (this.built !== this.compiled) this.kill();
    if (!this.timeline) {
      const { delayMs = 0, onComplete } = this.options;
      const timeline = createGsapTimeline(this.compiled, { ...this.nodes }, { paused: true, delayMs });
      if (onComplete) timeline.eventCallback('onComplete', onComplete);
      this.timeline = timeline;
      this.built = this.compiled;
      this.started = false;
      if (this.reduced) {
        settleReducedMotion(timeline, 'finish');
        return;
      }
    }
    if (this.reduced || this.options.autoplay === false) return;
    const timeline = this.timeline;
    if (this.options.playing === false) {
      timeline.pause();
      return;
    }
    if (!this.started) {
      this.started = true;
      timeline.play();
    } else if (timeline.paused()) {
      timeline.resume();
    }
  }

  kill() {
    this.timeline?.kill();
    this.timeline = null;
    this.built = null;
  }
}

export function useKineticMotion(definition: MotionDefinition, options: KineticMotionOptions = {}): KineticMotion {
  const compiled = useMemo(() => compileMotion(definition), [definition]);
  const reduced = useBrowserReducedMotion(options.reducedMotion ?? 'system');
  const ref = useRef<WebMotion | null>(null);
  ref.current ??= new WebMotion(compiled);
  const motion = ref.current;
  motion.compiled = compiled;
  motion.options = options;

  const { autoplay, playing, delayMs } = options;
  useLayoutEffect(() => {
    if (motion.reduced !== reduced) {
      motion.reduced = reduced;
      motion.kill();
    }
    motion.sync();
  }, [autoplay, compiled, delayMs, motion, playing, reduced]);
  useLayoutEffect(() => () => motion.kill(), [motion]);

  return motion as unknown as KineticMotion;
}

class WebTransition {
  compiled: CompiledTransition;
  state: MotionState;
  options: KineticTransitionOptions = {};
  reduced = false;
  /** The state as the first render had it: inline style, so server HTML is already in place. */
  readonly initialStyle: ViewStyle;
  private node: HTMLElement | null = null;
  private applied: string;

  constructor(compiled: CompiledTransition, state: MotionState) {
    this.compiled = compiled;
    this.state = state;
    this.applied = JSON.stringify(state);
    this.initialStyle = stateToStyle(state);
  }

  register(node: HTMLElement | null) {
    this.node = node;
    if (node) this.apply(true);
  }

  apply(immediate = false) {
    const key = JSON.stringify(this.state);
    if (!this.node) return;
    if (!immediate && key === this.applied) return;
    this.applied = key;
    gsapTransitionTo(this.node, this.state, this.compiled, {
      immediate: immediate || this.reduced,
      onComplete: immediate ? undefined : this.options.onComplete,
    });
  }
}

export function useKineticTransition(
  definition: TransitionDefinition,
  state: MotionState,
  options: KineticTransitionOptions = {},
): KineticTransition {
  const compiled = useMemo(() => compileTransition(definition), [definition]);
  const reduced = useBrowserReducedMotion(options.reducedMotion ?? 'system');
  const ref = useRef<WebTransition | null>(null);
  ref.current ??= new WebTransition(compiled, state);
  const transition = ref.current;
  transition.compiled = compiled;
  transition.state = state;
  transition.options = options;
  transition.reduced = reduced;

  const key = JSON.stringify(state);
  useLayoutEffect(() => {
    transition.apply();
  }, [key, transition]);

  return transition as unknown as KineticTransition;
}

/** A Kinetrell state as React Native style, for the first paint. */
function stateToStyle(state: MotionState): ViewStyle {
  const style: Record<string, unknown> = {};
  const transform: Record<string, string | number>[] = [];
  for (const [property, value] of Object.entries(state)) {
    switch (property) {
      case 'x':
        transform.push({ translateX: value as number });
        break;
      case 'y':
        transform.push({ translateY: value as number });
        break;
      case 'xPercent':
        transform.push({ translateX: `${value}%` });
        break;
      case 'yPercent':
        transform.push({ translateY: `${value}%` });
        break;
      case 'rotate':
      case 'rotation':
        transform.push({ rotate: typeof value === 'number' ? `${value}deg` : String(value) });
        break;
      case 'scale':
      case 'scaleX':
      case 'scaleY':
        transform.push({ [property]: value as number });
        break;
      default:
        style[property] = value;
    }
  }
  if (transform.length) style.transform = transform;
  return style as ViewStyle;
}

export function KineticView({ motion, target, transition, style, ...props }: KineticViewProps) {
  const web = (motion as unknown as WebMotion | undefined) ?? null;
  const tween = (transition as unknown as WebTransition | undefined) ?? null;
  const bound = web && target ? target : null;
  const register = useMemo(() => {
    if (tween) return (node: HTMLElement | null) => tween.register(node);
    if (web && bound) return (node: HTMLElement | null) => web.register(bound, node);
    return undefined;
  }, [bound, tween, web]);
  return (
    <View
      {...props}
      ref={register as Ref<never> | undefined}
      style={tween ? [style, tween.initialStyle] : style}
    />
  );
}
