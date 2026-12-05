# Backend

**Status: built.** Two servers sit behind the storefront, and each owns different facts ([merchant guide](MERCHANT-GUIDE.md)):

- **Payload v4 and Better Auth** ([`packages/payload`](../packages/payload)) own words, photographs, pages, 3D models, materials and accounts. `apps/web` serves them at `/payload-api` for the storefront, and [`apps/admin-vite`](../apps/admin-vite) serves the Payload admin at `/admin` plus the same `/payload-api` for the admin's own calls.
- **Medusa 2** ([`apps/medusa`](../apps/medusa)) owns prices, stock, carts, orders and payments, on its own database ([ADR 0012](adr/0012-medusa-backend.md)). Products are created in Medusa and synced into Payload.

The Shop home and product pages read from `/payload-api`, so they show their retry and empty states until Payload has a database. The rest of the storefront, the labs and Storybook run without one.

## What is built and what is next

| Piece | State | Decided in |
| --- | --- | --- |
| Payload v4 (`4.0.0-beta.12`) and Better Auth (`1.7.29`) at `/payload-api` and `/payload-api/auth` | Built. Email and password, passkey, Apple, Google, bearer sessions for native, JWKS | [ADR 0010](adr/0010-payload-and-auth-versions.md), [Auth contract](AUTH-CONTRACT.md) |
| Postgres: local in development, [Neon](https://neon.com/) everywhere else | Built. One server-only `DATABASE_URL`, schema `payload`, migrations in `packages/payload/src/migrations` | [ADR 0011](adr/0011-neon-and-bunny-media.md) |
| Auth client (`packages/auth`) and the account screens on web and native | Built, with the guest bag merge on sign-in | [Auth contract](AUTH-CONTRACT.md#guest-cart-merge) |
| Payload admin (`apps/admin-vite`), staff two-factor (opt-in), `seed:admin` | Built | [ADR 0005](adr/0005-admin-topology.md), [Auth contract](AUTH-CONTRACT.md#sign-in-methods) |
| Products, options, materials, pages and 3D models in Payload; `seed:content` | Built. Content only: no price, variant or stock field | [ADR 0015](adr/0015-commerce-and-stripe-boundary.md) |
| Medusa backend, Medusa to Payload product sync, one sign-in across both, the two admins linked | Built | [ADR 0012](adr/0012-medusa-backend.md), [Auth contract](AUTH-CONTRACT.md#medusa-side-the-customer-session), [Merchant guide](MERCHANT-GUIDE.md) |
| Commerce setup in Medusa: parcel and white-glove shipping with delivery slots, Stripe Tax (Medusa's system provider locally), promotions, returns and exchanges, quotes as draft orders, material samples | Built. The Stripe Tax leg and a real Stripe webhook are not verified yet | [ADR 0015](adr/0015-commerce-and-stripe-boundary.md) |
| Ticketing and box office: venues, seating, sessions, holds, Square box-office payments (Sandbox), QR admission, refunds, reports | Backend built; no admin or register screens yet | [Ticketing](TICKETING.md) |
| Media bytes in Bunny Storage and CDN | Built. Required in production | [ADR 0011](adr/0011-neon-and-bunny-media.md) |
| Sentry on the web server (`packages/observability`) | Built | [ADR 0017](adr/0017-sentry-observability.md), [Sentry setup](observability/sentry.md) |
| Stripe checkout, Studio+ (RevenueCat), PostHog | In open pull requests, not on main yet | [ADR 0008](adr/0008-tax-and-shipping.md), [ADR 0014](adr/0014-revenuecat-membership.md) |

## Run it locally

You need a local Postgres. CI and the backend checks use Postgres 18; Docker is the quickest way to get one:

```bash
docker run -d --name atelier-pg -p 5432:5432 \
  -e POSTGRES_USER=user -e POSTGRES_PASSWORD=pass -e POSTGRES_DB=starter postgres:18
```

1. `pnpm env:init`. The `DATABASE_URL` in the new `.env.local` already points at that container (`postgresql://user:pass@localhost:5432/starter`).
2. `pnpm db:migrate` creates the `payload` schema. `pnpm db:migrate:status` shows what ran.
3. `pnpm seed --target payload --standalone` loads the 50 products, materials, photographs and the home page. Without Medusa, `--standalone` creates the product documents in Payload itself.
4. `pnpm dev:web`, then check the API: `curl http://localhost:3000/payload-api/auth/ok`.
5. Sign up in the storefront's Account tab, or through `POST /payload-api/auth/sign-up/email` ([Auth contract](AUTH-CONTRACT.md)). Every sign-up is a `customer`.
6. Make yourself staff and open the admin:

   ```bash
   pnpm --filter @acme/payload seed:admin --email you@example.com --allow-unverified
   pnpm --filter admin-vite dev                                       # http://localhost:5174/admin
   ```

   `seed:admin` promotes an existing account to `admin` (`--role` picks another staff role). Locally, with no mail set up, your sign-up stays unverified, so pass `--allow-unverified`; never use it for an address you have not checked. To create the account instead, set `ADMIN_SEED_PASSWORD` for that one command, then unset it. Staff can turn on two-factor from `/admin/account`; it is not mandatory yet.

In development `PAYLOAD_SECRET` and `BETTER_AUTH_SECRET` may stay empty (Payload then uses a fixed development-only secret, and Better Auth its own development default), and mail, Apple, Google and Bunny stay off until you set them. `PAYLOAD_PUSH=true` pushes schema changes without a migration while you iterate. It is opt-in and development only.

The native app sends `Origin: spatialstarter://` on auth calls. If you change the app scheme in `apps/mobile/app.config.ts`, change `AUTH_NATIVE_APP_ORIGIN` to match.

### Medusa, when you need prices, stock or checkout

Medusa is optional for content and sign-in work. It reads its own `apps/medusa/.env` (template: [`apps/medusa/.env.example`](../apps/medusa/.env.example)) and its own database, never Payload's:

```bash
docker exec atelier-pg createdb -U user medusa   # the database apps/medusa/.env.example names
cp apps/medusa/.env.example apps/medusa/.env
pnpm --filter medusa db:migrate
pnpm --filter medusa seed                  # store, region, channels, shipping, tax, delivery zone
pnpm --filter medusa seed:catalog          # the 50 ATELIER products and material samples
pnpm --filter medusa dev                   # http://localhost:9000, Medusa Admin at /app
```

To sync products into Payload, give Medusa a Payload service account key (`PAYLOAD_SERVER_URL`, `PAYLOAD_API_KEY` in `apps/medusa/.env`), then run `pnpm seed --target payload` without `--standalone`: it fills the documents the sync created. For Payload's "Price and stock" panel, set `MEDUSA_BACKEND_URL` and `MEDUSA_PUBLISHABLE_KEY` in the root env file. The [merchant guide](MERCHANT-GUIDE.md) says which admin owns what.

## Staging and production

1. **Neon.** Create a project with one branch per environment ([branching](https://neon.com/docs/introduction/branching)). Put each branch's pooled connection string (the host ends in `-pooler`) in that environment's `DATABASE_URL` ([pooling](https://neon.com/docs/connect/connection-pooling)).
2. **Migrate on purpose.** CI never migrates production. Run migrations yourself over the direct host (the same string without `-pooler`), because the pooler does not keep the session state migrations need:

   ```bash
   APP_ENV=production DATABASE_URL='<direct connection string>' pnpm db:migrate
   ```

3. **Secrets.** Generate `PAYLOAD_SECRET` and `BETTER_AUTH_SECRET` per environment with `openssl rand -base64 32`. Never reuse one across environments.
4. **What production refuses.** Payload and auth will not start without `DATABASE_URL`, `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`, an https `BETTER_AUTH_URL`, and Bunny's zone, password and CDN URL. They also refuse `PAYLOAD_PUSH=true`. A server-only value under a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` name is refused in every environment, development included. Staging builds run with `NODE_ENV=production`, so staging gets the same checks.
5. **Hosts.** Set the values in Vercel (Preview for staging, Production for production) on both the `apps/web` and `apps/admin-vite` projects, and in the matching EAS environment. Medusa runs on its own Node host with Postgres only, a server and a worker ([ADR 0012](adr/0012-medusa-backend.md), [ADR 0013](adr/0013-medusa-on-postgres-only.md)). See [Deployment](DEPLOYMENT.md).

**Preview databases.** [`.github/workflows/neon-preview.yml`](../.github/workflows/neon-preview.yml) gives each pull request its own Neon branch, `preview/pr-<number>`, migrates it, and deletes it when the PR closes. It stays off until you set the repository variables `NEON_PROJECT_ID` and `NEON_PREVIEW_PARENT` and the secret `NEON_API_KEY`. `NEON_PREVIEW_PARENT` must be a branch of seed or scrubbed data, never production; the workflow refuses `main` and `production`.

**Tests.** CI runs `packages/payload`'s integration test against a throwaway Postgres container, so it needs no Neon account. To run it locally, set `ATELIER_TEST_DATABASE_URL` to a local database whose name ends in `_test`. The test drops its `payload` schema, and refuses any other database.

## Database commands

| Command | What it does |
| --- | --- |
| `pnpm db:migrate` | Runs pending migrations against `DATABASE_URL` for the current `APP_ENV` |
| `pnpm db:migrate:status` | Lists migrations and whether each ran |
| `pnpm db:migrate:create <name>` | Writes a new migration from your collection changes |
| `pnpm db:types` | Regenerates Payload's TypeScript types |
| `pnpm --filter @acme/payload seed:admin --email <address>` | Makes an account staff (`--role`, `--name`, `--allow-unverified`) |
| `pnpm --filter medusa db:migrate` | Runs Medusa's migrations against `apps/medusa/.env`'s database |

Each one loads the root env files first (through `tooling/with-env.mjs`), then runs the matching script in `packages/payload`. The first migration cannot be rolled back with `migrate:down`; reset the database or the Neon branch instead: Payload's `migrateDown` deletes from `payload_migrations` after the first migration's `down()` has dropped that table. Later migrations roll back normally.

## Seed data

The [seed catalog and products guide](SEED-CATALOG.md) is the canonical inventory/schema and end-to-end seed, reconciliation, and media publication runbook. It distinguishes the 129 staged image records from actual provider publication, and keeps stable SKUs separate from physical material labels.


The ATELIER catalog lives in [`packages/assets/seed`](../packages/assets/seed):

| File | What it is |
| --- | --- |
| `products.json` | The source: 50 products with slug, title, category, collection, price in USD cents, dimensions in millimetres, material options, a design note, gallery images and `status: "draft"` |
| `catalog.ts` | Generated from `products.json` by `tooling/build-starter-images.mjs` and imported by the apps. Do not edit it by hand |
| `media/` | Hero, product and swatch images named in the catalog |

Materials are defined in `packages/app/storefront/materials.ts`. The six lead products in `LEAD_SLUGS` (`packages/app/storefront/catalog.ts`) get the full product experience.

```bash
pnpm seed                                  # validate and summarise
pnpm seed --json                           # print the validated catalog
pnpm seed --target payload                 # validate, then fill the products Medusa synced
pnpm seed --target payload --standalone    # validate, then create the products in Payload
```

`pnpm seed` checks every product's fields, that each material exists, that each lead product is in the catalog, that `catalog.ts` matches `products.json`, and that the gallery images exist. Six gallery images are held back for review on purpose ([SOURCE_PROVENANCE.md](SOURCE_PROVENANCE.md)); the seed reports and skips them.

`--target payload` then runs Payload's content seed with only the env files for the current `APP_ENV` loaded, so `APP_ENV=staging pnpm seed --target payload` seeds staging. It is idempotent and fills only empty fields, so an editor's changes stay. Photographs upload to Bunny when it is configured; without it the 25 bundled photographs still draw.

## Not verified

- None of this page's steps has been run against Neon, on Vercel or on a Medusa host.
- The root `pnpm db:*` commands and `pnpm seed --target payload` have not been run against a database; they call the package scripts listed above.

[Back to the docs index](README.md)
