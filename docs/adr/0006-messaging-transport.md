# 6. Messaging transport for the Inbox

Date: 2026-11-28

## Status

Accepted. Owner decision 9 in `docs/evidence/PR0/DECISIONS.md:15`. The transport is decided here; W8 builds it.

## Context

The Inbox lets a customer chat with a sales representative and keeps consultation threads (master prompt v2 §1, W8). The registry routes are `/inbox` and `/inbox/[id]`, gated to customers and staff (AUDIT.md:138). Video consultations use Fishjam and are a separate channel (AUDIT.md:1368-1372).

The forces:

- One data store and one identity. Customers and staff already live in Payload behind Better Auth ([ADR 0005](0005-admin-topology.md)). A chat vendor would add a second user directory and a second copy of every message.
- Live updates while a thread is open, and a notification when the app is in the background.
- The packages exist for both platforms. `expo/fetch` is WinterCG-compliant, supports streaming responses with `Accept: text/event-stream`, and is the global `fetch` on Android and iOS (https://docs.expo.dev/versions/latest/sdk/expo/, "`expo/fetch` API", read 2026-11-28). For push, `expo-notifications` 58.1.10 and `expo-device` 58.0.5 match the SDK 58 bundled versions, and `expo-server-sdk` 8.0.0 sends from Node (AUDIT.md:1384-1386).

## Decision

1. **Store:** a Payload `conversations` collection for threads, with messages stored in Payload and access rules that let a customer read only their own threads and staff read the threads assigned to them. Message writes go through Payload, so access control, hooks and the admin view come from one place.
2. **Live updates:** server-sent events from a route in the Next storefront (`apps/web`), one stream per open thread, authenticated with the Better Auth session. Web reads it with `EventSource` or `fetch`; native reads it with `expo/fetch` streaming. A dropped stream reconnects and re-reads the thread from Payload, so the stream never holds the only copy of a message.
3. **Background:** Expo push notifications. The app registers its Expo push token with `expo-notifications`, the server stores it against the user in Payload and sends with `expo-server-sdk`.
4. **No third-party chat vendor.**

How the SSE route learns that a message was written (a Payload `afterChange` hook calling it, a database notification, or polling Payload) is W8's call, recorded in W8's PR with a test.

## Alternatives considered

- **A chat vendor (Stream, Sendbird and the like).** Fast to ship, but a second identity system, a second message store and a vendor bill. Rejected by decision 9.
- **WebSockets.** Two-way, but messages are written with ordinary authenticated POSTs to Payload, so only the server-to-client direction needs a live channel. SSE is plain HTTP and reconnects by design. Rejected for v1.
- **Polling only.** Simple, but either slow or wasteful while a thread is open. Rejected; it stays as the reconnect path.

## Consequences

- SSE needs a host that allows long-lived responses. The storefront's hosting limits for streaming routes are NOT VERIFIED and are checked in W8.
- Push needs push credentials for iOS and Android. W8 reports delivery on a physical device or marks it NOT VERIFIED (law 13).
- Message history, read state and assignment live in Payload, so the merchant admin shows them without extra work.
