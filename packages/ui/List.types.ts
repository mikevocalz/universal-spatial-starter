import type { ReactNode } from 'react';
import type { ControlTone } from './preset/tones';
import type { Preset } from './preset/presets';

export interface ListProps {
  children?: ReactNode;
  /** Pull-to-refresh. Native only; the web fork ignores it. */
  onRefresh?: () => Promise<void>;
  className?: string;
  /** Web, labs look: night slab with a tone row bar, by preset. Leave out for the ATELIER face. Native uses the platform list. */
  preset?: Preset;
  /** Web, labs look: row bar tone; overrides the preset. */
  tone?: ControlTone;
}

export interface ListItemProps {
  children?: ReactNode;
  onPress?: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
  supportingText?: string;
  className?: string;
  /** Marks the current row: the accent tint (a tone bar on the labs look). Web only. */
  selected?: boolean;
  /**
   * The page this row points at is the one on screen (04-components.md G14):
   * `aria-current="page"` plus the selected look. Nav items are Links —
   * pair with `href`, not `onPress`.
   */
  current?: boolean;
  /** A real link destination (web); nav items use this instead of onPress. */
  href?: string;
}
