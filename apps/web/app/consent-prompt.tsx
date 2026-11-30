'use client';
// The web first-visit consent prompt. Same design, copy and behaviour as the
// native one (packages/app/screens/consent/ConsentPrompt.tsx), drawn in plain
// DOM with @acme/theme token classes. Why not the kit's components here: this
// file ships in a lazy chunk, and any kit module it shared with the shell
// made Turbopack re-split the shell's first-load chunks, adding ~0.5 KB gzip
// to every route (docs/analytics/posthog.md, "Bundle cost"). The buttons
// redraw the kit's outline Button (leaf, sm): a night face in a 2px leaf
// frame with the bottom-right corner cut, over a leaf depth plate.
import type { MouseEvent, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAnalyticsConsent, useSensitiveScreen } from '@acme/analytics/client';
import { privacyCopy } from '@acme/app/copy/privacy';

const HEADING_ID = 'consent-prompt-heading';
/** entryPath('account-privacy'); a literal so this chunk does not pull in the registry (consent-dock.test.ts checks it). */
export const PRIVACY_PATH = '/account/privacy';

// The kit's corner cut for a `sm` button (cut 10px, bottom-right), and the
// same shape inset by the 2px frame (cut shortened by 2 * (sqrt 2 - 1)).
// Fixed geometry, so it lives in the class list rather than a style prop.
const CUT = '[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]';
const CUT_INNER = '[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_9.17px),calc(100%_-_9.17px)_100%,0_100%)]';

function OutlineButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative min-h-11 flex-1 cursor-pointer border-0 bg-transparent p-0 transition-transform duration-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-bg active:translate-x-[3px] active:translate-y-[3px] motion-reduce:transition-none md:flex-none"
    >
      <span aria-hidden className={`pointer-events-none absolute inset-0 translate-x-1 translate-y-1 bg-leaf-900 ${CUT}`} />
      <span className={`relative block h-full bg-leaf-500 p-0.5 ${CUT}`}>
        <span
          className={`flex h-full min-h-10 items-center justify-center bg-ink-950 px-5 py-2.5 font-display text-sm tracking-wide whitespace-nowrap text-leaf-400 md:text-base ${CUT_INNER}`}
        >
          {children}
        </span>
      </span>
    </button>
  );
}

/**
 * A docked panel between the page and the tab bar, never an overlay: it
 * covers nothing, takes no focus and blocks nothing. Both answers are the
 * same control, side by side, and either one closes it for good.
 */
export function ConsentPrompt() {
  const [, setConsent] = useAnalyticsConsent();
  // Consent screens are replay-sensitive (and nothing records before consent anyway).
  useSensitiveScreen(true);
  const router = useRouter();
  // Client-side navigation for a plain click; modified clicks (new tab) keep the browser's default.
  const openPrivacy = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    router.push(PRIVACY_PATH);
  };
  return (
    <section aria-labelledby={HEADING_ID} data-ph-no-capture className="w-full shrink-0 border-t border-border bg-surface-raised px-4 py-3 md:px-6">
      <div className="mx-auto flex w-full max-w-content-wide flex-col gap-3 md:flex-row md:items-center md:gap-6">
        <div className="flex min-w-0 flex-col gap-1 md:flex-1">
          <h2 id={HEADING_ID} className="m-0 font-sans text-base font-semibold text-text">
            {privacyCopy.promptHeading}
          </h2>
          <p className="m-0 font-sans text-sm text-text-muted">{privacyCopy.promptBody}</p>
          {/* An <a> with the router, not next/link: next/link would be one more module shared with the shell. */}
          <a
            href={PRIVACY_PATH}
            onClick={openPrivacy}
            className="flex min-h-11 items-center self-start font-sans text-sm font-semibold text-accent underline focus-visible:outline-2 focus-visible:outline-focus"
          >
            {privacyCopy.promptMore}
          </a>
        </div>
        <div className="flex flex-row gap-3">
          <OutlineButton onClick={() => setConsent('denied')}>{privacyCopy.promptDecline}</OutlineButton>
          <OutlineButton onClick={() => setConsent('granted')}>{privacyCopy.promptAccept}</OutlineButton>
        </div>
      </div>
    </section>
  );
}
