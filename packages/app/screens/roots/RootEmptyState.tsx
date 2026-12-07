'use client';
import type { ReactNode } from 'react';
import { H2, P, Section } from '@acme/ui/tw';
import { StorefrontSectionPage } from '../StorefrontSectionPage';
import { entryPath, type NavEntryId } from '../../navigation/registry';
import { RouteButton } from '../account/route-button';
import { MotifArt } from '../motif-art';

export interface RootEmptyCopy {
  readonly title: string;
  readonly emptyHeading: string;
  readonly emptyBody: string;
  readonly emptyAction: string;
}

// The `empty` motif's proportions (packages/assets/motif, 640 × 400).
const ART_RATIO = 640 / 400;

/**
 * A tab root or header-action screen before its workstream fills it: what the
 * screen will hold, and one live route to go to instead, under the Plainsawn
 * `empty` motif (decorative, a source per scheme). Native shows the
 * title in the stack header; web has no stack header, so the page carries it
 * as its h1.
 */
export function RootEmptyState({ id, copy, exit, children }: { id: NavEntryId; copy: RootEmptyCopy; exit: NavEntryId; children?: ReactNode }) {
  const headingId = `${id}-empty-heading`;
  return (
    <StorefrontSectionPage title={copy.title} cover={<MotifArt name="empty" ratio={ART_RATIO} className="w-24 md:w-40" />}>
      <Section aria-labelledby={headingId} className="gap-4">
        <H2 id={headingId} className="my-0 font-display text-2xl font-semibold text-text">{copy.emptyHeading}</H2>
        <P className="my-0 font-sans text-lg text-text-muted">{copy.emptyBody}</P>
        {children}
        <RouteButton href={entryPath(exit)} title={copy.emptyAction} />
      </Section>
    </StorefrontSectionPage>
  );
}
