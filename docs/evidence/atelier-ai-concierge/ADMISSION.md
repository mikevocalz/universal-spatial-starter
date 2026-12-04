# Concierge live admission groundwork

The private ledger reserves an integer micro-USD amount before work starts. All mutations share a tenant-level transaction lock; unique indexes also enforce one unsettled lease per customer and deterministic same-key replay. A worker must claim before starting. Expiry, stop and handoff retain the reservation until a reconciler verifies teardown and accounts for the actual cost. Stale periods and unresolved prior-period charges fail closed. A provider overage is not capped at the original estimate.

The storefront adapter only accepts the current authenticated Payload users identity and an open conversation owned by that identity. The tenant, enabled modes, rates and balance are server-owned. Nothing in this slice makes a provider call, issues a room token, enables a route, seeds a budget, or starts a billing period. The budget cap must be centrally configured and net of external spend outside this ledger; do not deduct the same settled charges twice. Before enabling, the worker must use the lease deadline, perform stop and reconciliation even after reconnect, and furnish genuine provider readiness and usage evidence.

Local proof: PostgreSQL 18.7 on an isolated socket with no TCP listener; test created and dropped an independent randomly named database. Concurrent requests replayed one lease and could not exceed the cap. Worker claim, wrong principal, closing, expiry, duplicate reconciliation and provider-cost overage exercised. Node policy and storefront adapter tests passed. No remote database was used. The live avatar bridge, provider entitlement, storefront UI and browser/native proof remain outstanding.

## Text transport

The server-side adapter uses the normal [Gemini text generation API](https://ai.google.dev/api/generate-content), not Gemini Live or any avatar session. The test transport verified the exact request and locale prompt, model/server credential scoping, output bounds, hidden reasoning omission, and sanitized errors without retry. This is a provider boundary, not a registered storefront endpoint. Real bilingual response, Inbox persistence, role and consent enforcement at the endpoint, and shop tools are not claimed.

## Existing call receiver

The existing web and native Fishjam call surfaces now accept an optional, server-issued concierge peer ID. A custom avatar stream is rendered only for that exact peer with matching server-owned metadata. Ordinary human calls continue using the camera and microphone tracks. Web mutes the avatar video element and uses one separate audio element; native uses Fishjam's automatic remote audio. Tested three selector scenarios plus strict type compatibility against Fishjam React and React Native 0.31.2. No provider-issued peer or native/audio playback was simulated as real proof.
