import type { ReactNode } from 'react';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export interface CollapsibleProps {
  label: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children?: ReactNode;
  className?: string;
  /** Web: accent bar, chevron and focus colour by preset. Default amber. Native uses the OS disclosure. */
  preset?: Preset;
  /** Web: accent tone; overrides the preset. */
  tone?: ControlTone;
}
