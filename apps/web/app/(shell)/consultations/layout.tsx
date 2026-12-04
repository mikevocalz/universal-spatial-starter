import type { ReactNode } from 'react';
import { requireBusinessModule } from '../../../lib/business';

/** Consultations and their video calls belong to the consultations module. */
export default function Layout({ children }: { children: ReactNode }) {
  requireBusinessModule('consultations');
  return children;
}
