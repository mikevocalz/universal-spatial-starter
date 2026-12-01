'use client';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { Link } from 'solito/link';
import { useRouter } from 'solito/navigation';
import { PremiumGate } from '@acme/entitlements/react';
import { Badge, useInstanceStore, useStore } from '@acme/ui';
import { H1, H2, P, Section, Text, View } from '@acme/ui/tw';
import { StorefrontPage } from '../StorefrontPage';
import { RouteBento } from '../../content/RouteBento';
import { auth, entitlementsTransport } from '../../account/auth-client';
import { spacesCopy } from '../../copy/spaces';
import { entryPath } from '../../navigation/registry';
import { roomSummary, type RoomProject } from '../../spaces/room';
import { useRoomsChanged } from '../../spaces/rooms-changed';
import { listRooms, type RoomsFailure } from '../../spaces/rooms-client';
import { ActionButton, SessionSkeleton } from '../account/parts';

type ListLoad = { readonly state: 'loading' } | { readonly state: 'ready'; readonly rooms: readonly RoomProject[] } | { readonly state: 'failed'; readonly failure: RoomsFailure };

const ROW =
  'min-h-16 justify-center gap-1 border border-border bg-surface-raised px-4 py-3 hover:bg-surface-sunken in-focus-visible:outline-2 in-focus-visible:-outline-offset-2 in-focus-visible:outline-focus';
const CTA =
  'min-h-12 items-center justify-center self-start bg-cta px-7 in-focus-visible:outline-2 in-focus-visible:outline-offset-2 in-focus-visible:outline-focus';

/**
 * The Spaces tab: the signed-in person's saved rooms, and the ways to start
 * one (measurements by hand, or measured in AR on a phone). A free account
 * keeps one room; the server enforces it (room-projects, beforeChange) and
 * this screen says so before the customer starts a second.
 */
export function SpacesScreen() {
  const session = auth().useSession();
  return (
    <StorefrontPage className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic" contentContainerClassName="w-full max-w-content-wide gap-10 self-center px-4 pb-24 pt-8 md:px-10">
      {Platform.OS === 'web' ? <H1 className="my-0 font-display text-4xl font-bold text-text md:text-5xl">{spacesCopy.webTitle}</H1> : null}
      {session.isPending ? <SessionSkeleton label={spacesCopy.loading} /> : session.user ? <RoomList /> : <SignedOut />}
    </StorefrontPage>
  );
}

function SignedOut() {
  return (
    <Section aria-labelledby="spaces-signed-out" className="max-w-content-measure gap-4 border-t border-border pt-8">
      <H2 id="spaces-signed-out" className="my-0 font-display text-2xl font-semibold text-text">{spacesCopy.signedOutHeading}</H2>
      <P className="my-0 font-sans text-lg text-text-muted">{spacesCopy.signedOutBody}</P>
      <Link href={entryPath('sign-in')}>
        <View className={CTA}>
          <Text className="font-sans text-base font-semibold text-on-cta">{spacesCopy.signIn}</Text>
        </View>
      </Link>
    </Section>
  );
}

