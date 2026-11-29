# W4 skills ledger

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
