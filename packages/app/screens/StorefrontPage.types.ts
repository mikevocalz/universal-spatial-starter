import type { ReactNode } from 'react';

export type StorefrontPageProps = {
  children: ReactNode;
  className?: string;
  contentContainerClassName?: string;
  contentInsetAdjustmentBehavior?: 'automatic' | 'scrollableAxes' | 'never' | 'always';
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
};
