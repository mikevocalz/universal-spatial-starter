'use client';
import { Link } from 'solito/link';
import { canEnterShowroom, ShowroomImmersive } from '@acme/spatial/showroom';
import { useInstanceStore, useStore } from '@acme/ui';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, H3, Main, P, ScrollView, Section, Text, View } from '@acme/ui/tw';
import { contentOrigin } from '../content/origin';
import { ModelStage } from '../content/ModelStage';
import { photoSource } from '../content/PageSections';
import { LoadFailed, PageSkeleton } from '../content/states';
import { useLoad } from '../content/use-load';
import { showroomCopy } from '../copy/showroom';
import { entryPath } from '../navigation/registry';
import { ActionButton } from '../screens/account/parts';
import { fetchShowroomRoom, type ShowroomPiece, type ShowroomRoom } from './model';

const LINK =
  'min-h-12 items-center justify-center border-2 border-text-muted bg-surface-raised px-5 in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus';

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
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {body}
    </ScrollView>
  );
}

function Missing() {
  return (
    <Section aria-labelledby="showroom-missing" className="w-full max-w-content-measure gap-4 self-center px-4 pt-12 md:px-10">
      <H2 id="showroom-missing" className="my-0 font-display text-2xl font-semibold text-text">{showroomCopy.missingHeading}</H2>
      <P className="my-0 font-sans text-lg text-text-muted">{showroomCopy.missingBody}</P>
      <Link href={entryPath('showroom')}>
        <View className="min-h-12 items-center justify-center self-start bg-cta px-7 in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus">
          <Text className="font-sans text-base font-semibold text-on-cta">{showroomCopy.backToShowroom}</Text>
        </View>
      </Link>
    </Section>
  );
}

function RoomBody({ room }: { room: ShowroomRoom }) {
  const immersive = useInstanceStore(() => ({ open: false }));
  const open = useStore(immersive, (s) => s.open);
  const inThreeD = room.pieces.flatMap((p) => (p.model ? [{ key: p.handle, model: p.model, widthM: p.widthM }] : []));

  if (open) return <View className="h-full min-h-screen w-full"><ShowroomImmersive pieces={inThreeD} onExit={() => immersive.setState({ open: false })} /></View>;

  return (
    <Main className="w-full max-w-content-wide gap-14 self-center px-4 pb-24 pt-8 md:px-10">
      <View className="gap-6">
        {room.hero ? <Photo image={photoSource(room.hero)} alt={room.hero.alt} className="aspect-[3/2] w-full bg-surface-sunken md:aspect-[21/9]" sizes="100vw" priority /> : null}
        <View className="max-w-content-measure gap-3">
          <H1 className="my-0 font-display text-4xl font-bold leading-none text-text md:text-5xl">{room.title}</H1>
          <P className="my-0 font-sans text-lg leading-relaxed text-text">{room.summary}</P>
        </View>
        {canEnterShowroom() && inThreeD.length > 0 ? (
          <View className="gap-2">
            <ActionButton title={showroomCopy.inThreeD} onPress={() => immersive.setState({ open: true })} />
            <Text className="font-sans text-sm text-text-muted">{showroomCopy.headsetNote}</Text>
          </View>
        ) : null}
      </View>

      {room.tour.length > 0 ? (
        <Section aria-labelledby="showroom-tour" className="gap-8">
          <H2 id="showroom-tour" className="my-0 font-display text-2xl font-semibold text-text">{showroomCopy.tourHeading}</H2>
          <View role="list" className="gap-12">
            {room.tour.map((stop, i) => (
              <View role="listitem" key={stop.key} className={`gap-5 md:items-center ${i % 2 === 0 ? 'md:flex-row' : 'md:flex-row-reverse'}`}>
                <Photo image={photoSource(stop.image)} alt={stop.image.alt} className="aspect-[4/3] w-full bg-surface-sunken md:basis-7/12" sizes="(min-width: 48rem) 55vw, 100vw" />
                <View className="gap-2 md:flex-1">
                  <Text className="font-sans text-sm tabular-nums text-text-muted">{showroomCopy.tourStop(i + 1, room.tour.length)}</Text>
                  <H3 className="my-0 font-display text-xl font-semibold text-text">{stop.heading}</H3>
                  <P className="my-0 font-sans text-base leading-relaxed text-text">{stop.body}</P>
                </View>
              </View>
            ))}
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
    </Main>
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
          <Link href={`/products/${piece.handle}`}>
            <View className={LINK}>
              <Text className="font-sans text-base font-semibold text-text">{showroomCopy.viewProduct}</Text>
            </View>
          </Link>
          {piece.model ? (
            <Link href={`/products/${piece.handle}/configure`}>
              <View className={LINK}>
                <Text className="font-sans text-base font-semibold text-text">{showroomCopy.configure}</Text>
              </View>
            </Link>
          ) : null}
        </View>
      </View>
    </View>
  );
}
