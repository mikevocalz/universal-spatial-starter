'use client';
import type { ReactNode } from 'react';
import { Badge } from '@acme/ui/Badge';
import { LinkButton } from '@acme/ui/LinkButton';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, H3, P, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../screens/StorefrontPage';
import { StorefrontMediaMotion } from '../screens/StorefrontMediaMotion';
import { contentOrigin } from '../content/origin';
import type { ImageRef } from '../content/model';
import { ModelStage } from '../content/ModelStage';
import { photoSource } from '../content/photo-source';
import { LoadFailed } from '../content/load-failed';
import { PageSkeleton } from '../content/states';
import { useLoad } from '../content/use-load';
import { showroomCopy } from '../copy/showroom';
import { entryPath } from '../navigation/registry';
import { fetchShowroomRoom, type ShowroomPiece, type ShowroomRoom } from './model';
import { RoomPresentation } from './RoomPresentation';

/**
 * One curated room: its photograph, the tour through it stop by stop, and
 * each piece with its approved 3D model. On a Meta Horizon headset the
 * customer can step into the room, with every piece at full size.
 */
export function ShowroomRoomScreen({ slug }: { slug: string }) {
  const { load, retry } = useLoad(undefined, () => fetchShowroomRoom(contentOrigin(), slug));
  let body;
  if (load.state === 'ready') body = <RoomBody room={load.value} />;
  else if (load.state === 'error') body = <LoadFailed onRetry={retry} />;
  else if (load.state === 'missing') body = <Missing />;
  else body = <PageSkeleton />;
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {body}
    </StorefrontPage>
  );
}

function Missing() {
  return (
    <Section aria-labelledby="showroom-missing" className="w-full max-w-content-measure gap-4 self-center px-4 pt-12 md:px-10">
      <H1 id="showroom-missing" className="my-0 font-display text-2xl font-semibold text-text">{showroomCopy.missingHeading}</H1>
      <P className="my-0 font-sans text-lg text-text-muted">{showroomCopy.missingBody}</P>
      <LinkButton href={entryPath('showroom')} title={showroomCopy.backToShowroom} />
    </Section>
  );
}

const photoKey = (photo: ImageRef | null) => photo?.kind === 'remote' ? photo.url : photo?.key;

function RoomBody({ room }: { room: ShowroomRoom }) {
  return <RoomPresentation room={room}>{(controls) => <RoomTour room={room} presentationControls={controls} />}</RoomPresentation>;
}

function RoomTour({ room, presentationControls }: { room: ShowroomRoom; presentationControls: ReactNode }) {
  return (
    <View className="w-full max-w-content-wide gap-14 self-center px-4 pb-24 pt-8 md:px-10">
      <View className="gap-6">
        <View className="max-w-content-measure gap-3">
          <H1 className="my-0 font-display text-4xl font-bold leading-none text-text md:text-5xl">{room.title}</H1>
          <P className="my-0 font-sans text-lg leading-relaxed text-text">{room.summary}</P>
        </View>
        {room.hero ? (
          <StorefrontMediaMotion mode="editorial">
            <Photo image={photoSource(room.hero)} alt={room.hero.alt} className="aspect-[3/2] w-full bg-surface-sunken md:aspect-[21/9]" sizes="100vw" priority />
          </StorefrontMediaMotion>
        ) : null}
        {room.premium ? (
          <View className="gap-1">
            <Badge label={showroomCopy.premiumBadge} tone="accent" size="sm" />
            <Text className="font-sans text-sm text-text-muted">{showroomCopy.premiumNote}</Text>
          </View>
        ) : null}
        {presentationControls}
      </View>

      {room.tour.length > 0 ? (
        <Section aria-labelledby="showroom-tour" className="gap-8">
          <H2 id="showroom-tour" className="my-0 font-display text-2xl font-semibold text-text">{showroomCopy.tourHeading}</H2>
          <View role="list" className="gap-12">
            {room.tour.map((stop, i) => {
              // CMS sometimes reuses the cover on the first stop. Keep the authored
              // text but don't show the identical photograph twice back-to-back.
              const hasDistinctPhoto = photoKey(stop.image) !== photoKey(i === 0 ? room.hero : room.tour[i - 1]?.image ?? null);
              return (
                <View role="listitem" key={stop.key} className={`gap-5 ${hasDistinctPhoto
                  ? i % 2 === 0 ? 'md:flex-row md:items-center' : 'md:flex-row-reverse md:items-center'
                  : 'max-w-content-measure border-l border-border-strong pl-4'}`}>
                  {hasDistinctPhoto ? (
                    <StorefrontMediaMotion mode="editorial" className="w-full md:w-7/12 md:shrink-0">
                      <Photo image={photoSource(stop.image)} alt={stop.image.alt} className="aspect-[4/3] w-full bg-surface-sunken" sizes="(min-width: 48rem) 55vw, 100vw" />
                    </StorefrontMediaMotion>
                  ) : null}
                  <View className="gap-2 md:flex-1">
                    {room.tour.length > 1 ? <Text className="font-sans text-sm tabular-nums text-text-muted">{showroomCopy.tourStop(i + 1, room.tour.length)}</Text> : null}
                    <H3 className="my-0 font-display text-xl font-semibold text-text">{stop.heading}</H3>
                    <P className="my-0 font-sans text-base leading-relaxed text-text">{stop.body}</P>
                  </View>
                </View>
              );
            })}
          </View>
        </Section>
      ) : null}

      {room.pieces.length > 0 ? (
        <Section aria-labelledby="showroom-pieces" className="gap-6">
          <H2 id="showroom-pieces" className="my-0 font-display text-2xl font-semibold text-text">{showroomCopy.piecesHeading}</H2>
          <View role="list" className="gap-10">
            {room.pieces.map((piece) => (
              <PieceBlock key={piece.handle} piece={piece} />
            ))}
          </View>
        </Section>
      ) : null}
    </View>
  );
}

function PieceBlock({ piece }: { piece: ShowroomPiece }) {
  return (
    <View role="listitem" className="gap-4 border-t border-border pt-6 lg:flex-row lg:items-start">
      <View className="lg:basis-7/12">
        {piece.model ? (
          <ModelStage model={piece.model} title={piece.title} />
        ) : piece.image ? (
          <Photo image={photoSource(piece.image)} alt={piece.image.alt} className="aspect-[4/5] w-full bg-surface-sunken" sizes="(min-width: 64rem) 55vw, 100vw" />
        ) : null}
      </View>
      <View className="gap-3 lg:flex-1">
        {piece.collection ? <Text className="font-sans text-sm text-text-muted">{piece.collection}</Text> : null}
        <H3 className="my-0 font-display text-2xl font-semibold text-text">{piece.title}</H3>
        <View className="flex-row flex-wrap gap-3">
          <LinkButton variant="outline" href={`/products/${piece.handle}`} title={showroomCopy.viewProduct} />
          {piece.model ? (
            <LinkButton variant="outline" href={`/products/${piece.handle}/configure`} title={showroomCopy.configure} />
          ) : null}
        </View>
      </View>
    </View>
  );
}
