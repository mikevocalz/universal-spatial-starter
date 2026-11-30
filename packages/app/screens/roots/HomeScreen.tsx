'use client';

import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { H1, P, Pressable, ScrollView, Text, View } from '@acme/ui/tw';
import { contentOrigin } from '../../content/origin';
import { PageSections } from '../../content/PageSections';
import { LoadFailed, PageSkeleton } from '../../content/states';
import { useLoad } from '../../content/use-load';
import { commerceClient } from '../../storefront/bag';
import { fetchHome, hasShowroomAction } from './home-model';

const action = 'min-h-12 justify-center self-start border border-border px-6 hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

function HomeLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href}>
      <View className={action}>
        <Text className="font-sans text-base font-semibold text-text">{label}</Text>
      </View>
    </Link>
  );
}

/** The Atelier storefront's editorial landing page, not the Showcase or the Shop catalog. */
export function HomeScreen() {
  const { load, retry } = useLoad(undefined, () => fetchHome(
    contentOrigin(),
    Platform.OS === 'web' ? 'web' : 'app',
    async (handle) => (await commerceClient()).products.byHandle(handle),
  ));
  const home = load.state === 'ready' ? load.value : null;
  return (
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled">
      {home ? <PageSections page={home.page} /> : null}
      {load.state === 'loading' ? <PageSkeleton /> : null}
      {load.state === 'error' ? <LoadFailed onRetry={retry} /> : null}
      <View className="w-full max-w-content-wide gap-4 self-center px-4 pb-24 pt-8 md:px-10">
        {load.state === 'missing' ? (
          <>
            <H1 className="my-0 font-display text-4xl font-bold text-text">Atelier</H1>
            <P className="my-0 font-sans text-base text-text-muted">The latest edit is not published yet.</P>
          </>
        ) : null}
        {home?.incompleteFeaturedProducts ? (
          <>
            <P accessibilityLiveRegion="polite" className="my-0 font-sans text-base text-text-muted">Some featured pieces couldn’t load.</P>
            <Pressable role="button" onPress={retry} className={action}>
              <Text className="font-sans text-base font-semibold text-text">Retry featured pieces</Text>
            </Pressable>
          </>
        ) : null}
        <View className="flex-row flex-wrap gap-3">
          <HomeLink href="/shop" label="Shop furniture" />
          {home && hasShowroomAction(home.page) ? null : <HomeLink href="/showroom" label="Visit the showroom" />}
        </View>
      </View>
    </ScrollView>
  );
}
