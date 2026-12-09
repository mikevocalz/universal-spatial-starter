'use client';
import { useEffect, useRef } from 'react';
import { createLocalAudioTrack, Room, RoomEvent, Track, type LocalAudioTrack, type RemoteParticipant, type RemoteTrack } from 'livekit-client';
import { Video as DomVideo } from '@acme/ui/html/elements';
import { useSensitiveScreen } from '@acme/analytics/client';
import { ErrorMessage } from '@acme/ui';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { fetchConciergeAvatar, InboxError, startConciergeAvatar } from '../../inbox/api';
import { ActionButton, LiveStatus } from '../account/parts';
import { useFields } from './local-state';

type Phase = 'idle' | 'connecting' | 'waiting' | 'live';
type Attempt = {
  room: Room;
  microphone?: LocalAudioTrack;
  refresh?: () => void;
};
const PUBLISH_ON_BEHALF = 'lk.publish_on_behalf';

const copy = {
  heading: 'Talk to Atelier AI on video',
  disclosure:
    'This is AI, not an Atelier advisor. While the call is open, your voice is sent to AI to answer you. Atelier does not record the call. Speak in any language.',
  start: 'Start video call',
  end: 'End call',
  connecting: 'Connecting…',
  cancel: 'Cancel call',
  playAudio: 'Enable call audio',
  waiting: 'Waiting for the concierge to appear…',
  live: 'Connected. Say hello.',
  microphone: 'Allow microphone access to talk to the concierge, then start the call again.',
  failed: 'The video call could not start. Try again, or use the chat.',
  video: 'Atelier AI concierge',
} as const;

const failure = (error: unknown) => (error instanceof InboxError ? error.message : copy.failed);

/**
 * The concierge video avatar in the browser. Payload starts a Synthesia-hosted
 * room for the signed-in customer; the avatar joins it as a participant with
 * one audio and one video track, both played from a single video element.
 * Leaving the room ends the session, and the server-side agent leaves too.
 */
