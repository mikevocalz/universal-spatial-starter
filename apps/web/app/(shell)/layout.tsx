import NextTopLoader from 'nextjs-toploader';
import { shellModel } from '@acme/app/navigation/shell-model';
import { WebShell } from '@acme/app/screens/shell/WebShell';
import { labsEnabled } from '../../lib/labs';
import '../globals.css';

/**
 * Every route the shell frames: the five tab roots, the header actions and
 * the starter labs. One layout, so moving between them keeps the shell, the
 * drawer state and the rail mounted. The W1 storefront direction routes sit
 * outside this group, so their first-load JS carries neither the shell nor
 * the top loader (docs/evidence/W1/PERF.md, "Gate re-measure").
 *
 * The shell model is built here, on the server, and reaches WebShell as RSC
 * data, so the navigation registry stays out of the client bundle.
 */
const context = { app: 'web' as const, flags: { labs: labsEnabled } };
const model = shellModel({ ...context, session: null });
const signedInModel = shellModel({ ...context, session: { roles: [] } });

export default function ShellLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <NextTopLoader color="var(--color-accent)" height={3} showSpinner={false} />
      <WebShell model={model} signedInModel={signedInModel}>{children}</WebShell>
    </>
  );
}