function RoomList() {
  const store = useInstanceStore<{ load: ListLoad; attempt: number }>(() => ({ load: { state: 'loading' }, attempt: 0 }));
  const load = useStore(store, (s) => s.load);
  const attempt = useStore(store, (s) => s.attempt);
  const changed = useRoomsChanged((s) => s.version);

  useEffect(() => {
    let active = true;
    store.setState({ load: { state: 'loading' } });
    void listRooms(entitlementsTransport()).then((result) => {
      if (active) store.setState({ load: result.ok ? { state: 'ready', rooms: result.value } : { state: 'failed', failure: result.failure } });
    });
    return () => {
      active = false;
    };
  }, [store, attempt, changed]);

  if (load.state === 'loading') return <SessionSkeleton label={spacesCopy.loading} />;
  if (load.state === 'failed') {
    if (load.failure === 'signed-out') return <SignedOut />;
    return (
      <Section aria-labelledby="spaces-failed" className="max-w-content-measure gap-4 border-t border-border pt-8">
        <H2 id="spaces-failed" className="my-0 font-display text-2xl font-semibold text-text">{spacesCopy.loadFailedHeading}</H2>
        <P className="my-0 font-sans text-lg text-text-muted">{spacesCopy.loadFailedBody}</P>
        <ActionButton title={spacesCopy.retry} onPress={() => store.setState((s) => ({ attempt: s.attempt + 1 }))} />
      </Section>
    );
  }

  const { rooms } = load;
  return (
    <>
      {/* B4 (STORE-CONTRACT.md §5.1): signed in with at least one room, above the list. */}
      {rooms.length > 0 ? <RouteBento slug="spaces" /> : null}
      <Section aria-labelledby="spaces-list" className="gap-4 border-t border-border pt-8">
        <H2 id="spaces-list" className="my-0 font-display text-2xl font-semibold text-text">{rooms.length > 0 ? spacesCopy.listHeading : spacesCopy.emptyHeading}</H2>
        {rooms.length === 0 ? <P className="my-0 max-w-content-measure font-sans text-lg text-text-muted">{spacesCopy.emptyBody}</P> : null}
        {rooms.length > 0 ? (
          <View role="list" className="gap-3">
            {rooms.map((room) => (
              <View role="listitem" key={room.id}>
                <Link href={`/spaces/${room.id}`}>
                  <View className={ROW}>
                    <Text className="font-display text-lg font-semibold text-text">{room.name}</Text>
                    <Text className="font-sans text-sm text-text-muted">{roomSummary(room)}</Text>
                    {room.sharedWithDesigner ? <Badge tone="neutral" label={spacesCopy.sharedBadge} /> : null}
                  </View>
                </Link>
              </View>
            ))}
          </View>
        ) : null}
      </Section>
      <StartRoom hasRoom={rooms.length > 0} />
    </>
  );
}

/** The ways to start a room. A second room needs Studio+; the server refuses it otherwise. */
function StartRoom({ hasRoom }: { hasRoom: boolean }) {
  const router = useRouter();
  const starts = (
    <View className="gap-6 md:flex-row">
      <StartOption href="/spaces/new" title={spacesCopy.newRoom} hint={spacesCopy.newRoomHint} />
      {Platform.OS !== 'web' ? <StartOption href={entryPath('spaces-measure')} title={spacesCopy.measureRoom} hint={spacesCopy.measureRoomHint} /> : null}
    </View>
  );
  if (!hasRoom) return starts;
  return (
    <PremiumGate
      entitlement="studio_plus"
      feature="unlimited-rooms"
      onOpenPlans={() => router.push(entryPath('account-membership-plans'))}
      pending={<Text className="font-sans text-base text-text-muted">{spacesCopy.limitChecking}</Text>}
      locked={({ verifying, openPaywall }) => (
        <Section aria-labelledby="spaces-limit" className="max-w-content-measure gap-3 border-t border-border pt-8">
          <H2 id="spaces-limit" className="my-0 font-display text-xl font-semibold text-text">{verifying ? spacesCopy.limitChecking : spacesCopy.limitHeading}</H2>
          <P className="my-0 font-sans text-base text-text-muted">{spacesCopy.limitBody}</P>
          {verifying ? null : <ActionButton look="secondary" title={spacesCopy.limitAction} onPress={openPaywall} />}
        </Section>
      )}
    >
      {starts}
    </PremiumGate>
  );
}

function StartOption({ href, title, hint }: { href: string; title: string; hint: string }) {
  return (
    <View className="gap-2 md:flex-1">
      <Link href={href}>
        <View className={CTA}>
          <Text className="font-sans text-base font-semibold text-on-cta">{title}</Text>
        </View>
      </Link>
      <Text className="font-sans text-sm text-text-muted">{hint}</Text>
    </View>
  );
}
