import type { ReactNode } from 'react';

export interface ShowcaseScrollProps {
  className?: string;
  contentContainerClassName?: string;
  children?: ReactNode;
}

export interface ShowcaseHeroProps {
  /** Decorative layer behind the copy. */
  media: ReactNode;
  children?: ReactNode;
}
