type Track<Stream> = { stream: Stream | null };
type Peer<Stream> = {
  id: string;
  metadata?: { server?: { kind?: string } | null } | null;
  cameraTrack?: Track<Stream> | null;
  microphoneTrack?: Track<Stream> | null;
  customVideoTracks: readonly Track<Stream>[];
  customAudioTracks: readonly Track<Stream>[];
};

function only<Stream>(tracks: readonly Track<Stream>[]): Stream | null {
  return tracks.length === 1 ? tracks[0]?.stream ?? null : null;
}

/** The authorized peer ID comes from the authenticated join response, not
 * room/track metadata or user input. Server metadata must independently agree.
 * Existing human consultations have no authorized concierge peer. */
export function selectCallPeerTracks<Stream>(peer: Peer<Stream>, authorizedConciergePeerId?: string) {
  if (authorizedConciergePeerId && peer.id === authorizedConciergePeerId) {
    if (peer.metadata?.server?.kind !== 'atelier-concierge') {
      return { concierge: false, video: null, audio: null };
    }
    return { concierge: true, video: only(peer.customVideoTracks), audio: only(peer.customAudioTracks) };
  }
  return { concierge: false, video: peer.cameraTrack?.stream ?? null, audio: peer.microphoneTrack?.stream ?? null };
}
