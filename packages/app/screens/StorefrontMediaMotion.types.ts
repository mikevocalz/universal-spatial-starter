import type { ReactNode } from 'react';

export type StorefrontMediaMotionProps = {
  children: ReactNode;
  className?: string;
  /** Editorial images settle as they enter view; catalog cards only respond to intent. */
  mode: 'editorial' | 'card' | 'gallery';
  revision?: string | number;
};
