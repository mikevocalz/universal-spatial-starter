'use client';
import { Suspense, useEffect } from 'react';
import { Platform } from 'react-native';
import { analytics } from '@acme/analytics/client';
import { LoadingSkeletonBlock } from '@acme/ui/LoadingSkeletonBlock';
import { H1, P, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { contentOrigin } from '../../content/origin';
import { LoadFailed } from '../../content/load-failed';
import { useLoad } from '../../content/use-load';
import { loadFailedCopyFor, showroomCopyFor } from '../../copy/storefront-interface-localized';
import { useStorefrontLanguage } from './use-storefront-language';
import { fetchShowroom } from '../../showroom/model';
import { RootEmptyState } from './RootEmptyState';
import { ShowroomRoomCards } from './showroom-room-cards-entry';

/** The Showroom tab: every published curated room, each opening its tour. */
export function ShowroomScreen() {
  const language = useStorefrontLanguage();
  const showroomCopy = showroomCopyFor(language);
  useEffect(() => {
    analytics.capture('showroom_viewed');
  }, []);
  const { load, retry } = useLoad(undefined, () => fetchShowroom(contentOrigin()));
  if (load.state === 'error') {
    return (
      <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
        <LoadFailed copy={loadFailedCopyFor(language)} onRetry={retry} />
      </StorefrontPage>
    );
  }
  if (load.state === 'ready' && load.value.length === 0) return <RootEmptyState id="showroom" copy={showroomCopy} exit="shop" />;
  const skeleton = (
    <View aria-busy className="gap-10 md:flex-row">
      <LoadingSkeletonBlock className="aspect-[3/2] w-full md:flex-1" />
      <LoadingSkeletonBlock className="aspect-[3/2] w-full md:flex-1" />
    </View>
  );
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="w-full max-w-content-wide gap-10 self-center px-4 pb-24 pt-8 md:px-10">
      <View {...(Platform.OS === 'web' ? { lang: language } : {})} className="gap-3 border-b border-border pb-5">
        {Platform.OS === 'web' ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{showroomCopy.title}</H1> : null}
        <P className="my-0 max-w-content-measure font-sans text-lg text-text-muted">{showroomCopy.intro}</P>
      </View>
      {load.state === 'ready' ? (
        <Suspense fallback={skeleton}><ShowroomRoomCards copy={showroomCopy} rooms={load.value} /></Suspense>
      ) : skeleton}
    </StorefrontPage>
  );
}
