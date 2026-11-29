# W4 inventory

## W4b (auth client, account screens, guest bag merge)

### Ported from NYC-MON `packages/auth` (read-only source `~/nyc-mon`)

| NYC-MON | ATELIER | Change |
| --- | --- | --- |
| `createAuth.ts` | `packages/auth/src/createAuth.ts` | Kept: email, passkey, web social, native id-token, sign-up, sign-out, password reset, verification resend, passkey enrolment, `useSession`. Added: `resetPassword`, `listPasskeys`, `sessionHeaders`, the native bearer token store and the native passkey ceremony. Removed: the app-surface header, `birthYear`, `deleteAccount`, `listAccounts`, `changeEmail`, `changePassword`, `linkSocial` (not in W4's done-when) |
| `SignInRequest.ts` | same name | `amazon` provider and `birthYear` removed |
| `SignUpRequest.ts` | same name | `birthYear` removed |
| `AuthResult.ts`, `AuthError.ts`, `toAuthResult.ts` | same names | `AuthDataResult` moved into `AuthResult.ts`; status 0 maps to `NETWORK`; `thrownToAuthResult` for calls that reject |
| `paths.ts` | same name | `nycmon://` to `spatialstarter://`; surface header removed; `BAG_MERGE_PATH`, `AUTH_SCREENS`, `appURL`, `NATIVE_TOKEN_KEY` added |
| `packages/app/features/onboarding/social-sign-in*.ts` | `packages/app/account/social-sign-in*.ts` | `birthYear` removed; redirect scheme `dev.spatialstarter.app:/oauthredirect` |
| `packages/app/features/onboarding/auth.ts` | `packages/app/account/auth-client{,.web,.native}.ts` | Split per platform; native adds SecureStore and the passkey sheet |

Left behind (spec §W4, law 11): age gate and `birthYear`, Amazon, phone and SMS, guardian consent, the app and admin allowlists and their surface header, `@better-auth/oauth-provider`.

### New files

| Path | What |
| --- | --- |
| `packages/auth/src/passkey.ts`, `policy.ts` | Native passkey types and error mapping; password length and email shape checks |
| `packages/app/account/guest-bag-merge.ts`, `use-guest-bag-merge.ts` | Merge request, retry policy, key per guest bag, the shell hook |
| `packages/app/account/native-passkey.ts` | `react-native-passkey` adapter |
| `packages/app/screens/account/*` | Account, sign in, sign up, check your email, forgot and reset password, shared parts |
| `packages/app/copy/account.ts` | All account and sign-in copy |
| `packages/ui/auth-marks.tsx` | Apple and Google marks as SVG |
| `apps/web/app/(shell)/account/*/page.tsx`, `apps/mobile/app/(tabs)/account/*.tsx` | Route files for the five stack screens |

### Dependencies added (catalog, all past pnpm's 24-hour gate)

| Package | Version | Where |
| --- | --- | --- |
| `better-auth`, `@better-auth/passkey` | 1.7.28 now, 1.7.29 once the gate clears at 2026-11-29T16:31Z (ADR 0010) | `packages/auth` |
| `expo-secure-store` | 58.0.3 | app, mobile |
| `expo-apple-authentication` | 58.0.3 | app, mobile |
| `expo-auth-session` | 58.0.20 | app, mobile |
| `expo-crypto` | 58.0.9 | app, mobile |
| `expo-web-browser` | 58.1.0 | app, mobile |
| `react-native-passkey` | 3.6.2 | app, mobile |

### Routes

Five registry entries went live, all `stack` surfaces under `/account`: `sign-in` (moved from the planned `/sign-in`), `sign-up`, `verify-email`, `forgot-password`, `reset-password`. `pnpm verify:routes` lists 21 live and 32 planned.
