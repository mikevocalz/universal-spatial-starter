import type { ReactNode } from 'react';
import { requireBusinessModule } from '../../../../../lib/business';

/** The configurator belongs to the configurator module: a business without it answers 404 here. */
export default function XRLayout({ children }: { children: ReactNode }) {
  requireBusinessModule('ar');
  return children;
}
