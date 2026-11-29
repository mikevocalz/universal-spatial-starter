# Skills ledger: M1 (prompt 3)

| Skill or server | Ran | Produced |
| --- | --- | --- |
| `payload` | Yes | The `service-accounts` collection, the field-access pattern for sync-owned fields, drafts for sync-created documents, and the migration generated with `payload migrate:create` (its `down()` rewritten by hand, as W5's was). |
| `product-decisions` | Yes | The 18 calls in [DECISIONS.md](DECISIONS.md). |
| `backend-patterns` | Yes | The REST client with timeouts and errors that never carry the API key (`apps/medusa/src/modules/payload/service.ts`), the batch-then-retry full sync with a failure list (`apps/medusa/src/payload-sync.ts`). |
| `ecc:database-migrations` | Yes | Payload: one new migration, rolled down and up on Postgres by `content.integration.test.ts`, and checked by `migration-sql.test.ts`. Medusa: no new tables (the link is read-only), so no Medusa migration. |
| `verification-before-completion` | Yes | Every PASS in [REVIEW.md](REVIEW.md) and the PR body comes from a command run on the branch head. |
| `no-ai-slop` | Yes | A pass over these files, the commit messages and the PR body. |
| `find-skills` | Yes | `npx skills find medusa` lists `medusajs/medusa-agent-skills`. Its `building-with-medusa` SKILL.md, `workflows.md` and `subscribers-and-events.md` were read from GitHub (not installed globally): `.config({ name })` on a repeated step, `transform` for data in a workflow, ids-only event data, and the rule that Medusa prices are stored in the main unit. |
| `ecc:security-reviewer` (subagent) | Yes | A review of the diff before the PR left draft. Findings and what was done about each are in [REVIEW.md](REVIEW.md). |
| Medusa docs MCP | Not connected | The guide was read as Markdown (`https://docs.medusajs.com/resources/integrations/guides/payload/index.html.md`) and its steps are cited in code comments. |
| Design and UX skills, Mobbin | Not run | M1 has no screen. The admin settings page is deferred (DECISIONS 17). |
