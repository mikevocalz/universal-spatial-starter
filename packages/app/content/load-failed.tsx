'use client';

import { Button } from '@acme/ui/Button';
import { H1, P, Section } from '@acme/ui/tw';
import { contentCopy } from './copy';

/** The read failed: say so, keep the bag, offer the retry. */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Section aria-labelledby="content-failed" className="w-full max-w-content-measure gap-4 self-center px-4 pt-12 md:px-10">
      <H1 id="content-failed" className="my-0 font-display text-2xl font-semibold text-text">{contentCopy.loadFailedHeading}</H1>
      <P className="my-0 font-sans text-lg text-text-muted">{contentCopy.loadFailedBody}</P>
      <Button title={contentCopy.retry} onPress={onRetry} className="self-start" />
    </Section>
  );
}
