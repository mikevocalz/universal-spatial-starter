import { MembershipProvider } from '@acme/app/providers/membership';
import type { ReactNode } from 'react';

/** The Studio+ page shows the store price and whether this account is a member, as Account does. */
export default function StudioPlusLayout({ children }: { children: ReactNode }) {
  return <MembershipProvider>{children}</MembershipProvider>;
}
