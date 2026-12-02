import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export interface SwitchProps {
  value: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
  /**
   * Default: the kit switch (a round track that fills with the selection
   * colour). `neon` draws the labs square track that fills with the tone;
   * `tone`, `preset` and `rounded` apply only there. Keep `neon` to the labs
   * routes. iOS and Android always render the platform switch.
   */
  variant?: 'default' | 'neon';
  /** Labs (`variant="neon"`) only: colour family. Overrides `preset`. */
  tone?: ControlTone;
  /** Labs (`variant="neon"`) only: theme by preset. Default Amber (orange). */
  preset?: Preset;
  /** Labs (`variant="neon"`) only: soft corners on the track. Default true. */
  rounded?: boolean;
}
