'use client';
/**
 * Web fork of the kit's Kinetrell binding. A grammar motion becomes a GSAP
 * timeline (kinetrell/web/gsap createGsapTimeline) over the views' DOM nodes
 * once every target has mounted; a transition is gsapTransitionTo on its
 * node. Both run on GSAP's ticker, the page's one animation loop.
 * Contract: ./kinetic.types.ts.
 */
import { useLayoutEffect, useMemo, useState, type ComponentProps, type Ref } from 'react';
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
import { useReducedMotion } from '../backgrounds/use-reduced-motion.web';
import { View } from '../tw';
import { deferredDriver, DriverWait } from './deferred-driver.ts';
import type {
  KineticMotion,
  KineticMotionOptions,
  KineticTransition,
  KineticTransitionOptions,
  KineticViewProps,
} from './kinetic.types.ts';

export type * from './kinetic.types.ts';

type Driver = typeof import('kinetrell/web/gsap');
type Timeline = ReturnType<Driver['createGsapTimeline']>;
type Tween = ReturnType<Driver['gsapTransitionTo']>;
const webDriver = deferredDriver(() => import('kinetrell/web/gsap'));
type Policy = 'system' | 'never';

const REDUCE = '(prefers-reduced-motion: reduce)';

/**
 * The OS setting read now, not after the next effect: a ref callback can build
 * a timeline before the preference subscription has reported, and a reduced-motion
 * user must not see its first frame play.
 */
function reducedNow(policy: Policy) {
  return policy === 'system' && typeof window !== 'undefined' && window.matchMedia(REDUCE).matches;
}

class WebMotion {
  update(compiled: CompiledMotion, options: KineticMotionOptions) {
    this.compiled = compiled;
    this.options = options;
    this.sync();
  }

  private nodes: Record<string, HTMLElement> = {};
  private timeline: Timeline | null = null;
  private readonly driverWait = new DriverWait();
  private built: { compiled: CompiledMotion; delayMs: number; reduced: boolean } | null = null;
  private started = false;

  constructor(
    public compiled: CompiledMotion,
    public options: KineticMotionOptions,
  ) {}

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

  /** Builds the timeline once every target is on the page, and applies the play state. */
  sync() {
    const required = Object.keys(this.compiled.initial);
    if (!required.every((target) => this.nodes[target])) {
      this.kill();
      return;
    }
    const delayMs = this.options.delayMs ?? 0;
    const reduced = reducedNow(this.options.reducedMotion ?? 'system');
    const built = this.built;
    if (built && (built.compiled !== this.compiled || built.delayMs !== delayMs || built.reduced !== reduced)) this.kill();
    if (!this.timeline) {
      const driver = webDriver.current();
      if (!driver) {
        this.driverWait.run(webDriver.load, () => this.sync());
        return;
      }
      const timeline = driver.createGsapTimeline(this.compiled, { ...this.nodes }, { paused: true, delayMs });
      // Read at fire time, so a later render's callback is the one called.
      timeline.eventCallback('onComplete', () => this.options.onComplete?.());
      this.timeline = timeline;
      this.built = { compiled: this.compiled, delayMs, reduced };
      this.started = false;
      if (reduced) {
        driver.settleReducedMotion(timeline, 'finish');
        return;
      }
    }
    if (reduced || this.options.autoplay === false) return;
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

  /** Stops the timeline and takes its inline styles back off the nodes. */
  kill() {
    this.driverWait.cancel();
    this.timeline?.revert();
    this.timeline = null;
    this.built = null;
  }
}

export function useKineticMotion(definition: MotionDefinition, options: KineticMotionOptions = {}): KineticMotion {
  const compiled = useMemo(() => compileMotion(definition), [definition]);
  // Re-renders when the OS setting flips; sync() reads the setting itself.
  const reduced = useReducedMotion() && options.reducedMotion !== 'never';
  const [motion] = useState(() => new WebMotion(compiled, options));

  const { autoplay, playing, delayMs, reducedMotion, onComplete } = options;
  useLayoutEffect(() => {
    motion.update(compiled, { autoplay, playing, delayMs, reducedMotion, onComplete });
  }, [autoplay, compiled, delayMs, motion, onComplete, playing, reduced, reducedMotion]);
  useLayoutEffect(() => () => motion.kill(), [motion]);

  return motion as unknown as KineticMotion;
}

class WebTransition {
  update(compiled: CompiledTransition, state: MotionState, options: KineticTransitionOptions) {
    this.compiled = compiled;
    this.state = state;
    this.options = options;
    this.apply();
  }

  /** The state as the first render had it: inline style, so server HTML is already in place. */
  readonly initialStyle: ViewStyle;
  private node: HTMLElement | null = null;
  private tween: Tween = null;
  private readonly driverWait = new DriverWait();
  private applied: string | undefined;
  private initialKey: string | undefined;

  constructor(
    public compiled: CompiledTransition,
    public state: MotionState,
    public options: KineticTransitionOptions,
  ) {
    this.initialStyle = stateToStyle(state);
  }

  register(node: HTMLElement | null) {
    if (node === this.node) return;
    this.stop();
    this.node = node;
    this.applied = undefined;
    this.initialKey = node ? JSON.stringify(this.state) : undefined;
    if (node) this.apply();
  }

  /** Moves to the current state; the first state settles without motion. */
  apply() {
    const key = JSON.stringify(this.state);
    if (!this.node || key === this.applied) return;
    const driver = webDriver.current();
    if (!driver) {
      this.driverWait.run(webDriver.load, () => this.apply());
      return;
    }
    const first = this.applied === undefined && key === this.initialKey;
    this.applied = key;
    this.tween = driver.gsapTransitionTo(this.node, this.state, this.compiled, {
      immediate: first || reducedNow(this.options.reducedMotion ?? 'system'),
      onComplete: () => this.options.onComplete?.(),
    });
  }

  stop() {
    this.driverWait.cancel();
    this.tween?.kill();
    this.tween = null;
  }
}

export function useKineticTransition(
  definition: TransitionDefinition,
  state: MotionState,
  options: KineticTransitionOptions = {},
): KineticTransition {
  const compiled = useMemo(() => compileTransition(definition), [definition]);
  const [transition] = useState(() => new WebTransition(compiled, state, options));

  const key = JSON.stringify(state);
  const { reducedMotion, onComplete } = options;
  useLayoutEffect(() => {
    transition.update(compiled, JSON.parse(key) as MotionState, { reducedMotion, onComplete });
  }, [compiled, key, onComplete, reducedMotion, transition]);
  useLayoutEffect(() => () => transition.stop(), [transition]);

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
      // This web adapter receives cross-platform ViewStyle; the HTML kit's
      // web declaration narrows styles seen by Expo's TypeScript resolver.
      style={(tween ? [style, tween.initialStyle] : style) as ComponentProps<typeof View>['style']}
    />
  );
}
