'use client';
import { Platform } from 'react-native';
import { motifImage } from '@acme/assets/motif';
import { EmptyState } from '@acme/ui/EmptyState';
import { LinkButton } from '@acme/ui/LinkButton';
import { View } from '@acme/ui/tw';
import { fetchPage } from '../content/load';
import { contentOrigin } from '../content/origin';
import { useLoad } from '../content/use-load';
import { notFoundCopy } from '../copy/not-found';
import { StorefrontPage } from './StorefrontPage';

type Words = { heading: string; body: string; action: { label: string; href: string }; secondary: { label: string; href: string } | null };

const FALLBACK: Words = {
  heading: notFoundCopy.heading,
  body: notFoundCopy.body,
  action: notFoundCopy.action,
  secondary: notFoundCopy.secondary,
};

/**
 * Shown for an address nothing answers. Words come from the Payload page
 * `not-found`; until it arrives, or if it cannot, the bundled copy deck
 * (copy/not-found.ts, which seeds that page) says the same thing.
 */
export function NotFoundScreen() {
  const { load } = useLoad(undefined, () => fetchPage(contentOrigin(), 'not-found', Platform.OS === 'web' ? 'web' : 'app'));
  const words = load.state === 'ready' ? fromPage(load.value) : FALLBACK;
  return (
    <StorefrontPage className="flex-1 bg-bg">
      <View className="w-full max-w-content-wide self-center px-4 pb-24 pt-8 md:px-10">
        <EmptyState
          art={motifImage('not-found')}
          titleLevel={1}
          title={words.heading}
          description={words.body}
          action={
            <View className="flex-row flex-wrap justify-center gap-3">
              <LinkButton href={words.action.href} title={words.action.label} />
              {words.secondary ? <LinkButton variant="outline" href={words.secondary.href} title={words.secondary.label} /> : null}
            </View>
          }
        />
      </View>
    </StorefrontPage>
  );
}

function fromPage(page: { hero: { heading: string; body: string; action: { label: string; href: string } | null } | null; sections: readonly { kind: string; action?: { label: string; href: string } }[] }): Words {
  const hero = page.hero;
  if (!hero?.action) return FALLBACK;
  const cta = page.sections.find((section) => section.kind === 'cta');
  return { heading: hero.heading, body: hero.body, action: hero.action, secondary: cta?.action ?? null };
}
