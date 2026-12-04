import type { ReactNode } from 'react';
import { requireBusinessModule } from '../../../lib/business';

/** Returns and exchanges belong to the returns module. */
export default function Layout({ children }: { children: ReactNode }) {
  requireBusinessModule('returns');
  return children;
}
