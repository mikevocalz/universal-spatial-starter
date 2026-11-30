import { MembershipProvider } from '@acme/app/providers/membership';
import type { ReactNode } from 'react';

/** The configurator reads Studio+ for the lighting simulation and high-resolution design sheets (W9 PremiumGate), as Spaces does. */
export default function ConfigureLayout({ children }: { children: ReactNode }) {
  return <MembershipProvider>{children}</MembershipProvider>;
}
