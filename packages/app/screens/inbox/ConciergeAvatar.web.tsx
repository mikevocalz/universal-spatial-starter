'use client';
import { useEffect, useRef } from 'react';
import { Room, RoomEvent, Track, type RemoteTrack } from 'livekit-client';
import { Video as DomVideo } from '@acme/ui/html/elements';
import { useSensitiveScreen } from '@acme/analytics/client';
import { ErrorMessage } from '@acme/ui';
import { H2, P, Section, Text, View } from '@acme/ui/tw';
import { fetchConciergeAvatar, InboxError, startConciergeAvatar } from '../../inbox/api';
import { ActionButton, LiveStatus } from '../account/parts';
import { useFields } from './local-state';

type Phase = 'idle' | 'connecting' | 'waiting' | 'live';

const copy = {
  heading: 'Talk to Atelier AI on video',
  disclosure:
    'This is AI, not an Atelier advisor. While the call is open, your voice is sent to AI to answer you. Atelier does not record the call. Speak in any language.',
  start: 'Start video call',
  end: 'End call',
  connecting: 'Connecting…',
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
  const [{ available, phase, error }, set] = useFields<{ available: boolean; phase: Phase; error: string | undefined }>(() => ({
    available: false,
    phase: 'idle',
    error: undefined,
  }));
  const room = useRef<Room | undefined>(undefined);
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
      void room.current?.disconnect();
      room.current = undefined;
    };
  }, [set]);

  useSensitiveScreen(phase !== 'idle');
  if (!available) return null;

  const start = async () => {
    if (room.current) return;
    set('error', undefined);
    set('phase', 'connecting');
    const next = new Room();
    room.current = next;
    try {
      const { url, token } = await startConciergeAvatar();
      next.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (!media.current) return;
        track.attach(media.current);
        if (track.kind === Track.Kind.Video) set('phase', 'live');
      });
      next.on(RoomEvent.Disconnected, () => {
        if (room.current === next) room.current = undefined;
        set('phase', 'idle');
      });
      // The token and the session's join window both expire 60 seconds after the start.
      await next.connect(url, token);
      if (room.current !== next) return;
      if (next.remoteParticipants.size === 0) set('phase', 'waiting');
      try {
        await next.localParticipant.setMicrophoneEnabled(true);
      } catch {
        await next.disconnect();
        set('error', copy.microphone);
      }
    } catch (caught) {
      if (room.current === next) room.current = undefined;
      await next.disconnect();
      set('phase', 'idle');
      set('error', failure(caught));
    }
  };

  const end = () => {
    void room.current?.disconnect();
  };

  const busy = phase === 'connecting';
  return (
    <Section aria-labelledby="atelier-concierge-avatar" className="ph-no-capture gap-4 border-t border-border py-6">
      <H2 id="atelier-concierge-avatar" className="my-0 font-display text-2xl font-semibold text-text">
        {copy.heading}
      </H2>
      <P className="my-0 font-sans text-base text-text-muted">{copy.disclosure}</P>
      <View className={phase === 'idle' ? 'hidden' : 'relative aspect-video w-full max-w-2xl overflow-hidden rounded-media bg-surface-sunken'}>
        <DomVideo ref={media} autoPlay playsInline aria-label={copy.video} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </View>
      <LiveStatus>
        {phase !== 'idle' ? <Text className="font-sans text-sm text-text-muted">{copy[phase]}</Text> : null}
        <ErrorMessage message={error} />
      </LiveStatus>
      <View className="flex-row flex-wrap gap-3">
        {phase === 'idle' ? (
          <ActionButton title={copy.start} onPress={() => void start()} />
        ) : (
          <ActionButton title={busy ? copy.connecting : copy.end} loading={busy} look="secondary" onPress={end} />
        )}
      </View>
    </Section>
  );
}
