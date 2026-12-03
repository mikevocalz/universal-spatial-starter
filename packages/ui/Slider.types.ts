import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export interface SliderProps {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  /** Shown above the track as the field label, and the control's accessible name. */
  label?: string;
  className?: string;
  /**
   * Default: the kit slider (a sunken track under a `border-strong` edge,
   * filled and thumbed in the selection colour) with the kit label. `neon`
   * draws the labs night track and tone nameplate; keep it to the labs
   * routes. On iOS and Android the track is always the platform slider and
   * `neon` only changes the label.
   */
  variant?: 'default' | 'neon';
  /** Labs (`variant="neon"`) only: colour family of the nameplate and filled track. Overrides `preset`. */
  tone?: ControlTone;
  /** Labs (`variant="neon"`) only: theme by preset. Default Amber (orange). */
  preset?: Preset;
}
