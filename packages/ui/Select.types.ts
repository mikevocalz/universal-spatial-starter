import type { ComponentProps, ReactNode } from 'react';
import type { Select as PrimitiveSelect } from './html';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export interface SelectOption {
  value: string;
  label?: string;
  disabled?: boolean;
  /** Optional decorative content for the kit’s visual option picker. */
  preview?: ReactNode;
}

export interface SelectProps extends ComponentProps<typeof PrimitiveSelect> {
  label: string;
  hint?: string;
  error?: string;
  disabled?: boolean;
  containerClassName?: string;
  /** Options as data (NeonBlade's API). Rendered before any option children. */
  options?: SelectOption[];
  /** `<option>` elements; read for value, label and disabled. */
  children?: ReactNode;
  /** The kit's field is the only look; `neon` and `default` are both accepted for older callers. */
  variant?: 'default' | 'neon';
  /** Colour family for the nameplate and well border. Overrides `preset`. */
  tone?: ControlTone;
  /** Use the app's semantic surfaces without replacing the platform picker. */
  skin?: 'kit' | 'semantic';
  /** Theme by preset. Default Amber (orange). */
  preset?: Preset;
  /** Opt-in rounded corners (rounded-soft) on the well and the open list. Default false: square. */
  rounded?: boolean;
}
