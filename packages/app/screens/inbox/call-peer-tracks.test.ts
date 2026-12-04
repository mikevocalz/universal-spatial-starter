import assert from 'node:assert/strict';
import { test } from 'node:test';
import { selectCallPeerTracks } from './call-peer-tracks.ts';

const peer = { id: 'bot', metadata: { server: { kind: 'atelier-concierge' } }, cameraTrack: { stream: 'camera' }, microphoneTrack: { stream: 'mic' },
  customVideoTracks: [{ stream: 'avatar' }], customAudioTracks: [{ stream: 'voice' }] };

test('keeps the human room on camera and microphone; ignores unrecognized custom tracks', () => {
  assert.deepEqual(selectCallPeerTracks(peer), { concierge: false, video: 'camera', audio: 'mic' });
  assert.deepEqual(selectCallPeerTracks(peer, 'different-peer'), { concierge: false, video: 'camera', audio: 'mic' });
});
test('requires exact server role plus authorized peer ID, not a client-asserted role', () => {
  assert.deepEqual(selectCallPeerTracks({ ...peer, metadata: { server: { kind: 'other' } } }, 'bot'),
    { concierge: false, video: null, audio: null });
  assert.deepEqual(selectCallPeerTracks(peer, 'bot'), { concierge: true, video: 'avatar', audio: 'voice' });
});
test('never chooses between multiple matching avatar audio or video tracks', () => {
  assert.deepEqual(selectCallPeerTracks({ ...peer, customVideoTracks: [], customAudioTracks: [{ stream: 'older' }, { stream: 'newer' }] }, 'bot'),
    { concierge: true, video: null, audio: null });
  assert.deepEqual(selectCallPeerTracks({ ...peer, customVideoTracks: [] }, 'bot'),
    { concierge: true, video: null, audio: 'voice' });
});
