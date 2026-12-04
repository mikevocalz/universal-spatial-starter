'use client';
import { Video as DomVideo, Audio as DomAudio } from '@acme/ui/html/elements';
import { FishjamProvider, useCamera, useConnection, useInitializeDevices, useMicrophone, usePeers } from '@fishjam-cloud/react-client';
import { useEffect, useRef } from 'react';
import { ErrorMessage, useInstanceStore, useStore } from '@acme/ui';
import { Text, View } from '@acme/ui/tw';
import { callCopy } from '../../copy/consultations';
import { ActionButton, LiveStatus } from '../account/parts';

import { selectCallPeerTracks } from './call-peer-tracks';

export interface CallRoomProps {
  /** The Fishjam app id the server returned with the token. */
  fishjamId: string;
  /** A peer token minted by POST /consultation-slots/:id/join. */
  peerToken: string;
  onLeave: () => void;
  /** From the authenticated concierge join response only. Human calls omit this. */
  conciergePeerId?: string;
}

function Video({ stream, label, muted = false }: { stream: MediaStream | null | undefined; label: string; muted?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream ?? null;
  }, [stream]);
  return (
    <View className="relative aspect-video w-full overflow-hidden rounded-media bg-surface-sunken">
      {/* The local preview is muted so the person does not hear themselves. */}
      <DomVideo ref={ref} autoPlay playsInline muted={muted} aria-label={label} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      <View className="absolute bottom-2 left-2 rounded-control bg-bg px-2 py-1">
        <Text className="font-sans text-sm font-semibold text-text">{label}</Text>
      </View>
    </View>
  );
}

/** Remote audio plays from its own element, so a camera-off peer is still heard. */
function Audio({ stream }: { stream: MediaStream | null | undefined }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream ?? null;
  }, [stream]);
  return <DomAudio ref={ref} autoPlay />;
}

function Room({ peerToken, onLeave, conciergePeerId }: Omit<CallRoomProps, 'fishjamId'>) {
  const { joinRoom, leaveRoom, peerStatus } = useConnection();
  const { initializeDevices } = useInitializeDevices();
  const { cameraStream, isCameraOn, toggleCamera } = useCamera();
  const { isMicrophoneMuted, toggleMicrophoneMute } = useMicrophone();
  const { peers } = usePeers<{ name?: string }, { kind?: string }>();
  const errorStore = useInstanceStore<{ error: string | undefined }>(() => ({ error: undefined }));
  const error = useStore(errorStore, (s) => s.error);
  const setError = (value: string) => errorStore.setState({ error: value });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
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
      <View className="gap-4 md:flex-row">
        {peers.map((peer) => {
          const tracks = selectCallPeerTracks(peer, conciergePeerId);
          return (
            <View key={peer.id} className="md:flex-1">
              <Video stream={tracks.video} label={tracks.concierge ? callCopy.concierge : (peer.metadata?.peer?.name ?? '')} muted={tracks.concierge} />
              <Audio stream={tracks.audio} />
            </View>
          );
        })}
        <View className="md:flex-1">
          <Video stream={cameraStream} label={callCopy.you} muted />
        </View>
      </View>
      <View className="flex-row flex-wrap gap-3">
        <ActionButton title={isCameraOn ? callCopy.cameraOn : callCopy.cameraOff} look="secondary" onPress={() => void toggleCamera()} />
        <ActionButton title={isMicrophoneMuted ? callCopy.micOff : callCopy.micOn} look="secondary" onPress={() => void toggleMicrophoneMute()} />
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

/** The web call: Fishjam's React client in the browser, with the token the server minted. */
export function CallRoom({ fishjamId, peerToken, onLeave, conciergePeerId }: CallRoomProps) {
  return (
    <FishjamProvider fishjamId={fishjamId}>
      <Room peerToken={peerToken} onLeave={onLeave} conciergePeerId={conciergePeerId} />
    </FishjamProvider>
  );
}
