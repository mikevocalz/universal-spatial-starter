import type { ReactNode } from 'react';
import { requireBusinessModule } from '../../../lib/business';

/** Saved products belong to the wishlist module. */
export default function Layout({ children }: { children: ReactNode }) {
  requireBusinessModule('wishlist');
  return children;
}
