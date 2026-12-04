import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { publishAvatarTracks, type FishjamPublisher } from './publisher.ts';

class Track extends EventTarget {
  readyState = 'live';
  stops = 0;
  stop() { this.readyState = 'ended'; this.stops++; }
}
function fixture(options: { failAudio?: boolean; connect?: Promise<void> } = {}) {
  const calls: unknown[] = [];
  const audio = new Track();
  const video = new Track();
  const stream = { getAudioTracks: () => [audio], getVideoTracks: () => [video] } as unknown as MediaStream;
  const events = new EventEmitter();
  const client: FishjamPublisher = {
    on: (name, cb) => events.on(name, cb),
    off: (name, cb) => events.off(name, cb),
    async connect(config) { calls.push(config); await options.connect; },
    async addTrack(track, metadata) {
      calls.push({ track, metadata });
      if (options.failAudio && metadata.type === 'customAudio') throw Error('provider details must not escape');
      return metadata.type;
    },
    disconnect() { calls.push('disconnect'); },
    cleanup() { calls.push('cleanup'); },
  };
  const controller = new AbortController();
  const grant = { fishjamId: 'synthetic-room', peerToken: 'synthetic-token', expiresAtMs: Date.now() + 5000 };
  const launch = (next = grant) => publishAvatarTracks({ client, grant: next, stream, signal: controller.signal });
  return { calls, audio, video, grant, events, controller, launch };
}

test('publishes one pair in the same Fishjam room with the documented metadata', async () => {
  const f = fixture();
  const session = await f.launch();
  assert.deepEqual(f.calls, [
    { url: 'wss://fishjam.io/api/v1/connect/synthetic-room', token: 'synthetic-token' },
    { track: f.video, metadata: { type: 'customVideo', paused: false } },
    { track: f.audio, metadata: { type: 'customAudio', paused: false } },
  ]);
  session.stop();
  session.stop();
  assert.equal(await session.closed, 'closed');
  assert.equal(f.audio.stops, 1);
  assert.equal(f.video.stops, 1);
  assert.deepEqual(f.calls.slice(-2), ['disconnect', 'cleanup']);
  assert.equal(f.events.eventNames().length, 0);
});
test('invalid, overlong and expired grants never start a connection', async () => {
  const f = fixture();
  await assert.rejects(f.launch({ ...f.grant, fishjamId: '../../evil' }), /grant unavailable/);
  await assert.rejects(f.launch({ ...f.grant, expiresAtMs: Date.now() + 16 * 60_000 }), /grant unavailable/);
  await assert.rejects(f.launch({ ...f.grant, expiresAtMs: 0 }), /grant unavailable/);
  assert.deepEqual(f.calls, []);
});
test('failure of the second track tears down both; never returns a half-session', async () => {
  const f = fixture({ failAudio: true });
  await assert.rejects(f.launch(), { message: 'Avatar publication did not start' });
  assert.equal(f.audio.stops, 1);
  assert.equal(f.video.stops, 1);
  assert.deepEqual(f.calls.slice(-2), ['disconnect', 'cleanup']);
});
test('abort during connection prevents late publication', async () => {
  let connect = () => {};
  const f = fixture({ connect: new Promise<void>((resolve) => { connect = resolve; }) });
  const start = f.launch();
  f.controller.abort();
  await assert.rejects(start, /did not start/);
  connect();
  await Promise.resolve();
  assert.equal(f.calls.length, 3);
  assert.equal(f.audio.stops, 1);
});
test('source loss or network failure stops both tracks without reconnecting', async () => {
  for (const event of ['source-ended', 'connection-lost'] as const) {
    const f = fixture();
    const session = await f.launch();
    if (event === 'source-ended') f.video.dispatchEvent(new Event('ended'));
    else f.events.emit('socketClose');
    assert.equal(await session.closed, event);
    assert.equal(f.audio.stops, 1);
    assert.equal(f.video.stops, 1);
  }
});
test('lease expiry stops an otherwise healthy publisher', async () => {
  const f = fixture();
  const session = await f.launch({ ...f.grant, expiresAtMs: Date.now() + 30 });
  assert.equal(await session.closed, 'expired');
  assert.deepEqual(f.calls.slice(-2), ['disconnect', 'cleanup']);
});
