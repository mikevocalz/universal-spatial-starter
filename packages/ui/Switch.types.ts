import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export interface SwitchProps {
  value: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
  /**
   * The kit's toggle is the only look: the track fills with the tone and
   * the night-keyed thumb slides across. `neon` and `default` are both
   * accepted so older callers and stories keep compiling.
   */
  variant?: 'default' | 'neon';
  /** Colour family. Overrides `preset`. */
  tone?: ControlTone;
  /** Theme by preset. Default Amber (orange). */
  preset?: Preset;
  /** Opt-in rounded corners (rounded-soft). Default false: square. */
  rounded?: boolean;
}
