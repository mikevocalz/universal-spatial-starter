# Square merchant connection — skill evidence

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| Better Auth best practices | https://github.com/better-auth/skills/blob/main/better-auth/best-practices/SKILL.md (loaded in full through GitHub) | Plugin and client; verified the pinned 1.7.29 source | Authoritative session middleware, typed client, endpoint rate limits, private persistence contract |
| Domain modeling | skills/mattpocock/engineering/domain-modeling/SKILL.md | Merchant vs organization vs auth session vs payment | RESEARCH.md glossary; connection ownership and one-use grants |
| Codebase design | skills/mattpocock/engineering/codebase-design/SKILL.md | OAuth, service, storage, authorization, webhook modules | Testable seams; real PostgreSQL adapter and isolated fixtures |
| Vercel authentication | Installed auth skill (initial draft) | No alternate auth or Redis, server-only secret boundary | Separate server/client exports and host configuration gate |

See RESEARCH.md for official Square API evidence and the plugin README for installation,
OAuth scope decisions, credential handling, test gates and the public interface.
The code remains inside the starter PR, independent of Payload/Medusa APIs. No new
dependency or lockfile changes.

## Verification status

Added OAuth, lifecycle, authorization, client/plugin and PostgreSQL contract tests.
Tests were authored but have not been run locally; npm DNS was unavailable in this
execution. GitHub CI is the repository verification gate. Mocked storage tests
are not evidence of actual database concurrency or live provider behavior.

Remaining: real isolated Postgres tests and migration execution; actual Square
Sandbox consent, callback and revocation; host organization membership lookup,
settings page, webhook and durable scheduler mounting; native handoff/PKCE if
needed; security review; standalone package publishing and compatibility checks.
Do not enable the production integration until these are verified. No credentials,
production calls, merchant charges, npm publication, merge or deployment.
