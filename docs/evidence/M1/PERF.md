# M1 performance notes

No client bundle changes: the new code runs in Medusa and in Payload's server. Budgets are checked by the gates run on the branch head (see the PR body).

Measured on the local Postgres 18 (Apple silicon), from `apps/medusa/integration-tests/http/payload-sync.spec.ts`:

| What | Result |
| --- | --- |
| The whole sync suite (three scenarios, each starting Payload on a fresh schema) | about 44 s |
| A full sync of 50 already-synced products | reads only, 0 writes |
| Requests per product on a first sync | one product read batch, one option read and one value read per batch of 50, then one write per new option, value and product, and one Medusa metadata update |
