import { MembershipProvider } from '@acme/app/providers/membership';

/**
 * Membership state for /account and the membership screens only. The other
 * shell routes never read it, so their first-load JS carries none of it
 * (docs/perf/budgets.json). A PremiumGate on another route needs this
 * provider above it: mount it in that route's layout the same way.
 * Billing starts only on a screen that reads it.
 */
export default function AccountLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <MembershipProvider>{children}</MembershipProvider>;
}
