import type { ReactNode } from 'react';
import { requireBusinessModule } from '../../../lib/business';

/** The Inbox and its conversations belong to the inbox module. */
export default function Layout({ children }: { children: ReactNode }) {
  requireBusinessModule('inbox');
  return children;
}
