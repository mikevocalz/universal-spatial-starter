# Backend

**Status: the first part is built (W4a).** Payload v4 and Better Auth run on Postgres from [`packages/payload`](../packages/payload), and `apps/web` serves them at `/payload-api`. Users, sign-in, media and the guest bag merge work today. Products, checkout, the admin UI and the rest come in later waves. The storefront still runs from the bundled seed catalog, so you can build the UI without a database.

## What is built and what is next

| Piece | State | Decided in |
| --- | --- | --- |
| Payload v4 (`4.0.0-beta.12`), REST at `/payload-api` | Built. Served by `apps/web/app/payload-api/[...slug]/route.ts` until W4c moves it to `apps/admin-vite` (same paths) | [ADR 0005](adr/0005-admin-topology.md), [ADR 0010](adr/0010-payload-and-auth-versions.md), [W4 decisions](evidence/W4/DECISIONS.md) A1 |
| Postgres: local in development, [Neon](https://neon.com/) everywhere else | Built. One server-only `DATABASE_URL`, schema `payload`, migrations in `packages/payload/src/migrations` | [ADR 0011](adr/0011-neon-and-bunny-media.md) |
| Better Auth `1.7.29` at `/payload-api/auth` | Built. Email and password, passkey, Apple, Google, bearer sessions for native, JWKS | [W4 endpoint contract](evidence/W4/CONTRACT.md) |
| Collections | Built: `users` (six roles), `media` (Bunny) and `bags`, plus Better Auth's own | [W4 inventory](evidence/W4/INVENTORY.md) |
| Media bytes in Bunny Storage and CDN | Built. Required in production | [ADR 0011](adr/0011-neon-and-bunny-media.md) |
| Auth client (`packages/auth`) and sign-in screens | Next (W4b) | [W4 endpoint contract](evidence/W4/CONTRACT.md) |
| Admin UI, staff two-factor, an admin seed command | Next (W4c) | [ADR 0005](adr/0005-admin-topology.md), [W4 decisions](evidence/W4/DECISIONS.md) A5, A6 |
| Products, categories and materials in Payload | W5 | [W4 inventory](evidence/W4/INVENTORY.md) |
| Checkout (Stripe and Stripe Tax), Studio+ (RevenueCat), Inbox, video | Later | [ADR 0008](adr/0008-tax-and-shipping.md), [DECISIONS.md](evidence/PR0/DECISIONS.md) #8, [ADR 0006](adr/0006-messaging-transport.md) |
| Analytics and monitoring | PostHog and Sentry, not wired yet | Owner decision, 2026-11-29 |

## Run it locally

You need a local Postgres. CI and the W4a checks use Postgres 18; Docker is the quickest way to get one:

```bash
docker run -d --name atelier-pg -p 5432:5432 \
  -e POSTGRES_USER=user -e POSTGRES_PASSWORD=pass -e POSTGRES_DB=starter postgres:18
```

1. `pnpm env:init`. The `DATABASE_URL` in the new `.env.local` already points at that container (`postgresql://user:pass@localhost:5432/starter`).
2. `pnpm db:migrate` creates the `payload` schema. `pnpm db:migrate:status` shows what ran.
3. `pnpm dev:web`, then check the API: `curl http://localhost:3000/payload-api/auth/ok` answers `{"ok":true}`.
4. Sign up through `POST /payload-api/auth/sign-up/email`. The [endpoint contract](evidence/W4/CONTRACT.md) lists every route. Every sign-up is a `customer`. To make an admin, set the role on an existing account:

   ```sql
   UPDATE payload.users SET role = 'admin' WHERE email = 'you@example.com';
   ```

In development `PAYLOAD_SECRET` and `BETTER_AUTH_SECRET` may stay empty (Payload then uses a fixed development-only secret, and Better Auth its own development default), and mail, Apple, Google and Bunny stay off until you set them. `PAYLOAD_PUSH=true` pushes schema changes without a migration while you iterate. It is opt-in and development only.

The native app sends `Origin: spatialstarter://` on auth calls. If you change the app scheme in `apps/mobile/app.config.ts`, change `AUTH_NATIVE_APP_ORIGIN` to match.

## Staging and production

1. **Neon.** Create a project with one branch per environment ([branching](https://neon.com/docs/introduction/branching)). Put each branch's pooled connection string (the host ends in `-pooler`) in that environment's `DATABASE_URL` ([pooling](https://neon.com/docs/connect/connection-pooling)).
2. **Migrate on purpose.** CI never migrates production. Run migrations yourself over the direct host (the same string without `-pooler`), because the pooler does not keep the session state migrations need:

   ```bash
   APP_ENV=production DATABASE_URL='<direct connection string>' pnpm db:migrate
   ```

3. **Secrets.** Generate `PAYLOAD_SECRET` and `BETTER_AUTH_SECRET` per environment with `openssl rand -base64 32`. Never reuse one across environments.
4. **What production refuses.** Payload and auth will not start without `DATABASE_URL`, `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`, an https `BETTER_AUTH_URL`, and Bunny's zone, password and CDN URL. They also refuse `PAYLOAD_PUSH=true`. A server-only value under a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` name is refused in every environment, development included. Staging builds run with `NODE_ENV=production`, so staging gets the same checks.
5. **Hosts.** Set the values in Vercel (Preview for staging, Production for production) and in the matching EAS environment. See [Deployment](DEPLOYMENT.md).

**Preview databases.** [`.github/workflows/neon-preview.yml`](../.github/workflows/neon-preview.yml) gives each pull request its own Neon branch, `preview/pr-<number>`, migrates it, and deletes it when the PR closes. It stays off until you set the repository variables `NEON_PROJECT_ID` and `NEON_PREVIEW_PARENT` and the secret `NEON_API_KEY`. `NEON_PREVIEW_PARENT` must be a branch of seed or scrubbed data, never production; the workflow refuses `main` and `production`.

**Tests.** CI runs `packages/payload`'s integration test against a throwaway Postgres container, so it needs no Neon account. To run it locally, set `ATELIER_TEST_DATABASE_URL` to a local database whose name ends in `_test`. The test drops its `payload` schema, and refuses any other database.

## Database commands

| Command | What it does |
| --- | --- |
| `pnpm db:migrate` | Runs pending migrations against `DATABASE_URL` for the current `APP_ENV` |
| `pnpm db:migrate:status` | Lists migrations and whether each ran |
| `pnpm db:migrate:create <name>` | Writes a new migration from your collection changes |
| `pnpm db:types` | Regenerates Payload's TypeScript types |

Each one loads the root env files first (through `tooling/with-env.mjs`), then runs the matching script in `packages/payload`. The first migration cannot be rolled back with `migrate:down`; reset the database or the Neon branch instead ([W4 inventory](evidence/W4/INVENTORY.md)).

## Seed data

The ATELIER catalog lives in [`packages/assets/seed`](../packages/assets/seed):

| File | What it is |
| --- | --- |
| `products.json` | The source: 50 products with slug, title, category, collection, price in USD cents, dimensions in millimetres, material options, a design note, gallery images and `status: "draft"` |
| `catalog.ts` | Generated from `products.json` by `tooling/build-starter-images.mjs` and imported by the apps. Do not edit it by hand |
| `media/` | Hero, product and swatch images named in the catalog |

Materials are defined in `packages/app/storefront/materials.ts`. The six lead products in `LEAD_SLUGS` (`packages/app/storefront/catalog.ts`) get the full product experience.

```bash
pnpm seed                    # validate and summarise
pnpm seed --json             # print the validated catalog
pnpm seed --target payload   # write it to Payload (arrives with W5's product collections)
```

`pnpm seed` checks every product's fields, that each material exists, that each lead product is in the catalog, that `catalog.ts` matches `products.json`, and that the gallery images exist. Six gallery images are held back for review on purpose ([SOURCE_PROVENANCE.md](SOURCE_PROVENANCE.md)); the seed reports and skips them.

Payload has no product collections yet, so `--target payload` explains and exits. Once W5 adds them, it is meant to create the categories, collections, materials and products as drafts, so a merchant publishes them, and to upload the gallery images to Bunny. It will use `DATABASE_URL` for the selected `APP_ENV`, so `APP_ENV=staging pnpm seed --target payload` seeds the staging branch.

## Not verified

- W4a ran the migration, sign-up, sign-in, sessions and the bag merge against local Postgres 18 ([W4 inventory](evidence/W4/INVENTORY.md), "Runtime verification"). Nothing has run against Neon or on Vercel yet.
- The `pnpm db:*` commands are new in this page and have not been run against a database.

[Back to the docs index](README.md)
