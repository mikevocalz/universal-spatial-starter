import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  /**
   * Classes for every segment, e.g. a flex-basis that sets how many fit on a
   * row ("basis-[40%] sm:basis-auto" gives a 2x2 grid of four on phones).
   */
  segmentClassName?: string;
  /**
   * Default: the kit track (sunken, control radius) with the selected
   * segment raised under an `accent` edge. `neon` draws the labs night well
   * with a solid tone segment; `tone`, `preset` and `rounded` apply only
   * there. Keep `neon` to the labs routes. iOS and Android always render the
   * platform control.
   */
  variant?: 'default' | 'neon';
  /** Labs (`variant="neon"`) only: colour family of the active segment. Overrides `preset`. */
  tone?: ControlTone;
  /** Labs (`variant="neon"`) only: theme by preset. Default Amber (orange). */
  preset?: Preset;
  /** Labs (`variant="neon"`) only: control-radius corners on the well. Default true. */
  rounded?: boolean;
  /**
   * Accessible name of the radio group. Give this or `aria-labelledby`
   * (the id of a visible label) unless an enclosing fieldset/legend names it.
   */
  'aria-label'?: string;
  /** Id of the element whose text names the radio group. */
  'aria-labelledby'?: string;
}