export function ConciergeAvatar() {
  const [{ available, phase, error, audioBlocked }, set] = useFields<{ available: boolean; phase: Phase; error: string | undefined; audioBlocked: boolean }>(() => ({
    available: false,
    phase: 'idle',
    error: undefined,
    audioBlocked: false,
  }));
  const call = useRef<Attempt | undefined>(undefined);
  const media = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    let live = true;
    void fetchConciergeAvatar()
      .then((value) => {
        if (live) set('available', value.available);
      })
      .catch(() => {
        // The rest of the Inbox stays usable when the optional avatar is off or down.
      });
    return () => {
      live = false;
      const active = call.current;
      call.current = undefined;
      active?.microphone?.stop();
      void active?.room.disconnect();
    };
  }, [set]);

  useSensitiveScreen(phase !== 'idle');
  if (!available) return null;

  const finish = (active: Attempt, error?: string) => {
    if (call.current !== active) return;
    call.current = undefined;
    active.microphone?.stop();
    void active.room.disconnect().catch(() => {});
    if (media.current) media.current.srcObject = null;
    set('phase', 'idle');
    set('audioBlocked', false);
    set('error', error);
  };

  const start = async () => {
    if (call.current) return;
    set('error', undefined);
    set('audioBlocked', false);
    set('phase', 'connecting');
    const next = new Room();
    const active: Attempt = { room: next };
    call.current = active;
    try {
      // Ask before allocating a provider room. Reuse the track so the browser never
      // prompts a second time between opening the call and publishing the microphone.
      const microphone = await createLocalAudioTrack();
      if (call.current !== active) {
        microphone.stop();
        return;
      }
      active.microphone = microphone;
    } catch {
      finish(active, copy.microphone);
      return;
    }

    const tracks = new Map<Track.Kind, RemoteTrack>();
    let joined = false;
    let microphonePublished = false;
    let avatar: RemoteParticipant | undefined;
    const refresh = () => {
      if (call.current !== active || !joined) return;
      const element = media.current;
      const hasAudio = tracks.has(Track.Kind.Audio);
      const audioReady = hasAudio && next.canPlaybackAudio;
      set('audioBlocked', hasAudio && !next.canPlaybackAudio);
      set('phase', microphonePublished && audioReady && tracks.has(Track.Kind.Video) &&
        element && !element.paused && element.readyState >= 2 ? 'live' : 'waiting');
    };
    active.refresh = refresh;
    const attach = (track: RemoteTrack, participant: RemoteParticipant) => {
      const element = media.current;
      // This is the same LiveKit marker the worker uses to identify the avatar.
      // Tracks from the worker agent itself are not the lip-synced avatar.
      if (call.current !== active || !element || !participant.attributes[PUBLISH_ON_BEHALF] ||
          (avatar && avatar !== participant)) return;
      avatar = participant;
      const previous = tracks.get(track.kind);
      if (previous !== track) {
        previous?.detach(element);
        tracks.set(track.kind, track);
        track.attach(element);
      }
      refresh();
    };
    try {
      const { url, token } = await startConciergeAvatar();
      if (call.current !== active) return;
      next.on(RoomEvent.TrackSubscribed, (track, _publication, participant) => attach(track, participant));
      next.on(RoomEvent.ParticipantAttributesChanged, (_changed, participant) => {
        if (!participant.isLocal) {
          const remote = next.remoteParticipants.get(participant.identity);
          if (remote) {
            for (const publication of remote.trackPublications.values()) {
              if (publication.track) attach(publication.track, remote);
            }
          }
        }
      });
      next.on(RoomEvent.TrackUnsubscribed, (track) => {
        if (tracks.get(track.kind) !== track) return;
        if (media.current) track.detach(media.current);
        tracks.delete(track.kind);
        refresh();
      });
      next.on(RoomEvent.ParticipantDisconnected, (participant) => {
        if (participant === avatar) {
          avatar = undefined;
          for (const track of tracks.values()) {
            if (media.current) track.detach(media.current);
          }
          tracks.clear();
          refresh();
        }
      });
      next.on(RoomEvent.AudioPlaybackStatusChanged, refresh);
      next.on(RoomEvent.Disconnected, () => finish(active, copy.failed));
      // The token and the session's join window both expire 60 seconds after the start.
      await next.connect(url, token);
      if (call.current !== active) {
        await next.disconnect();
        return;
      }
      joined = true;
      refresh();
      await next.localParticipant.publishTrack(active.microphone, { source: Track.Source.Microphone });
      microphonePublished = true;
      refresh();
    } catch (caught) {
      finish(active, failure(caught));
    }
  };

  const enableAudio = async () => {
    const active = call.current;
    const element = media.current;
    if (!active || !element) return;
    try {
      await Promise.all([active.room.startAudio(), element.play()]);
    } catch {
      if (call.current === active) set('audioBlocked', true);
      return;
    }
    active.refresh?.();
  };

  const end = () => {
    const active = call.current;
    if (active) finish(active);
  };

  return (
    <Section aria-labelledby="atelier-concierge-avatar" className="ph-no-capture gap-4 border-t border-border py-6">
      <H2 id="atelier-concierge-avatar" className="my-0 font-display text-2xl font-semibold text-text">
        {copy.heading}
      </H2>
      <P className="my-0 font-sans text-base text-text-muted">{copy.disclosure}</P>
      <View className={phase === 'idle' ? 'hidden' : 'relative aspect-video w-full max-w-2xl overflow-hidden rounded-media bg-surface-sunken'}>
        <DomVideo ref={media} autoPlay playsInline onPlaying={() => call.current?.refresh?.()} aria-label={copy.video} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </View>
      <LiveStatus>
        {phase !== 'idle' ? <Text className="font-sans text-sm text-text-muted">{copy[phase]}</Text> : null}
        <ErrorMessage message={error} />
      </LiveStatus>
      <View className="flex-row flex-wrap gap-3">
        {phase === 'idle' ? (
          <ActionButton title={copy.start} onPress={() => void start()} />
        ) : (
          <ActionButton title={phase === 'connecting' ? copy.cancel : copy.end} look="secondary" onPress={end} />
        )}
        {audioBlocked ? <ActionButton title={copy.playAudio} onPress={() => void enableAudio()} /> : null}
      </View>
    </Section>
  );
}
