import { MembershipProvider } from '@acme/app/providers/membership';
import type { ReactNode } from 'react';

/** Spaces reads Studio+ for the room limit and the advanced editor (PremiumGate), as Account does. */
export default function SpacesLayout({ children }: { children: ReactNode }) {
  return <MembershipProvider>{children}</MembershipProvider>;
}
