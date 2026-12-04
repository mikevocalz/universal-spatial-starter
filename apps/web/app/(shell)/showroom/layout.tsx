import type { ReactNode } from 'react';
import { requireBusinessModule } from '../../../lib/business';

/** The showroom and its rooms belong to the showroom module. */
export default function Layout({ children }: { children: ReactNode }) {
  requireBusinessModule('showroom');
  return children;
}
