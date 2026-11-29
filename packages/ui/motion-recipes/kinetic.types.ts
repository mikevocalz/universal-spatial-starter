import type { ReactNode } from 'react';
import type { StyleProp, ViewProps, ViewStyle } from 'react-native';

/**
 * The kit's one way to put a grammar motion or transition on a view that
 * renders on both platforms. Native runs it through kinetrell/native
 * (Reanimated on the UI thread); web through kinetrell/web/gsap, on GSAP's
 * ticker with every other timeline on the page.
 */
export interface KineticMotionOptions {
  /** Start when the view mounts. Default true. */
  autoplay?: boolean;
  /** Wait before the first run (CSS `animation-delay`). */
  delayMs?: number;
  /** False holds the motion where it is (CSS `animation-play-state: paused`). Default true. */
  playing?: boolean;
  /** Default 'system': under the OS setting the motion rests at its end. */
  reducedMotion?: 'system' | 'never';
  onComplete?: () => void;
}

export interface KineticTransitionOptions {
  /** Default 'system': under the OS setting each change applies at once. */
  reducedMotion?: 'system' | 'never';
  /** Called when the view is at rest in its state: once after mount, then each time a change finishes moving. */
  onComplete?: () => void;
}

declare const motionBrand: unique symbol;
declare const transitionBrand: unique symbol;

/** A playing grammar motion; bind its targets with `<KineticView motion target>`. */
export interface KineticMotion {
  readonly [motionBrand]: true;
}

/** A state transition; bind it with `<KineticView transition>`. */
export interface KineticTransition {
  readonly [transitionBrand]: true;
}

export interface KineticViewProps extends Omit<ViewProps, 'style'> {
  className?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** The motion this view is a target of. Leave it unset to render the view at rest. */
  motion?: KineticMotion;
  /** The motion target this view plays. */
  target?: string;
  /** A transition this view follows. */
  transition?: KineticTransition;
}
