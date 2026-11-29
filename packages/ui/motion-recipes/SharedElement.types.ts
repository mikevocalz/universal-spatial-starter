import type { ReactNode } from 'react';

/**
 * The card side. Wrap the card's picture; in the press handler call
 * `motionRecipes.captureSharedElement(id)` before navigating.
 */
export interface SharedElementSourceProps {
  id: string;
  className?: string;
  children?: ReactNode;
}

export interface SharedElementTargetProps {
  /** The same id the card's source used. */
  id: string;
  /** Size the destination here; the picture fills it. */
  className?: string;
  children?: ReactNode;
}
