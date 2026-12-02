'use client';
// Renders once, after a segment has thrown, so it opts out of the React
// Compiler: memo caches would only add bytes.
'use no memo';
import { motifImage } from '@acme/assets/motif';
import { Button } from '@acme/ui/Button';
import { EmptyState } from '@acme/ui/EmptyState';
import { Main, Section } from '@acme/ui/tw';
import { recoveryBody, recoveryHeading, recoveryRetry } from '../copy/recovery';

/**
 * Web build of RecoveryScreen, rendered by apps/web app/error.tsx through its
 * lazy app/recovery-view.tsx, so none of it is in a route's first load. The
 * kit EmptyState with the Plainsawn `empty` motif and one retry button.
 * `retry` is Next's `reset`. The strings stay in the bundled copy deck: a
 * screen shown because something failed does not wait on another request.
 * The boundary reports the error; this screen never shows its message, which
 * can carry personal or order details.
 */
export function RecoveryScreen({ retry }: { retry: () => void }) {
  return (
    <Main className="flex-1 items-center justify-center bg-bg px-4 py-16">
      <Section role="alert" className="w-full max-w-content-wide">
        <EmptyState
          art={motifImage('empty')}
          titleLevel={1}
          title={recoveryHeading}
          description={recoveryBody}
          action={<Button title={recoveryRetry} onPress={retry} />}
        />
      </Section>
    </Main>
  );
}
