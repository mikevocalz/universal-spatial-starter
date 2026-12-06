import type { ReactNode } from 'react';
import { requireBusinessModule } from '../../../../../lib/business';

/** Only businesses that enable room placement expose this route. */
export default function XRLayout({ children }: { children: ReactNode }) {
  requireBusinessModule('ar');
  return children;
}
