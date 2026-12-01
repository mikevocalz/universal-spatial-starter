# Square merchant connection — draft skill ledger

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| Domain modeling | skills/mattpocock/engineering/domain-modeling/SKILL.md | Merchant actor, connection, pending grant | Separate seller authorization from customer identity |
| Codebase design | skills/mattpocock/engineering/codebase-design/SKILL.md | auth/square/plugin.ts and oauth.ts | Small store interface, injectable permission check and HTTP mock |
| Vercel authentication | Installed auth skill | Better Auth endpoint sessions, schema/migration gate | No alternative auth or Redis added |

Official Better Auth plugin reference: https://better-auth.com/docs/concepts/plugins ; Square OAuth: https://developer.squareup.com/docs/oauth-api/overview and https://developer.squareup.com/reference/square/oauth-api/obtain-token.

## Principal identity engineer — remaining work

- Implement durable organization membership and permission model (existing auth has no organization plugin); reconcile Payload serial IDs and collection generation.
- Implement Postgres store with unique merchant/environment ownership, atomic expiring state consumption, encrypted token storage, key rotation and refresh locking. Never expose OAuth tokens to client or logs. Recover exchange succeeded / save failed.
- Mount server and typed client plugin only after these exist; fixed registered callback, same-session or explicit native handoff, cancellation, disconnect/revoke, authorization-revoked webhook; no arbitrary redirect.
- Default to sandbox; real production requires explicit merchant configuration. Initial grants read-only; request write/payment scopes separately with merchant consent.
- Prove cross-org denial, state replay/expiry, refresh/revoke, callback, native handoff, schema and sandbox tests. Load Payload installed official skill before schema editing.
- SKILL NOT AVAILABLE — followed documented practice from https://github.com/better-auth/skills (full local skill not installed here).
- CI/typecheck and Square sandbox not run in this chat. Plugin is not mounted. Stripe subscriptions/checkout and existing sign-in unchanged. No publish or deploy.
