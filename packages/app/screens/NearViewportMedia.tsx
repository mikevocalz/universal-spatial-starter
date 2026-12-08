import type { ReactNode } from 'react';

/** Native keeps its existing image-loading behavior. */
export function NearViewportMedia({ children }: { children: ReactNode; className: string }) {
  return children;
}
