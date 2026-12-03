'use client';
import type { ReactNode } from 'react';
import { Platform } from 'react-native';
import { H1, H2, P, Section } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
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
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="w-full max-w-content-wide gap-10 self-center px-4 pb-24 pt-8 md:px-10">
      {Platform.OS === 'web' ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{copy.title}</H1> : null}
      <Section aria-labelledby={headingId} className="max-w-content-measure gap-4 border-t border-border pt-8">
        <MotifArt name="empty" ratio={ART_RATIO} className="max-w-content-form" />
        <H2 id={headingId} className="my-0 font-display text-2xl font-semibold text-text">{copy.emptyHeading}</H2>
        <P className="my-0 font-sans text-lg text-text-muted">{copy.emptyBody}</P>
        {children}
        <RouteButton href={entryPath(exit)} title={copy.emptyAction} />
      </Section>
    </StorefrontPage>
  );
}
