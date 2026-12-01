'use client';
import { Link } from 'solito/link';
import { useRouter } from 'solito/navigation';
import { PremiumGate } from '@acme/entitlements/react';
import { canEnterShowroom, ShowroomImmersive } from '@acme/spatial/showroom';
import { useInstanceStore, useStore } from '@acme/ui';
import { ImageReveal } from '@acme/ui/motion-recipes';
import { Photo } from '@acme/ui/Photo';
import { H1, H2, H3, P, Pressable, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../screens/StorefrontPage';
import { StorefrontMediaMotion } from '../screens/StorefrontMediaMotion';
import { entitlementsTransport } from '../account/auth-client';
import { contentOrigin } from '../content/origin';
import type { ImageRef } from '../content/model';
import { ModelStage } from '../content/ModelStage';
import { photoSource } from '../content/photo-source';
import { LoadFailed, PageSkeleton } from '../content/states';
import { useLoad } from '../content/use-load';
import { showroomCopy } from '../copy/showroom';
import { entryPath } from '../navigation/registry';
import { ActionButton, LiveStatus } from '../screens/account/parts';
import { fetchPresentation, fetchShowroomRoom, type PresentationFailure, type PresentedPiece, type ShowroomPiece, type ShowroomRoom } from './model';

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
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      {body}
    </StorefrontPage>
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

const photoKey = (photo: ImageRef | null) => photo?.kind === 'remote' ? photo.url : photo?.key;

function RoomBody({ room }: { room: ShowroomRoom }) {
  const immersive = useInstanceStore<{ pieces: readonly PresentedPiece[] | null; opening: boolean; failure: PresentationFailure | null }>(() => ({ pieces: null, opening: false, failure: null }));
  const pieces = useStore(immersive, (s) => s.pieces);
  const opening = useStore(immersive, (s) => s.opening);
  const failure = useStore(immersive, (s) => s.failure);
  const inThreeD = room.pieces.some((p) => p.model !== null);

  // The pieces come from the presentation endpoint, which checks Studio+ for a premium room on the server.
  const enter = async () => {
    if (immersive.getState().opening) return;
    immersive.setState({ opening: true, failure: null });
    const result = await fetchPresentation(entitlementsTransport(), room.slug);
    immersive.setState(result.ok ? { opening: false, pieces: result.pieces } : { opening: false, failure: result.failure });
  };

  if (pieces) return <View className="h-full min-h-screen w-full"><ShowroomImmersive pieces={pieces} onExit={() => immersive.setState({ pieces: null })} /></View>;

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
            <Text className="font-sans text-sm font-semibold text-accent">{showroomCopy.premiumBadge}</Text>
            <Text className="font-sans text-sm text-text-muted">{showroomCopy.premiumNote}</Text>
          </View>
        ) : null}
        {canEnterShowroom() && inThreeD ? (
          <View className="gap-2">
            {room.premium ? (
              <PremiumEnter opening={opening} onEnter={() => void enter()} />
            ) : (
              <ActionButton title={opening ? showroomCopy.opening : showroomCopy.inThreeD} loading={opening} onPress={() => void enter()} />
            )}
            <Text className="font-sans text-sm text-text-muted">{showroomCopy.headsetNote}</Text>
            <LiveStatus>{failure ? <Text className="font-sans text-sm text-danger">{showroomCopy.openFailed[failure]}</Text> : null}</LiveStatus>
          </View>
        ) : null}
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
                    <ImageReveal className="aspect-[4/3] w-full bg-surface-sunken md:basis-7/12">
                      <Photo image={photoSource(stop.image)} alt={stop.image.alt} className="h-full w-full" sizes="(min-width: 48rem) 55vw, 100vw" />
                    </ImageReveal>
                  ) : null}
                  <View className="gap-2 md:flex-1">
                    <Text className="font-sans text-sm tabular-nums text-text-muted">{showroomCopy.tourStop(i + 1, room.tour.length)}</Text>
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

/** The way into a Studio+ presentation: the button for members, the paywall for everyone else. */
function PremiumEnter({ opening, onEnter }: { opening: boolean; onEnter: () => void }) {
  const router = useRouter();
  return (
    <PremiumGate
      entitlement="studio_plus"
      feature="xr-presentations"
      onOpenPlans={() => router.push(entryPath('account-membership-plans'))}
      pending={<Text className="font-sans text-sm text-text-muted">{showroomCopy.checking}</Text>}
      locked={({ verifying, openPaywall }) => (
        <Pressable role="button" onPress={verifying ? undefined : openPaywall} aria-disabled={verifying} className="min-h-12 justify-center self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          <Text className="font-sans text-base font-semibold text-accent underline">{verifying ? showroomCopy.checking : showroomCopy.premiumLocked}</Text>
        </Pressable>
      )}
    >
      <ActionButton title={opening ? showroomCopy.opening : showroomCopy.inThreeD} loading={opening} onPress={onEnter} />
    </PremiumGate>
  );
}

function PieceBlock({ piece }: { piece: ShowroomPiece }) {
  return (
    <View role="listitem" className="gap-4 border-t border-border pt-6 lg:flex-row lg:items-start">
      <View className="lg:basis-7/12">
        {piece.model ? (
          <ModelStage model={piece.model} title={piece.title} />
        ) : piece.image ? (
          <ImageReveal className="aspect-[4/5] w-full bg-surface-sunken">
            <Photo image={photoSource(piece.image)} alt={piece.image.alt} className="h-full w-full" sizes="(min-width: 64rem) 55vw, 100vw" />
          </ImageReveal>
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
