# Square merchant connection — skill evidence

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| Better Auth best practices | https://github.com/better-auth/skills/blob/main/better-auth/best-practices/SKILL.md (loaded in full through GitHub) | Plugin and client; verified the pinned 1.7.29 source | Authoritative session middleware, typed client, endpoint rate limits, private persistence contract |
| Domain modeling | skills/mattpocock/engineering/domain-modeling/SKILL.md | Merchant vs organization vs auth session vs payment | RESEARCH.md glossary; connection ownership and one-use grants |
| Codebase design | skills/mattpocock/engineering/codebase-design/SKILL.md | OAuth, service, storage, authorization, webhook modules | Testable seams; real PostgreSQL adapter and isolated fixtures |
| Vercel authentication | Installed auth skill (initial draft) | No alternate auth or Redis, server-only secret boundary | Separate server/client exports and host configuration gate |

See RESEARCH.md for official Square API evidence and the plugin README for installation,
OAuth scope decisions, credential handling, test gates and the public interface.
The code remains inside the starter PR, independent of Payload/Medusa APIs. Uses the existing catalog versions of Zod (runtime) and pg/@types/pg (test-only). Manifest and lockfile changes are synchronized.

## Verification status

Added OAuth, lifecycle, authorization, client/plugin, PostgreSQL contract and real isolated PostgreSQL integration tests. The first CI run failed because Zod was not declared in Payload and a test assertion did not narrow an optional value. Both fixes are committed, including the lockfile importer. The focused Square test step is mandatory in CI and uses the disposable PostgreSQL service, with no Square keys. The new run is pending; do not report test success until observed. Mocked provider tests are not live Sandbox evidence.

Remaining: passing evidence from real isolated PostgreSQL tests and migration execution; actual Square
Sandbox consent, callback and revocation; host organization membership lookup,
settings page, webhook and durable scheduler mounting; native handoff/PKCE if
needed; security review; standalone package publishing and compatibility checks.
Do not enable the production integration until these are verified. No credentials,
production calls, merchant charges, npm publication, merge or deployment.

## CI repair (2026-12-01)

Original failed CI: https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46574091556. The same run reports six web-route and two Hermes size-budget failures. No storefront/native source or budget changes were made in the plugin PR; attribution requires a same-configuration baseline build. Do not increase budgets merely to pass this gate. Main has diverged and must be reconciled before merge.
