# Concierge live admission groundwork

The private ledger reserves an integer micro-USD amount before work starts. All mutations share a tenant-level transaction lock; unique indexes also enforce one unsettled lease per customer and deterministic same-key replay. A worker must claim before starting. Expiry, stop and handoff retain the reservation until a reconciler verifies teardown and accounts for the actual cost. Stale periods and unresolved prior-period charges fail closed. A provider overage is not capped at the original estimate.

The storefront adapter only accepts the current authenticated Payload users identity and an open conversation owned by that identity. The tenant, enabled modes, rates and balance are server-owned. Nothing in this slice makes a provider call, issues a room token, enables a route, seeds a budget, or starts a billing period. The budget cap must be centrally configured and net of external spend outside this ledger; do not deduct the same settled charges twice. Before enabling, the worker must use the lease deadline, perform stop and reconciliation even after reconnect, and furnish genuine provider readiness and usage evidence.

Local proof: PostgreSQL 18.7 on an isolated socket with no TCP listener; test created and dropped an independent randomly named database. Concurrent requests replayed one lease and could not exceed the cap. Worker claim, wrong principal, closing, expiry, duplicate reconciliation and provider-cost overage exercised. Node policy and storefront adapter tests passed. No remote database was used. The live avatar bridge, provider entitlement, storefront UI and browser/native proof remain outstanding.

## Text transport

The server-side adapter uses the normal [Gemini text generation API](https://ai.google.dev/api/generate-content), not Gemini Live or any avatar session. The test transport verified the exact request and locale prompt, model/server credential scoping, output bounds, hidden reasoning omission, and sanitized errors without retry. This is a provider boundary, not a registered storefront endpoint. Real bilingual response, Inbox persistence, role and consent enforcement at the endpoint, and shop tools are not claimed.

## Video avatar (Synthesia hosted room)

The Fishjam companion-peer receiver and the custom-track publisher spike were removed: the avatar now runs in a Synthesia-hosted room (see the media section of the contract), so no Fishjam call carries it.

- Worker, mocked provider: `python -m unittest test_worker.py` in `apps/concierge-avatar` runs 7 tests against a local fake of `POST /sessions`: secret check, customer id validation, one session per customer, the global cap and its release when agents leave, provider errors hidden from the caller, non-TLS room URLs refused, and the agent token kept in the worker.
- Payload endpoint, mocked worker: `concierge-avatar-endpoints.test.ts` (node:test) covers customer-only access, the off switch, the forwarded body and secret, and the 409/429/503 mapping.
- Real provider, 2026-12-04: the worker ran locally with the Keychain Synthesia key, deployment `dep_4e06a6fa-4e76-409f-9583-3137a5b75649` (Kenji) and a Gemini key. A call without the secret got 401. An authorised call got 201 with a `wss://` LiveKit Cloud room URL and a participant token (session `ses_9ae3fd0b-…`); a second call for the same customer got 409. No browser joined, so the agent left after the 60-second join window and the worker freed the slot. Spoken conversation with the avatar was proven earlier the same day with the same deployment and Gemini Live voice in Synthesia's hosted-room quickstart, which this worker's agent is taken from; the in-app web panel itself has not been run in a browser against the live worker.
