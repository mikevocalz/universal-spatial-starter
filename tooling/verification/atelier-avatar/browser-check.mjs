import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { chromium } from 'playwright';

const source = await readFile(new URL('./publisher.ts', import.meta.url), 'utf8');
const moduleSource = stripTypeScriptTypes(source);
const executablePath = process.env.ATELIER_SPIKE_CHROMIUM;
const browser = await chromium.launch({ headless: true, executablePath, args: ['--autoplay-policy=no-user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
try {
  const context = await browser.newContext();
  await context.route('**/*', (route) => route.abort());
  const page = await context.newPage();
  // No local server, credentials, microphone or camera. Use synthetic tracks
  // and actual browser RTCPeerConnection as the receiving transport double.
  const result = await page.evaluate(async (script) => {
    const moduleUrl = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }));
    const { publishAvatarTracks } = await import(moduleUrl);
    const audio = new AudioContext();
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    gain.gain.value = 0.005;
    const destination = audio.createMediaStreamDestination();
    oscillator.connect(gain).connect(destination);
    oscillator.start();
    await audio.resume();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const draw = canvas.getContext('2d');
    draw.fillStyle = '#07474b';
    draw.fillRect(0, 0, 64, 64);
    const videoTrack = canvas.captureStream(25).getVideoTracks()[0];
    const audioTrack = destination.stream.getAudioTracks()[0];
    const stream = new MediaStream([audioTrack, videoTrack]);
    const publisher = new RTCPeerConnection({ iceServers: [] });
    const viewer = new RTCPeerConnection({ iceServers: [] });
    const observed = [];
    viewer.ontrack = ({ track }) => observed.push(track.kind);
    const listeners = new EventTarget();
    const metadata = [];
    const client = {
      async connect() {},
      on(name, callback) { listeners.addEventListener(name, callback); },
      off(name, callback) { listeners.removeEventListener(name, callback); },
      async addTrack(track, info) {
        publisher.addTrack(track, stream);
        metadata.push(info.type);
        return track.id;
      },
      disconnect() { publisher.close(); },
      cleanup() {},
    };
    async function gather(peer) {
      const limit = Date.now() + 2500;
      while (peer.iceGatheringState !== 'complete' && Date.now() < limit) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      if (peer.iceGatheringState !== 'complete' || !peer.localDescription?.sdp.includes('a=candidate:')) {
        throw Error('Local WebRTC ICE gathering did not complete');
      }
      return peer.localDescription;
    }
    try {
      started = await publishAvatarTracks({
        client, stream, signal: new AbortController().signal,
        grant: { fishjamId: 'offline-fixture', peerToken: 'unused-token', expiresAtMs: Date.now() + 8000 },
      });
      await publisher.setLocalDescription(await publisher.createOffer());
      await viewer.setRemoteDescription(await gather(publisher));
      await viewer.setLocalDescription(await viewer.createAnswer());
      await publisher.setRemoteDescription(await gather(viewer));
      const limit = Date.now() + 3500;
      let incoming = [];
      while (Date.now() < limit) {
        incoming = [...(await viewer.getStats()).values()].filter((stat) =>
          stat.type === 'inbound-rtp' && (stat.packetsReceived ?? 0) > 0).map((stat) => stat.kind);
        if (incoming.includes('audio') && incoming.includes('video')) break;
        draw.fillStyle = '#c36246';
        draw.fillRect(0, 0, 64, 64);
        await new Promise((resolve) => setTimeout(resolve, 45));
      }
      started.stop();
      return {
        kinds: observed.sort(), incoming: [...new Set(incoming)].sort(), metadata,
        closed: await started.closed,
        trackStates: [audioTrack.readyState, videoTrack.readyState],
      };
    } finally {
      started?.stop();
      audioTrack.stop();
      videoTrack.stop();
      publisher.close();
      viewer.close();
      oscillator.stop();
      await audio.close();
      URL.revokeObjectURL(moduleUrl);
    }
  }, moduleSource);
  assert.deepEqual(result, {
    kinds: ['audio', 'video'], incoming: ['audio', 'video'], metadata: ['customVideo', 'customAudio'],
    closed: 'closed', trackStates: ['ended', 'ended'],
  });
  console.log('Synthetic audio and video traversed local Chromium WebRTC; no provider connected.');
} finally {
  await browser.close();
}
