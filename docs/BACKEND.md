# Backend

**Status: planned (W4). No backend code is in this repo yet.** Every screen runs from the bundled seed catalog and local state, so you can build and ship the UI without a server. This page records the plan, what you can set up ahead of time, and how the seed data will reach the database.

## The plan

| Piece | Choice | Decided in |
| --- | --- | --- |
| CMS and API | Payload v4 (`4.0.0-beta.12`), hosted by a separate `apps/admin-vite` on `@payloadcms/tanstack-start`. Admin at `/admin`, REST at `/payload-api` | [ADR 0005](adr/0005-admin-topology.md), [ADR 0010](adr/0010-payload-and-auth-versions.md) |
| Database | Postgres on [Neon](https://neon.com/), one branch per environment, through `@payloadcms/db-postgres` | [ADR 0010](adr/0010-payload-and-auth-versions.md) |
| Auth | Better Auth `1.7.29` through `@delmaredigital/payload-better-auth`, mounted at `/payload-api/auth` | [ADR 0010](adr/0010-payload-and-auth-versions.md) |
| Goods checkout | Stripe, with Stripe Tax on the server | [ADR 0008](adr/0008-tax-and-shipping.md) |
| Studio+ subscription | RevenueCat (native SDKs and Web Billing) | [DECISIONS.md](evidence/PR0/DECISIONS.md) #8 |
| Inbox | A Payload Conversations collection, server-sent events and Expo push | [ADR 0006](adr/0006-messaging-transport.md) |
| Analytics and monitoring | PostHog and Sentry | Owner decision, 2026-11-29 |

`apps/web` and `apps/mobile` are clients of the `admin-vite` API; neither mounts Payload. That gives three deployables: the storefront on Vercel, `admin-vite` on Vercel (Nitro's `vercel` preset), and the Expo apps on EAS.

## Set up ahead of time

You can provision accounts and fill env values before the backend code lands. Every variable name is already in the templates; see [Environments](ENVIRONMENT.md#variables-for-the-backend-w4-and-later).

1. **Neon.** Create a project and three branches: `development`, `staging`, `production` ([branching](https://neon.com/docs/introduction/branching)). Copy each branch's pooled connection string into `DATABASE_URL` and its direct string into `DATABASE_URL_UNPOOLED` ([pooling](https://neon.com/docs/connect/connection-pooling)).
2. **Secrets.** Generate `PAYLOAD_SECRET` and `BETTER_AUTH_SECRET` once per environment with `openssl rand -base64 32`. Never reuse a secret across environments.
3. **Auth origins.** Put every storefront origin that calls auth in `BETTER_AUTH_TRUSTED_ORIGINS`, comma-separated. In development that is the web app and Metro (`http://localhost:3000,http://localhost:8081`).
4. **Providers.** Stripe test keys for development and staging, live keys for production; RevenueCat public keys per platform; Resend, Bunny, Fishjam, PostHog and Sentry as you need them.
5. **Hosts.** Copy each value into Vercel (Preview for staging, Production for production) and into the matching EAS environment. See [Deployment](DEPLOYMENT.md).

`PAYLOAD_PUSH=true` lets Payload push schema changes straight to the database. Keep it in development only; staging and production change schema through migrations ([Payload migrations](https://payloadcms.com/docs/database/migrations)).

## Seed data

The ATELIER catalog lives in [`packages/assets/seed`](../packages/assets/seed):

| File | What it is |
| --- | --- |
| `products.json` | The source: 50 products with slug, title, category, collection, price in USD cents, dimensions in millimetres, material options, a design note, gallery images and `status: "draft"` |
| `catalog.ts` | Generated from `products.json` by `tooling/build-starter-images.mjs` and imported by the apps. Do not edit it by hand |
| `media/` | Hero, product and swatch images named in the catalog |

Materials are defined in `packages/app/storefront/materials.ts`; the six lead products in `LEAD_SLUGS` (`packages/app/storefront/catalog.ts`) get the full product experience.

```bash
pnpm seed                    # validate and summarise
pnpm seed --json             # print the validated catalog
pnpm seed --target payload   # write it to Payload on Neon (arrives with W4)
```

`pnpm seed` checks every product's fields, that each material exists, that each lead product is in the catalog, that `catalog.ts` matches `products.json`, and that the gallery images exist. Six gallery images are held back for review on purpose ([SOURCE_PROVENANCE.md](SOURCE_PROVENANCE.md)); the seed reports and skips them.

When W4 lands, `--target payload` is meant to create the categories, collections, materials and products in Payload (as drafts, so a merchant publishes them) and upload the gallery images to media storage. It will read `DATABASE_URL` for the selected `APP_ENV`, so `APP_ENV=staging pnpm seed --target payload` seeds the staging branch. Prices in the seed are starting values; live price and stock move to the commerce backend once it exists.

## Not verified

Payload, Better Auth and the Postgres adapter have been installed and built in the Phase 0 audit, but never run against a database ([ADR 0005](adr/0005-admin-topology.md), "Consequences"). W4 verifies the runtime and confirms each env variable name against the code it adds.

[Back to the docs index](README.md)
