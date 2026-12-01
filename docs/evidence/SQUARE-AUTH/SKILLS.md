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

The [dedicated Square CI step](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46589797714/job/142444541668) passed all 27 tests with no skips, including migration, isolation, concurrency, rollback and revocation on a disposable PostgreSQL database. The same run passed core CI, Medusa, Swift native navigation, and all three bundle budget jobs. No Square keys were used. Mocked provider tests are not evidence of a Square Sandbox connection.

Remaining before enabling the integration: Square Sandbox consent, callback and
revocation; host organization membership lookup, settings page, webhook and
durable scheduler mounting; native handoff/PKCE if needed; security review; and
standalone package compatibility checks before publication. No credentials,
production calls, merchant charges, npm publication, merge or deployment.
