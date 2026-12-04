'use client';
import type { ReactNode } from 'react';
import { useRouter } from 'solito/navigation';
import { PremiumGate } from '@acme/entitlements/react';
import { canEnterShowroom, ShowroomImmersive } from '@acme/spatial/showroom';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { Pressable, Text, View } from '@acme/ui/tw';
import { Button } from '@acme/ui/Button';
import { LINK_TEXT } from '@acme/ui/control-look';
import { entitlementsTransport } from '../account/auth-client';
import { showroomCopy } from '../copy/showroom';
import { entryPath } from '../navigation/registry';
import { LiveStatus } from '../screens/account/parts';
import { fetchPresentation, type PresentationFailure, type PresentedPiece, type ShowroomRoom } from './model';

/** The full-room presentation and its authorization belong only to headset-capable native hosts. */
export function RoomPresentation({ room, children }: { room: ShowroomRoom; children: (controls: ReactNode) => ReactNode }) {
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

  const controls = canEnterShowroom() && inThreeD ? (
    <View className="gap-2">
      {room.premium ? (
        <PremiumEnter opening={opening} onEnter={() => void enter()} />
      ) : (
        <Button title={opening ? showroomCopy.opening : showroomCopy.inThreeD} loading={opening} onPress={() => void enter()} />
      )}
      <Text className="font-sans text-sm text-text-muted">{showroomCopy.headsetNote}</Text>
      <LiveStatus>{failure ? <Text className="font-sans text-sm text-danger">{showroomCopy.openFailed[failure]}</Text> : null}</LiveStatus>
    </View>
  ) : null;
  return children(controls);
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
          <Text className={`font-sans text-base font-semibold ${LINK_TEXT}`}>{verifying ? showroomCopy.checking : showroomCopy.premiumLocked}</Text>
        </Pressable>
      )}
    >
      <Button title={opening ? showroomCopy.opening : showroomCopy.inThreeD} loading={opening} onPress={onEnter} />
    </PremiumGate>
  );
}
