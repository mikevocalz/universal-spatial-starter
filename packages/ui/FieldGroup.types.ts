import type { ReactNode } from 'react';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export interface FieldGroupProps {
  children?: ReactNode;
}

export interface FieldSectionProps {
  children?: ReactNode;
  /** Section heading, set in the panel's header strip. */
  title?: string;
  /** Kept for older callers. Default false. */
  titleUppercase?: boolean;
  /**
   * Default: the kit panel (raised surface, `border` edge, card radius).
   * `neon` draws the labs night panel with a tone cap bar; keep it to the
   * labs routes.
   */
  variant?: 'default' | 'neon';
  /** Labs (`variant="neon"`) only: colour family of the cap bar and title. Overrides `preset`. */
  tone?: ControlTone;
  /** Labs (`variant="neon"`) only: theme by preset. Default Amber (orange). */
  preset?: Preset;
}
