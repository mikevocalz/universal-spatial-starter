import type { ReactNode } from 'react';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export interface FieldGroupProps {
  children?: ReactNode;
}

export interface FieldSectionProps {
  children?: ReactNode;
  /** Section heading, set in the display face in the panel's header strip. */
  title?: string;
  /** Kept for older callers; the display face already carries the weight, so it defaults to false. */
  titleUppercase?: boolean;
  /** Colour family of the cap bar and title. Overrides `preset`. */
  tone?: ControlTone;
  /** Theme by preset. Default Amber (orange). */
  preset?: Preset;
}
