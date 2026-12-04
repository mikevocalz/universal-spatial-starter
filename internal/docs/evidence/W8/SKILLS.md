# W8 skills

Loaded through the Skill tool before the first edit, as the ATELIER program requires.

| Skill | Used for |
| --- | --- |
| backend-patterns | Endpoint shape, service split (`packages/payload/src/inbox/*`), transactions, error mapping (Medusa 4xx to 422, 5xx to 502) |
| api-design | Request and response shapes, discriminated client types (`packages/app/inbox/types.ts`), explicit units (`total` in the currency's main unit) |
| better-auth-security-best-practices | Session-only identity on every endpoint, no token issuance outside Better Auth, server-only secrets, CSRF left to `handler.ts` |
| expo:expo-router | Routes under the Inbox tab stack (`(tabs)/inbox/[id].tsx`), pushed `/consultations` screens titled from the registry |
| ux-heuristics-review | Connection state on the thread (H1), two-step quote acceptance and cancel confirmation (H3, H5), server messages shown as written (H9) |
| web-designer-pro | The screens reuse the W4 account screens' tokens and parts (`ActionButton`, `AuthSection`, `ChoiceChip`) so the Inbox matches the shipped look |
| no-ai-slop | Copy in `packages/app/copy/inbox.ts` and `consultations.ts`, these evidence files, the PR body |
| verification-before-completion | Every PASS in REVIEW.md and PERF.md comes from a command run in this session, quoted with its exit code |

Docs read for current APIs: Fishjam through context7 (`/websites/fishjam_io`, server SDK, React and React Native clients), then the installed type definitions, because the 0.31 clients differ from the 0.22 and 0.23 docs (`usePeers()` returns `peers`, and the React Native microphone hook has no mute toggle). Medusa secret API key auth through context7 (`/websites/medusajs`, "API Key Concepts").
