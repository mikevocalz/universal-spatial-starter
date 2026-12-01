import type { ReactElement } from 'react';
/** Contextual help for a single, already-accessible anchor. Interactive content belongs in a popover, not a tooltip. */
export interface TooltipProps {
  label: string;
  children: ReactElement;
  /** Used by touch-only platforms that provide an explicit help affordance. */
  helpLabel?: string;
}
