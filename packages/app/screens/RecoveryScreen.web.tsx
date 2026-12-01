'use client';
// Renders once, after a segment has thrown, so it opts out of the React
// Compiler: memo caches would only add bytes.
'use no memo';
import { Main as DomMain, Section as DomSection, H1 as DomH1, Paragraph as DomParagraph, Button as DomButton } from '@acme/ui/html/elements';
import { recoveryBody, recoveryHeading, recoveryRetry } from '../copy/recovery';

/**
 * Web build of RecoveryScreen, rendered by apps/web app/error.tsx (through
 * its lazy app/recovery-view.tsx). Plain elements with the same theme tokens
 * as the native screen, so the recovery chunk does not need react-native-web,
 * which /_not-found and other light routes never load.
 * `retry` is Next's `reset`. The boundary reports the error; this screen
 * never shows its message, which can carry personal or order details.
 */
export function RecoveryScreen({ retry }: { retry: () => void }) {
  return (
    <DomMain className="flex flex-1 items-center justify-center bg-bg px-4 py-16">
      <DomSection role="alert" aria-labelledby="recovery-heading" className="flex w-full max-w-content-measure flex-col gap-4">
        <DomH1 id="recovery-heading" className="my-0 font-display text-3xl font-bold text-text">
          {recoveryHeading}
        </DomH1>
        <DomParagraph className="my-0 font-sans text-lg text-text-muted">{recoveryBody}</DomParagraph>
        <DomButton
          type="button"
          onClick={retry}
          className="min-h-12 cursor-pointer self-start border-0 bg-cta px-7 font-sans text-base font-semibold text-on-cta hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {recoveryRetry}
        </DomButton>
      </DomSection>
    </DomMain>
  );
}
