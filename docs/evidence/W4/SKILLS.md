# W4a skills ledger (Payload and auth, server half)

Format: `docs/spec/prompts/SKILLS.md` §L. "Loaded" means the skill was invoked through the Skill tool in the session that did the work.

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| `payload` | `~/.claude/skills/payload` (the package copy, `packages/payload/node_modules/payload/skills/payload/SKILL.md`, exists after install; `AGENTS.md` now names that path) | Collection shape, field-level access returning booleans only, `overrideAccess: true` plus `req` for server writes, transactions threaded through `req` | `packages/payload/src/collections/*.ts`, `bags/endpoints.ts` |
| `better-auth-best-practices` | `~/.claude/skills/better-auth-best-practices` | `basePath`, `trustedOrigins`, `additionalFields` with `input: false`, plugin import paths (`better-auth/plugins/jwt`, `/bearer`) | `packages/payload/src/auth/options.ts` |
| `better-auth-security-best-practices` | `~/.claude/skills/better-auth-security-best-practices` | Rate-limit storage in the database with per-path rules, CSRF and origin checks left on, `encryptOAuthTokens`, background tasks for mail | `auth/options.ts`, `integration.test.ts` (untrusted origin refused) |
| `email-and-password-best-practices` | `~/.claude/skills/email-and-password-best-practices` | Password 10 to 128, `revokeSessionsOnPasswordReset`, `sendOnSignIn` for verification, the lockout guard when verification is required without a sender | `auth/options.ts`, `auth/templates.ts` |
| `neon-postgres` | `~/.claude/skills/neon-postgres` | Pooled host for the app, direct host for migrations; branch per PR | `.env.example`, `docs/adr/0011-neon-and-bunny-media.md`, `.github/workflows/neon-preview.yml` |
| `backend-patterns` | `~/.claude/skills/backend-patterns` | Validation before the transaction, one error shape per endpoint, `Cache-Control: private, no-store` on every API response | `bags/endpoints.ts`, `handler.ts` |
| `api-design` | `~/.claude/skills/api-design` | One option object per call, no stringly-typed state, documented exports | `access/helpers.ts`, `bags/merge.ts`, `CONTRACT.md` |
| `ecc:database-migrations` | ECC plugin 2.2.3 | Migrations only in production, generated migration reviewed and committed, down() checked by test | `src/migrations/`, `migration-sql.test.ts` |
| `ecc:postgres-patterns` | ECC plugin 2.2.3 | Unique index on `bags.customer_id`, transaction-scoped advisory lock instead of `SELECT … FOR UPDATE` on a row that may not exist yet | `bags/lock.ts`, `integration.test.ts` (concurrent merges) |
| `tdd-workflow` | `~/.claude/skills/tdd-workflow` | Patch regression tests run red against upstream files first, then green with the patch; the bearer `me` failure was found by a test written before the fix | `PATCHES.md`, `__tests__/` |
| `product-decisions` | `~/.claude/skills/product-decisions` | BUILD / STRIKE / DEFER on the mount host, guest bag, guest checkout, JWKS, first-user admin, staff 2FA, role reads | `DECISIONS.md` |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | Commit messages, PR body, ADR 0011, this folder, mail copy in `templates.ts` | `docs/evidence/W4/`, PR body |
| `verification-before-completion` | `~/.claude/skills/verification-before-completion` | Every gate exit code read from its log; runtime claims backed by the curl transcript; anything not run marked NOT VERIFIED | `PERF.md`, `INVENTORY.md`, PR body |

## W4b (auth client, account screens, guest bag merge)

"Loaded" means invoked through the Skill tool in the session that did the work.

| Skill | Applied to | Artifact |
| --- | --- | --- |
| `better-auth-best-practices` | Client plugins, `$fetch`, session signal, absolute callback URLs | `packages/auth/src/createAuth.ts` |
| `better-auth-security-best-practices` | Account enumeration in copy, token storage, origin handling | `packages/app/copy/account.ts`, `auth-client.native.ts` |
| `email-and-password-best-practices` | Verification and reset flows, `redirectTo`, single-use tokens, same reply for unknown addresses | `ForgotPasswordScreen.tsx`, `ResetPasswordScreen.tsx` |
| `expo:expo-router` | Tab stack registration for pushed screens, no components in `app/` | `TabStack.tsx`, `registry.ts` (`tabStackScreens`) |
| `expo:expo-ui` | `@expo/ui` TextInput props (keyboard, autofill, accessibility label) | `packages/ui/html/native-input.native*.tsx` |
| `expo:building-native-ui` | Keyboard-aware scroll, safe areas, `selectable` on the email | `screens/account/parts.tsx` |
| `react-native-best-practices` | Native modules behind platform forks; SecureStore over AsyncStorage | `packages/app/account/*.native.ts` |
| `frontend-patterns` | Field checks on submit, one redirect path | sign-in and sign-up screens |
| `accessibility` | Labels, live regions, focus on first invalid field, 44/48 targets | `parts.tsx`, `REVIEW.md` A-rows |
| `ux-heuristics-review` | Session error state distinct from signed out (H1, H9); resend kept visible | `AccountScreen.tsx` |
| `persuasive-ux` | Reduction: one row per method, email last; the bag reassurance line | `accountCopy.signedOutBody` |
| `product-decisions` | Ten decisions; Mobbin structure references pulled 2026-11-29 (Thumbtack, Wolt, Mesh, ClassPass, ASOS) | `DECISIONS-W4b.md`, `AccountScreen.tsx` header |
| `no-ai-slop` | Copy, docblocks, commits, PR body, this folder | `copy/account.ts`, `docs/evidence/W4/` |
| `verification-before-completion` | Every gate exit code read from its log; device rows NOT VERIFIED | `PERF.md`, `DEVICES.md` |

No Swift or Kotlin was written, so the `swift` and `kotlin` skills were not loaded. Native code comes only from the added modules, checked by the compile-only builds (`PERF.md`).
