'use client';
import { Platform } from 'react-native';
import { Pressable, Text, View } from '@acme/ui/tw';
import { bentoCopy } from '../copy/bento';
import { BentoSectionView } from './BentoSection';
import { fetchPage } from './load';
import type { PageView } from './model';
import { contentOrigin } from './origin';
import { useLoad } from './use-load';

/** The first bento on a page, if it has one. */
export function routeBento(page: PageView) {
  for (const section of page.sections) if (section.kind === 'bento') return section;
  return null;
}

/**
 * The bento a route's `pages` doc carries (B4 on "spaces", B5 on "showroom",
 * B6 on "account", B7 on "studio-plus"), drawn where the screen puts it. The
 * route's own content never waits on it: with nothing published the bento is
 * left out, and a failed read leaves one line with a retry.
 */
export function RouteBento({ slug }: { slug: string }) {
  const { load, retry } = useLoad(undefined, () => fetchPage(contentOrigin(), slug, Platform.OS === 'web' ? 'web' : 'app'));
  if (load.state === 'loading') return <View aria-busy accessibilityLabel={bentoCopy.loading} className="h-96 w-full bg-surface-sunken" />;
  if (load.state === 'error') {
    return (
      <View className="w-full flex-row flex-wrap items-center gap-4 border-t border-border pt-5">
        <Text role="status" className="font-sans text-base text-text-muted">{bentoCopy.failed}</Text>
        <Pressable role="button" onPress={retry} className="min-h-11 justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          <Text className="font-sans text-base font-semibold text-text underline">{bentoCopy.retry}</Text>
        </Pressable>
      </View>
    );
  }
  const section = load.state === 'ready' ? routeBento(load.value) : null;
  return section ? <BentoSectionView section={section} /> : null;
}
