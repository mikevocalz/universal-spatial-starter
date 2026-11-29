# 11. Neon Postgres for data, Bunny for media bytes

Date: 2026-11-29

## Status

Accepted. Restates NYC-MON's `docs/adr/0005-neon-and-bunny-media.md` (accepted 2026-10-05) for ATELIER, as the master prompt's §W4 Neon table asks. Built in W4a.

## Context

ATELIER runs Payload v4 with Better Auth on Payload through `@delmaredigital/payload-better-auth` ([ADR 0010](0010-payload-and-auth-versions.md)). It needs one relational database for Payload's collections and Better Auth's users, sessions, accounts, verification records and passkeys, and a store for product photography and 3D models that a CDN can serve. NYC-MON made the same choice for the same stack and has run it since October 2026.

## Decision

1. **Neon Postgres is the database.** Payload connects through `postgresAdapter` from `@payloadcms/db-postgres` with the standard `pg` driver. No Neon SDK, serverless driver or Data API is added.
2. **One server-only `DATABASE_URL`.** Local Postgres in development (`postgresql://user:pass@localhost:5432/starter` in `.env.example`), the Neon connection string everywhere else. It is never named `NEXT_PUBLIC_*` or `EXPO_PUBLIC_*`: `packages/payload/src/env.ts` refuses to start if any public name holds a server-only value or a Postgres URL, and `packages/payload/src/__tests__/database-url-boundary.test.ts` fails if any file names one.
3. **Pool and schema, copied from NYC-MON's `payload.config.ts`:** `max: 8`, `connectionTimeoutMillis: 10_000`, `query_timeout: 30_000`, `schemaName: 'payload'`.
4. **Migrations only in production.** `push` is `process.env.PAYLOAD_PUSH === 'true'`, and production refuses `PAYLOAD_PUSH=true`. Migrations live in `packages/payload/src/migrations` and run with `pnpm --filter @acme/payload migrate` (`payload migrate --force-accept-warning`) over Neon's direct, non-pooled host. The app itself uses the pooled host.
5. **Auth data lives in the same schema.** Better Auth reaches Postgres only through `payloadAdapter`, so its rows are Payload documents in `payload.*` and branch with the rest of the data.
6. **No Neon Managed Auth, no Supabase.** Either would be a second identity system beside Better Auth. ATELIER's sign-in needs Better Auth plugins and hooks (passkey, bearer sessions for native, JWT/JWKS, account-linking rules, Payload's `betterAuthStrategy`) that Neon Managed Auth does not expose.
7. **Media bytes in Bunny Storage, served by Bunny CDN.** `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_PASSWORD`, `BUNNY_STORAGE_REGION`, `BUNNY_CDN_URL`. Postgres holds the media metadata and the CDN URL. The storage password is server-only. Uploads go through Bunny's documented Storage HTTP API (`packages/payload/src/storage/bunnyMedia.ts`), not the S3-compatible preview. Files over Vercel's 4.5 MB body limit go up in chunks through `storage/stagedUpload.ts`.
8. **Production refuses to start without Bunny,** without `DATABASE_URL`, or without `PAYLOAD_SECRET` (`readServerEnv` in `env.ts`, called before `buildConfig`). With `disableLocalStorage`, an upload without Bunny would save a record with no bytes.
9. **Commerce writes are transactional.** Bags (and, from W5/W6, carts, orders, transactions and stock changes) run inside Payload transactions on this connection. The bag merge takes a per-customer advisory lock inside its transaction (`packages/payload/src/bags/lock.ts`).

## Preview and test databases

- Each pull request gets its own Neon branch, `preview/pr-<number>`, a copy-on-write child of `NEON_PREVIEW_PARENT`. `.github/workflows/neon-preview.yml` creates it, runs the migrations against it, and deletes it when the PR closes.
- `NEON_PREVIEW_PARENT` names a branch of seed or scrubbed data, never production: a child of production would carry real sessions and password hashes into a job that runs the PR's code. The workflow refuses `main` and `production` as parents.
- The workflow is inert until the owner sets the repository variables `NEON_PROJECT_ID` and `NEON_PREVIEW_PARENT` and the secret `NEON_API_KEY`. It never runs from a fork or for Dependabot.
- The production branch is never migrated by CI. Production migrations are a deliberate step against the direct URL.
- Wiring the branch URL into a preview deployment's environment is left to the hosting lane, which picks the host.
- CI's own tests run against a Postgres service container, not Neon, so a test run costs nothing and needs no credentials.

## Alternatives considered

- **Supabase (database, auth or storage).** A second identity system and a second storage API. Rejected, as in NYC-MON.
- **Neon Managed Auth.** Lacks the Better Auth plugins and server hooks above. Rejected.
- **Neon's serverless driver.** Worth it on edge runtimes; Payload runs on Node, where `pg` with a pool is the adapter's own path. Not added.
- **Neon Object Storage or Payload's local disk for media.** Local disk does not survive serverless deploys; Bunny's CDN is the delivery path NYC-MON already runs. Rejected.

## Consequences

- Database state and media bytes have different lifecycles: restoring a Neon branch does not restore Bunny objects.
- Every preview environment can run against real, migrated data without touching production.
- A missing Bunny, database or secret setting fails loudly at the first Payload request in production instead of losing uploads.
