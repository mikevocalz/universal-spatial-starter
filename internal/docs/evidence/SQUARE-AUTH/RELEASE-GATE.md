# Square merchant authorization release gate

The base merchant authorization implementation merged at `d4876ef4aac96fe4a02e13eaa7f1849fd162940a`. Historical CI: https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46691871084: 32 dedicated real PostgreSQL/host tests, 23 standalone package tests and consumer smoke, all seven primary jobs passed. This does not validate the current follow-up head.

## Code follow-up

- Generic revoke authentication failures preserve credentials; confirm via regression.
- Host authorization rechecks reuse the transaction connection; prove with simultaneous disconnects on a one-connection real database pool.
- Optional scopes become selectable on fresh consent following confirmed full disconnect/revocation. A token-only failure is not a confirmed full-grant revocation.
- Handle idle pool error without process crash or secret logging.
- Persist callback exchange time (revocation cutoff) separately from consent initiation (stale-callback guard). Backfill legacy rows; test both overlapping completion orders and a disconnect barrier for previously consumed state.
- Metadata-only full revoke under organization lock; failed provider response preserves old-key ciphertext, successful revoke clears it.

Do not close the code gate until the exact follow-up SHA has passing focused tests, full build/typecheck/lint, package compatibility, and reviewed findings.

## Provider acceptance (issue #110)

Requires a dedicated Square Sandbox application/test seller and an approved reachable HTTPS test host, not live credentials. Configure server-only secrets per HOST.md and README. Register the exact callback /payload-api/auth/square/callback and webhook /payload-api/square/webhook on the Better Auth origin. Keep SQUARE_ENABLED off in production. Do not deploy or apply migrations to a live host without approval.

Record redacted, dated evidence tied to the tested commit: authenticated owner consent/denial, callback and one-use state, granted scopes and merchant identity, locations, optional scope expansion and reduced-scope reauthorization after disconnect, token refresh/rotation, successful full disconnect, external signed revocation and retry/replay, cross-tenant denial, actual scheduled worker renewal. Never capture authorization codes, tokens, application secrets or raw callback URLs. Verify callback access-log redaction and operating alerts. Browser-only merchant onboarding is the supported scope; direct native OAuth is not part of this candidate. Separate npm name/version and publication approval remain required.

No real Sandbox result is claimed by this document.
