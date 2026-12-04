import { MembershipProvider } from '@acme/app/providers/membership';
import type { ReactNode } from 'react';
import { requireBusinessModule } from '../../../lib/business';

/** Spaces belongs to the spaces module. It reads Studio+ for the room limit and the advanced editor (PremiumGate), as Account does. */
export default function SpacesLayout({ children }: { children: ReactNode }) {
  requireBusinessModule('spaces');
  return <MembershipProvider>{children}</MembershipProvider>;
}
