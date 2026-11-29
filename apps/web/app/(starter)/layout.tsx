import NextTopLoader from 'nextjs-toploader';
import { AppShell } from '@acme/app/screens/AppShell';
import '../globals.css';

/**
 * The starter's five demo routes: the drawer, rail and tab shell, plus the
 * top loader. Storefront routes sit outside this group, so their first-load
 * JS carries neither (docs/evidence/W1/PERF.md, "Gate re-measure").
 */
export default function StarterLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <NextTopLoader color="var(--color-accent)" height={3} showSpinner={false} />
      <AppShell>{children}</AppShell>
    </>
  );
}
