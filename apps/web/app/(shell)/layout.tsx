import NextTopLoader from 'nextjs-toploader';
import { WebShell } from '@acme/app/screens/shell/WebShell';
import { labsEnabled } from '../../lib/labs';
import '../globals.css';

/**
 * Every route the shell frames: the five tab roots, the header actions and
 * the starter labs. One layout, so moving between them keeps the shell, the
 * drawer state and the rail mounted. The W1 storefront direction routes sit
 * outside this group, so their first-load JS carries neither the shell nor
 * the top loader (docs/evidence/W1/PERF.md, "Gate re-measure").
 */
export default function ShellLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <NextTopLoader color="var(--color-accent)" height={3} showSpinner={false} />
      <WebShell labs={labsEnabled}>{children}</WebShell>
    </>
  );
}
