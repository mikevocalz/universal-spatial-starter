import type { ReactNode } from 'react';

export interface ImageRevealProps {
  /** Size and crop the frame here (aspect ratio, width). The picture fills it. */
  className?: string;
  /** The picture: an `Image` from @acme/ui sized to fill. */
  children?: ReactNode;
}
