import type { ReactNode } from 'react';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export interface CollapsibleProps {
  label: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children?: ReactNode;
  className?: string;
  /** Web, labs look: night row with a tone bar and chevron, by preset. Leave out for the ATELIER face. Native uses the OS disclosure. */
  preset?: Preset;
  /** Web, labs look: tone; overrides the preset. */
  tone?: ControlTone;
}
