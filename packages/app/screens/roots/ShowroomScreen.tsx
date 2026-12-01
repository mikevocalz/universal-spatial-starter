'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { analytics } from '@acme/analytics/client';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, P, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { StorefrontMediaMotion } from '../StorefrontMediaMotion';
import { contentOrigin } from '../../content/origin';
import { photoSource } from '../../content/photo-source';
import { LoadFailed } from '../../content/states';
import { useLoad } from '../../content/use-load';
import { showroomCopy } from '../../copy/showroom';
import { fetchShowroom, type ShowroomRoom } from '../../showroom/model';
import { RootEmptyState } from './RootEmptyState';
import { RouteBento } from '../../content/RouteBento';

/** The Showroom tab: every published curated room, each opening its tour. */
export function ShowroomScreen() {
  useEffect(() => {
    analytics.capture('showroom_viewed');
  }, []);
  const { load, retry } = useLoad(undefined, () => fetchShowroom(contentOrigin()));
  if (load.state === 'error') {
    return (
      <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
        <LoadFailed onRetry={retry} />
      </StorefrontPage>
    );
  }
  if (load.state === 'ready' && load.value.length === 0) return <RootEmptyState id="showroom" copy={showroomCopy} exit="shop" />;
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="w-full max-w-content-wide gap-10 self-center px-4 pb-24 pt-8 md:px-10">
      {Platform.OS === 'web' ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{showroomCopy.title}</H1> : null}
      <P className="my-0 max-w-content-measure font-sans text-lg text-text-muted">{showroomCopy.intro}</P>
      {/* B5 (STORE-CONTRACT.md §5.2): three or more published rooms, above the list. */}
      {load.state === 'ready' && load.value.length >= 3 ? <RouteBento slug="showroom" /> : null}
      {load.state === 'ready' ? (
        <View role="list" className="gap-10 md:flex-row md:flex-wrap">
          {load.value.map((room) => (
            <RoomCard key={room.slug} room={room} featured={Platform.OS === 'web' && load.value.length === 1} />
          ))}
        </View>
      ) : (
        <View aria-busy className="gap-10 md:flex-row">
          <View className="aspect-[3/2] w-full bg-surface-sunken md:flex-1" />
          <View className="aspect-[3/2] w-full bg-surface-sunken md:flex-1" />
        </View>
      )}
    </StorefrontPage>
  );
}

function RoomCard({ room, featured }: { room: ShowroomRoom; featured: boolean }) {
  const headingId = `showroom-${room.slug}`;
  return (
    <View role="listitem" className={featured ? "w-full" : "w-full md:min-w-0 md:max-w-xl md:flex-1 md:basis-[40%]"}>
      <Link href={`/showroom/${encodeURIComponent(room.slug)}`} aria-label={showroomCopy.roomLink(room.title)}>
        <Section aria-labelledby={headingId} className={`gap-3 in-focus-visible:outline-2 in-focus-visible:outline-offset-4 in-focus-visible:outline-focus ${featured ? "bg-surface-sunken md:flex-row md:items-center md:gap-8" : ""}`}>
          <StorefrontMediaMotion mode={featured ? "editorial" : "card"} className={featured ? "w-full md:w-[62%]" : "w-full"}>
            {room.hero ? (
              <Photo
                image={photoSource(room.hero)}
                alt={room.hero.alt}
                className="aspect-[3/2] w-full bg-surface-sunken"
                sizes={featured ? "(min-width: 48rem) 58vw, 100vw" : "(min-width: 48rem) 45vw, 100vw"}
              />
            ) : <View className="aspect-[3/2] w-full bg-surface-sunken" />}
          </StorefrontMediaMotion>
          <View className={featured ? "min-w-0 flex-1 gap-3 px-4 pb-6 md:pr-8 md:pb-0" : "gap-3"}>
            <H2 id={headingId} className="my-0 font-display text-2xl font-semibold text-text">{room.title}</H2>
            <P className="my-0 font-sans text-base text-text-muted">{room.summary}</P>
            <View className="flex-row items-center justify-between gap-4">
              <Text className="font-sans text-sm text-text-muted">{showroomCopy.pieceCount(room.pieces.length)}</Text>
              <Text className="font-sans text-sm font-semibold text-accent underline">{showroomCopy.openTour}</Text>
            </View>
          </View>
        </Section>
      </Link>
    </View>
  );
}
