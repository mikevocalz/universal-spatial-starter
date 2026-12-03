import { MembershipProvider } from '@acme/app/providers/membership';
import type { ReactNode } from 'react';
import { requireBusinessModule } from '../../../../../lib/business';

/** The configurator belongs to the configurator module. It reads Studio+ for the lighting simulation and high-resolution design sheets (W9 PremiumGate), as Spaces does. */
export default function ConfigureLayout({ children }: { children: ReactNode }) {
  requireBusinessModule('configurator');
  return <MembershipProvider>{children}</MembershipProvider>;
}
