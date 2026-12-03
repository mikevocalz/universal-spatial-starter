# Skills ledger: Phase 0 and M0 (prompt 3)

Prompt 3 section 3 asks each PR to record which skills ran and what each produced. A skill marked "not run" did not run; this lane did not use it.

| Skill or server | Ran | Produced |
| --- | --- | --- |
| `product-decisions` | Yes | The nine section 9 answers in [DECISIONS.md](DECISIONS.md), each BUILD, STRIKE or DEFER with what would reopen it. |
| `backend-patterns` | Yes | The env reader that fails closed in production (`apps/medusa/src/env.ts`) and the idempotent seed (`apps/medusa/src/scripts/seed.ts`). |
| `ecc:database-migrations` | Yes | Migrations only: `medusa db:migrate`, no schema push. Medusa's database is separate from Payload's ([ADR 0012](../../../../docs/adr/0012-medusa-backend.md)). |
| `verification-before-completion` | Yes | Every PASS in [AUDIT.md](AUDIT.md) and the PR body comes from a command run on this branch. |
| `no-ai-slop` | Yes | A pass over AUDIT.md, DECISIONS.md, ADR 0012, the commit messages and the PR body. |
| `ecc:security-reviewer` (subagent) | Yes | A review of the diff before the PR left draft. Findings and fixes are in the PR thread. |
| Medusa docs MCP (`https://docs.medusajs.com/mcp`) | Not connected | Not connected in this session. Medusa docs pages were read as Markdown (`<url>/index.html.md`) instead, and each is cited by URL in AUDIT.md. |
| Medusa agent skills (`building-with-medusa`, `db-generate`, `db-migrate`) | Not run | Not installed in this environment. M0 adds no custom module, so `db-generate` had no model to run on. M1 installs the pack before writing the `payload` module. |
| Payload skill (`node_modules/payload/skills/payload/SKILL.md`) | Not run | M0 changes nothing in Payload. M1 loads it for the `service-accounts` collection and the `products` access rules. |
| Design and UX skills (section 3C), Mobbin | Not run | M0 has no screen. The Medusa admin is Medusa's own (screenshot: `medusa-admin-login.png`). |
