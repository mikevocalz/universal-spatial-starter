import type { ReactNode } from 'react';

/**
 * The card side. Wrap the card's picture. It records where the picture sits
 * when the card is pressed (web: a click on the enclosing link; native: a
 * touch ending on the picture). A custom press handler can also call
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
