import type { ReactNode } from 'react';
import { requireBusinessModule } from '../../../../lib/business';

/** Membership and its plans belong to the membership module. */
export default function Layout({ children }: { children: ReactNode }) {
  requireBusinessModule('membership');
  return children;
}
