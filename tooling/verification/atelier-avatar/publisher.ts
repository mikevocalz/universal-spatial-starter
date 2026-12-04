/** Internal publisher seam for a dedicated disposable browser process only.
 * Relay provenance and room grants come from the trusted worker, never a storefront request.
 * The worker must terminate the publisher context on every exit, including timeouts. */
export type FishjamPublisher = {
  connect(config: { url: string; token: string }): Promise<void>;
  addTrack(track: MediaStreamTrack, metadata: { type: 'customVideo' | 'customAudio'; paused: false }): Promise<string>;
  on(event: 'socketClose' | 'socketError' | 'connectionError' | 'disconnected', listener: () => void): unknown;
  off(event: 'socketClose' | 'socketError' | 'connectionError' | 'disconnected', listener: () => void): unknown;
  disconnect(): void;
  cleanup(): void;
};

const losses = ['socketClose', 'socketError', 'connectionError', 'disconnected'] as const;
const MAX_LEASE_MS = 15 * 60_000;
const STARTUP_TIMEOUT_MS = 12_000;

type Grant = { fishjamId: string; peerToken: string; expiresAtMs: number };
type Exit = 'closed' | 'expired' | 'source-ended' | 'connection-lost' | 'start-failed';

export async function publishAvatarTracks(input: {
  client: FishjamPublisher;
  grant: Grant;
  stream: MediaStream;
  signal: AbortSignal;
}): Promise<{ stop: () => void; closed: Promise<Exit> }> {
  const { client, grant, stream, signal } = input;
  const now = Date.now();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(grant.fishjamId) || !grant.peerToken ||
      !Number.isSafeInteger(grant.expiresAtMs) || grant.expiresAtMs <= now ||
      grant.expiresAtMs - now > MAX_LEASE_MS || signal.aborted) {
    throw new Error('Avatar publisher grant unavailable');
  }

  const audio = stream.getAudioTracks();
  const video = stream.getVideoTracks();
  const [speech] = audio;
  const [avatar] = video;
  if (!speech || !avatar || audio.length !== 1 || video.length !== 1 ||
      speech.readyState !== 'live' || avatar.readyState !== 'live') {
    throw new Error('Avatar publisher requires one live audio and one live video track');
  }

  let markClosed: (reason: Exit) => void = () => {};
  const closed = new Promise<Exit>((resolve) => { markClosed = resolve; });
  let finished = false;
  function close(reason: Exit) {
    if (finished) return;
    finished = true;
    markClosed(reason);
    clearTimeout(expiry);
    clearTimeout(startup);
    signal.removeEventListener('abort', stop);
    for (const track of [speech, avatar]) {
      track.removeEventListener('ended', sourceEnded);
      track.stop();
    }
    for (const event of losses) client.off(event, connectionLost);
    try { client.disconnect(); } finally { client.cleanup(); }
  }
  const stop = () => close('closed');
  const sourceEnded = () => close('source-ended');
  const connectionLost = () => close('connection-lost');
  const expiry = setTimeout(() => close('expired'), grant.expiresAtMs - now);
  const startup = setTimeout(() => close('start-failed'), STARTUP_TIMEOUT_MS);
  async function untilClosed<T>(work: Promise<T>): Promise<T> {
    return Promise.race([work, closed.then(() => { throw new Error('Avatar publication stopped'); })]);
  }

  try {
    signal.addEventListener('abort', stop, { once: true });
    for (const track of [speech, avatar]) track.addEventListener('ended', sourceEnded, { once: true });
    for (const event of losses) client.on(event, connectionLost);
    await untilClosed(client.connect({
      url: 'wss://fishjam.io/api/v1/connect/' + grant.fishjamId,
      token: grant.peerToken,
    }));
    // Publish only the paired Synthesia-return tracks; never also publish original Gemini PCM.
    await untilClosed(client.addTrack(avatar, { type: 'customVideo', paused: false }));
    await untilClosed(client.addTrack(speech, { type: 'customAudio', paused: false }));
    if (finished) throw new Error('Avatar publication stopped');
    clearTimeout(startup);
    return { stop, closed };
  } catch {
    close('start-failed');
    throw new Error('Avatar publication did not start');
  }
}
