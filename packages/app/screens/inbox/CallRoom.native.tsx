import {
  FishjamProvider,
  RTCView,
  useCamera,
  useCameraPermissions,
  useConnection,
  useInitializeDevices,
  useMicrophone,
  useMicrophonePermissions,
  usePeers,
} from '@fishjam-cloud/react-native-client';
import { useEffect } from 'react';
import { ErrorMessage, useInstanceStore, useStore } from '@acme/ui';
import { Text, View } from '@acme/ui/tw';
import { callCopy } from '../../copy/consultations';
import { ActionButton, LiveStatus } from '../account/parts';

import { selectCallPeerTracks } from './call-peer-tracks';

export interface CallRoomProps {
  fishjamId: string;
  peerToken: string;
  onLeave: () => void;
  /** From the authenticated concierge join response only. Human calls omit this. */
  conciergePeerId?: string;
}

function Tile({ stream, label, mirror = false }: { stream: Parameters<typeof RTCView>[0]['mediaStream'] | null | undefined; label: string; mirror?: boolean }) {
  return (
    <View className="aspect-video w-full overflow-hidden rounded-media bg-surface-sunken" aria-label={label}>
      {stream ? <RTCView mediaStream={stream} objectFit="cover" mirror={mirror} style={{ flex: 1 }} /> : null}
      <View className="absolute bottom-2 left-2 rounded-control bg-bg px-2 py-1">
        <Text className="font-sans text-sm font-semibold text-text">{label}</Text>
      </View>
    </View>
  );
}

function Room({ peerToken, onLeave, conciergePeerId }: Omit<CallRoomProps, 'fishjamId'>) {
  const { joinRoom, leaveRoom, peerStatus } = useConnection();
  const { initializeDevices } = useInitializeDevices();
  const { cameraStream, isCameraOn, toggleCamera } = useCamera();
  const { isMicrophoneOn, toggleMicrophone } = useMicrophone();
  const { peers } = usePeers<{ name?: string }, { kind?: string }>();
  const [, requestCamera] = useCameraPermissions();
  const [, requestMicrophone] = useMicrophonePermissions();
  const errorStore = useInstanceStore<{ error: string | undefined }>(() => ({ error: undefined }));
  const error = useStore(errorStore, (s) => s.error);
  const setError = (value: string) => errorStore.setState({ error: value });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      // Asked here, on the call screen, after the person chose to join.
      const [camera, microphone] = [await requestCamera(), await requestMicrophone()];
      if (camera !== 'granted' || microphone !== 'granted') {
        if (!cancelled) setError(callCopy.permission);
        return;
      }
      try {
        await initializeDevices();
        if (!cancelled) await joinRoom({ peerToken });
      } catch {
        if (!cancelled) setError(callCopy.permission);
      }
    })();
    return () => {
      cancelled = true;
      leaveRoom();
    };
    // Joins once per token; the hooks' functions are stable for the provider's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peerToken]);

  const connected = peerStatus === 'connected';
  return (
    <View className="gap-4">
      <LiveStatus>
        <ErrorMessage message={error} />
        <Text className="font-sans text-base text-text-muted">{!connected ? callCopy.connecting : peers.length === 0 ? callCopy.waiting : ''}</Text>
      </LiveStatus>
      {peers.map((peer) => {
        const tracks = selectCallPeerTracks(peer, conciergePeerId);
        // Native Fishjam plays remote audio tracks itself. Never start a second player.
        return <Tile key={peer.id} stream={tracks.video} label={tracks.concierge ? callCopy.concierge : (peer.metadata?.peer?.name ?? '')} />;
      })}
      <Tile stream={cameraStream} label={callCopy.you} mirror />
      <View className="flex-row flex-wrap gap-3">
        <ActionButton title={isCameraOn ? callCopy.cameraOn : callCopy.cameraOff} look="secondary" onPress={() => void toggleCamera()} />
        <ActionButton title={isMicrophoneOn ? callCopy.micOn : callCopy.micOff} look="secondary" onPress={() => void toggleMicrophone()} />
        <ActionButton
          title={callCopy.leave}
          onPress={() => {
            leaveRoom();
            onLeave();
          }}
        />
      </View>
    </View>
  );
}

/** The native call: Fishjam's React Native client over WebRTC, with the token the server minted. */
export function CallRoom({ fishjamId, peerToken, onLeave, conciergePeerId }: CallRoomProps) {
  return (
    <FishjamProvider fishjamId={fishjamId}>
      <Room peerToken={peerToken} onLeave={onLeave} conciergePeerId={conciergePeerId} />
    </FishjamProvider>
  );
}
