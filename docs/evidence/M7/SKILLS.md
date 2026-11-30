# M7 skills

Loaded through the Skill tool before the first edit:

| Skill | Used for |
| --- | --- |
| `no-ai-slop` | OPERATIONS.md, the three runbooks, the README section, these evidence files, the commit messages and the PR body |
| `backend-patterns` | The reconcile split into a pure diff (`src/reconcile/diff.ts`), storage (`store.ts`) and the run (`run.ts`); read-only admin routes |
| `ecc:postgres-patterns` | The report table: `timestamptz`, `jsonb` findings, `text` ids, an index on `started_at desc` for the newest-first read |
| `verification-before-completion` | Every claim in REVIEW.md and the PR body is PASS, FAIL or NOT VERIFIED with the command behind it |

Subagent: `ecc:security-reviewer` over the branch diff (findings and fixes in REVIEW.md).
