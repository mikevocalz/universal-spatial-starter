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
  /**
   * Default: the kit field (raised face, `border-strong` edge, control
   * radius). `neon` draws the labs night well with a tone nameplate; keep it
   * to the labs routes.
   */
  variant?: 'default' | 'neon';
  /** Labs (`variant="neon"`) only: colour family for the nameplate and well border. Overrides `preset`. */
  tone?: ControlTone;
  /** Use the app's semantic surfaces without replacing the platform picker. */
  skin?: 'kit' | 'semantic';
  /** Labs (`variant="neon"`) only: theme by preset. Default Amber (orange). */
  preset?: Preset;
  /** Labs (`variant="neon"`) only: control-radius corners on the well and the open list. Default true. The kit field always takes the control radius. */
  rounded?: boolean;
}
