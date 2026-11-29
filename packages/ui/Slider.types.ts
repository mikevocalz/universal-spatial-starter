import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export interface SliderProps {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  /** Shown as the neon nameplate above the track, and the control's accessible name. */
  label?: string;
  className?: string;
  /** Colour family of the filled track. Overrides `preset`. */
  tone?: ControlTone;
  /** Theme by preset. Default Amber (orange). */
  preset?: Preset;
}
