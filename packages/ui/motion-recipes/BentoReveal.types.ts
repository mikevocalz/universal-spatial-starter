import type { ReactNode } from 'react';

export interface BentoRevealProps {
  /** Number of modules; each `BentoRevealItem` index must be below it. */
  count: number;
  /** The grid itself: spans, gaps and the compact single-column order. */
  className?: string;
  children?: ReactNode;
}

export interface BentoRevealItemProps {
  /** Reading order; the stagger follows it. */
  index: number;
  className?: string;
  children?: ReactNode;
}
