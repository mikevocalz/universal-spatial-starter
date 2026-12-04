import type { ReactNode } from 'react';
import { requireBusinessModule } from '../../../lib/business';

/** Delivery tracking belongs to the delivery-tracking module. */
export default function Layout({ children }: { children: ReactNode }) {
  requireBusinessModule('delivery-tracking');
  return children;
}
