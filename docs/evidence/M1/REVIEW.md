# M1 review

An `ecc:security-reviewer` subagent read the diff (`git diff origin/main...HEAD`) before the PR left draft. It found nothing critical or high. Each finding and what was done:

| # | Finding | Severity | Done |
| --- | --- | --- | --- |
| 1 | `payload_product` on the Store API reads Payload on every request; with Payload down, those requests answered 500. | Medium | `list` now returns no content and logs a warning when Payload fails, so the product still loads from Medusa. A cache in front of `list` is follow-up F4. |
| 2 | The service account may update every product field, not only the four it owns. A leaked key could rewrite copy. | Low | Accepted. The sync has to resend a published document's content when an editor has a draft pending (DECISIONS 6), so the account needs update access to the content fields. The key rotates without a release (Payload admin, Service accounts). |
| 3 | `fetch` followed redirects. | Low | `redirect: "error"` in `src/modules/payload/service.ts`. |
| 4 | A comma in an id or handle widens a Payload `in` lookup. | Low | The sync refuses any id or handle containing a comma. |
| 5 | No test shows `POST /admin/payload/sync` needs a session. | Low | Added: "refuses the full-sync route without an admin session" (401). |
| 6 | Restoring an old version might clear the sync-owned fields. | Low (unverified by the reviewer) | Confirmed: restore skips the fallback to the stored value, and the test went red with `handle` null. A `beforeChange` hook on `products` now keeps `medusaId`, `handle`, `options` and `variants` on every update that is not the sync's. The test "keeps the Medusa fields when an editor restores an older version" fails without the hook and passes with it. |

The reviewer also checked and found sound: the service-account gate (set by Payload's API-key strategy, not by anything a caller sends), create and delete rules, the absence of price and stock fields, `crossSiteWrite` with the API-key header, the key never appearing in errors or logs, `PAYLOAD_SERVER_URL` coming only from operator config, `list` returning published documents only, the `readUserId` change, and `sync-server.ts` being test-only (not exported, refuses any database that is not local and `*_test`, listens on 127.0.0.1).

## Codex review (on 57a7e58)

| Finding | Done |
| --- | --- |
| Deleting a product pruned every option its document named, including a shared option another product still uses. | Fixed: an option is pruned only when Medusa no longer has it (one Query read). The lifecycle test now deletes one of two products sharing an option and checks the option and the other product survive; it fails without the fix. |
| A crash between the published write and the draft write over a pending draft leaves the editor's draft inactive, with no compensation entry. | Not fixed in M1 (follow-up F5). The draft stays in version history and can be restored by an editor. A real fix needs either an atomic Payload endpoint for "update published, keep draft" or a durable marker the next sync can act on; both are larger than this lane. |
