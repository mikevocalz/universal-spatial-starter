import type { ReactNode } from 'react';

/**
 * Wrap the add-to-bag button. After the bag accepts the item, call
 * `motionRecipes.launchToBag(id)`.
 */
export interface AddToBagOriginProps {
  id: string;
  className?: string;
  children?: ReactNode;
}

export interface BagCountAnchorProps {
  /** The count badge; it bumps when a token lands. */
  children?: ReactNode;
  className?: string;
}
