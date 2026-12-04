# Atelier avatar publisher spike (no hosted integration proof)

The user stays in the authorized Fishjam room. Gemini Live provides speech; Synthesia alone produces the talking face and synchronized returned audio. Do not publish original Gemini audio in parallel to the Synthesia return, route guest media into the avatar's private room, or switch to a managed Synthesia concierge.

## Evidence and boundary

- [Synthesia Pipecat plugin reference](https://developers.synthesia.io/docs/ia-pipecat-plugin-reference): relayed mode uses a private LiveKit project and returns Pipecat video/audio frames. The plugin documents Daily and SmallWebRTC as tested guest transports, not Fishjam. The private LiveKit room is not a customer call. Its project can be free, but Synthesia needs Interactive Avatar API entitlement and an avatar ID.
- [Fishjam agent documentation](https://fishjam.swmansion.com/docs/tutorials/agents): direct SDK agent streaming covers audio, while the documented agent video surface captures incoming snapshots. This is not evidence of an agent publishing outbound live video. The dedicated browser publisher uses [Fishjam's TypeScript custom-track API](https://fishjam.swmansion.com/docs/how-to/typescript-client) instead. The actual workspace's installed TS client 0.31.2 supports `connect`, `addTrack`, `disconnect`, `cleanup` and the four loss events in the structural contract. Instantiate a fresh client with reconnect disabled and debug off: `new FishjamClient({ reconnect: false, debug: false })`.
- The seam accepts exactly one live audio and one live video track from a trusted relay. It limits startup and lease duration, never retries, and stops both tracks on expiry, abort, source loss, transport loss or partial publication. Only the verified worker may supply room grants or media. The outer worker must enforce the same deadline and terminate the dedicated browser context in a finally block: closing the context is essential if the SDK is still opening a WebSocket. The worker separately tears down its provider rooms and reconciles usage. This code is not wired into a public route.
- Fishjam publishes the sources as `customVideo` and `customAudio` tracks. The same-session receiver must pin the expected server-issued peer ID and server-owned peer metadata `kind: 'atelier-concierge'` rather than trusting client-set peer metadata. Require a single track per kind. Existing human rooms remain unchanged. On web render avatar video muted and play the paired audio once; Fishjam documents React Native custom audio as automatic, so only render its video track.

## Run the no-spend spike

With the repo's dev dependencies installed:

```sh
node --test tooling/verification/atelier-avatar/publisher.test.ts
node tooling/verification/atelier-avatar/browser-check.mjs
```

The second command uses Playwright's installed Chromium in a temporary context with page HTTP requests blocked and no external ICE server. Set `ATELIER_SPIKE_CHROMIUM` only to select an already-installed Chromium executable. It asserts actual receipt of audio and video RTP packets over browser loopback, not a Fishjam server connection. No camera or microphone, no live credentials, no paid calls, and no files containing media are retained.

## Still required before switching on avatar video

After explicit allowance for any spend, use a short-lived, server-issued publisher peer token bound to a dedicated disposable Fishjam room and a verified lease. The worker must convert the private Synthesia relayed frames to timed MediaStream tracks (or prove a supported subscription to the exact private avatar tracks) without leaking LiveKit credentials. Measure synchronized output, interruption/stale-frame suppression, real supported browsers and native callers, disconnect teardown, and billing reconciliation. No reviewed capacity, permission or pricing result from one provider implies the other provider works. Keep video unavailable until this complete test is verified.
