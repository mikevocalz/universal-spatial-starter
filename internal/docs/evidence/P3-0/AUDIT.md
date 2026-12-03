# Phase 0 audit: Medusa beside Payload (ATELIER prompt 3)

2026-11-29. Branch `feat/m0-medusa-backend`, on `main` at `8a2d874` (W5, #62).

How to read the citations:

- `docs:` is a Medusa docs page, read as Markdown through its `/index.html.md` URL. The Medusa docs MCP server (`https://docs.medusajs.com/mcp`) was not connected in this session, so the docs pages were fetched directly.
- `release:` is a GitHub release note (`gh api repos/medusajs/medusa/releases/tags/<tag>`).
- `src:` is installed source, as `path:line` under `node_modules/.pnpm/<package>/node_modules/<package>/`.
- `repo:` is this repository.

Status words follow master-prompt law 13: PASS, FAIL or NOT VERIFIED.

## 1. State of the repo

- Merged on `main`: W0 to W4 (#53 to #61) and W5 (#62, `8a2d874`). W6, the Payload-only checkout, was never built.
- `@payloadcms/plugin-ecommerce` is not installed. No `package.json` in the repo names it (`grep -rn plugin-ecommerce --include=package.json`).
- Payload's collections are `users, media, bags, pages, products, materials, spatial-models` (repo: `packages/payload/src/payload.config.ts:72`).
- Commerce-shaped data in Payload today:
  - `bags` holds a signed-in customer's bag lines, with opaque `productId` and `variantId` strings (repo: `packages/payload/src/collections/Bags.ts:6-11`). W4 recorded that Medusa takes bags over in M5 (repo: `docs/evidence/W4/DECISIONS.md:8`).
  - No orders, carts, transactions or prices exist anywhere.
- W5 made `products` a content document keyed by `handle`, the Medusa handle, with an admin-only `medusaId` (repo: `packages/payload/src/collections/Products.ts:11-12, :82-90`). That is the shape M1 syncs into.
- So the M1 migration off the ecommerce plugin does not apply.

## 2. The Payload integration tutorial

Source for this section: docs: https://docs.medusajs.com/resources/integrations/guides/payload, read in full, with its code at https://github.com/medusajs/examples/tree/main/payload-integration.

**Versions stated.** Medusa v2.16.0 (revisited for global product options), Payload v3.54.0, Node v22.22.0+. It assumes the Cloud DTC monorepo: `apps/backend` for Medusa and `apps/storefront` for Next.js, with Payload inside the storefront.

**Files on the Medusa side** (relative to the Medusa app):

- `src/modules/payload/types.ts`, `service.ts`, `index.ts`. The last is `Module("payload", { service })`, which exports `PAYLOAD_MODULE`.
- `medusa-config.ts` registers the module with the options `serverUrl`, `apiKey` and `userCollection`. `.env` holds `PAYLOAD_SERVER_URL`, `PAYLOAD_API_KEY` and `PAYLOAD_USER_COLLECTION`.
- `src/links/product-payload.ts` is a read-only link from `ProductModule.linkable.product` to `{ serviceName: PAYLOAD_MODULE, alias: "payload_product", primaryKey: "product_id" }`.
- `src/workflows/steps/`: `create-payload-items.ts`, `update-payload-items.ts`, `retrieve-payload-items.ts`, `delete-payload-items.ts`.
- `src/workflows/`: `create-payload-product-options.ts`, `create-payload-products.ts`, `delete-payload-products.ts`, `create-payload-product-variant.ts`, `update-payload-product-variants.ts`, `delete-payload-product-variants.ts`, `delete-payload-product-options.ts`, `update-payload-product-options.ts`, `update-payload-products.ts`.
- `src/subscribers/`: `product-option-created.ts`, `products-sync-payload.ts`, `product-created.ts`, `product-deleted.ts`, `variant-created.ts`, `variant-updated.ts`, `variant-deleted.ts`, `option-deleted.ts`, `option-updated.ts`, `product-updated.ts`.
- `src/api/admin/payload/sync/[collection]/route.ts`. Its `POST` emits `<collection>.sync-payload`.
- `src/admin/lib/sdk.ts` and `src/admin/routes/settings/payload/page.tsx`, the "Sync Products to Payload" page.
- `src/api/middlewares.ts`, with `allowFields("payload_product")` on matcher `/store/products` and no `method`.

**Files on the Payload and storefront side:**

- Dependencies: `payload`, `@payloadcms/next`, `@payloadcms/richtext-lexical`, `sharp`, `@payloadcms/db-postgres`, `graphql`.
- `src/app/(payload)/…` copied from the example. The existing routes move under `src/app/(storefront)/`.
- `src/middleware.ts`, `src/payload.config.ts`, `tsconfig.json` (`@payload-config`), `next.config.js` (`withPayload`), and `.env.local` with `PAYLOAD_DATABASE_URL` and `PAYLOAD_SECRET`.
- Collections: `src/collections/Users.ts` (`auth: { useAPIKey: true }`), `Media.ts`, `ProductOptions.ts` (`product-options`), `OptionValues.ts` (`option-values`) and `Products.ts` (`products`).
- Storefront edits: `src/lib/data/products.ts` (`*payload_product` in `fields`), `src/types/global.ts`, `src/lib/util/payload-images.ts`, and the product templates and components.

**Handlers.**

- `product.created` and `products.sync-payload` run `createPayloadProductsWorkflow`. It creates any missing options, creates the `products` document with `medusa_id`, description and variants, then writes `metadata.payload_id` back with `updateProductsWorkflow`.
- `product.updated` runs `updatePayloadProductsWorkflow`, which updates only the product's option references.
- `product-variant.created` pushes the variant into the document's `variants` array. `product-variant.updated` sets the variant's `title` and option values, or pushes it if it is missing. `product-variant.deleted` filters it out.
- `product-option.updated` creates new values, deletes values Medusa no longer has (by `medusa_id`), then updates the option.
- `product-option.deleted` deletes the option's values first, then the option.
- `product.deleted` deletes `products` where `medusa_id` is in the deleted ids.
- Every write step has a compensation: a create is undone by deleting by id, an update by re-patching the previous documents, and a delete by re-creating from `prevData`.

**Production notes.** Payload needs a hosted Postgres. Medusa needs `PAYLOAD_SERVER_URL`, `PAYLOAD_API_KEY` and `PAYLOAD_USER_COLLECTION`. After the first deploy, create the Payload user, enable its API key, redeploy, then run "Sync Products to Payload".

## 3. Version fit

**Medusa.**

- The newest stable release is 2.23.1, published 2026-11-26T15:07Z (`npm view @medusajs/medusa time`). That is past pnpm's 24-hour release-age gate. Every `@medusajs/*` package used here publishes 2.23.1.
- `allowFields` exists in 2.23.1. It arrived in v2.21.0 (release: v2.21.0, "Strict allowed fields in Store API"; docs: https://docs.medusajs.com/learn/fundamentals/api-routes/allowed-fields).
- Global product options exist. The release notes put them in v2.17.0 (release: v2.17.0, PR #13817), while the tutorial and the user guide say v2.16.0. 2.23.1 has them either way.
- 2.23 changes that touch this work (release: v2.23.0, v2.23.1):
  - Express 5 matcher syntax; old patterns throw at startup.
  - React 19 and Vite 8 in the admin, which match this repo's catalog.
  - BullMQ 6 in the Redis modules.
  - Cart completion needs a shipping method for shippable items. The checkout test covers this.

**The tutorial's three Payload assumptions, tested against Payload 4.0.0-beta.12, which this repo pins.** Prompt 3 names beta.6; the repo moved to beta.12 in ADR 0010.

| Assumption | Payload 4.0.0-beta.12 | Result |
| --- | --- | --- |
| REST shape: `POST /<collection>/`, `PATCH /<collection>/?where=…`, `DELETE /<collection>/?where=…`, `GET /<collection>?…` | All six routes exist: `get /`, `post /`, `patch /`, `delete /`, `patch /:id`, `delete /:id` (src: `payload/dist/collections/endpoints/index.js:27-105`). The base differs: ATELIER serves Payload REST at `/payload-api`, not `/api` (repo: `packages/payload/src/auth/options.ts:25`, `PAYLOAD_API_ROUTE`). | Holds. M1 sets `serverUrl` to include `/payload-api` and drops the tutorial's hard-coded `/api` suffix. |
| `Authorization: <userCollection> API-Key <apiKey>` | Same format: ``authHeader?.startsWith(`${collectionConfig.slug} API-Key `)`` (src: `payload/dist/auth/strategies/apiKey.js:7-8`). Keys are matched by HMAC index under every keyring secret (`:11`). | Holds. |
| `import { convertLexicalToMarkdown, convertMarkdownToLexical, editorConfigFactory } from "@payloadcms/richtext-lexical"` | `@payloadcms/richtext-lexical@4.0.0-beta.12` exports all three from its root (`dist/index.d.ts:14, :15, :72`). The signature `convertMarkdownToLexical({ editorConfig, markdown })` is unchanged (`dist/features/converters/markdownToLexical/index.d.ts`), as is `editorConfigFactory.default({ config })` (`dist/utilities/editorConfigFactory.d.ts:6-10`). Read from `npm pack`; the package is not installed in this repo yet. | Holds. M1 adds `@payloadcms/richtext-lexical` at the Payload pin. |

## 4. Service account

- `users` uses `auth: { disableLocalStrategy: true, strategies: [betterAuthStrategy()] }` (repo: `packages/payload/src/collections/Users.ts:19-22`).
- Payload builds its strategy list per collection: first the collection's own `strategies`, then, when `auth.useAPIKey` is set, a `<slug>-api-key` strategy (src: `payload/dist/index.js:449-460`). The two coexist technically.
- They should not share the collection:
  - Prompt 3 section 1 forbids a machine key on a human account.
  - `users` is Better Auth's `user` model (repo: `Users.ts:6-9`). An API-key row there would be a Better Auth user with no session, password or passkey, which every Better Auth flow would treat as a customer.
- Finding: M1 adds a separate auth collection, `service-accounts`, with `auth: { useAPIKey: true, disableLocalStrategy: true }` and no Better Auth strategy. Medusa sends `service-accounts API-Key <key>`. The `products` access rules gate `create`, `delete` and `medusaId` writes on `req.user.collection === 'service-accounts'`, replacing the tutorial's `is_from_medusa` query flag (law 5).
- W5 already reserved `medusaId` for that account (repo: `Products.ts:11-12`). Today it is `adminOnlyFieldAccess` (`:88`).

## 5. Identity

**What a signed-in client holds** (from the installed Better Auth and this repo's options):

- **Web:** the Better Auth session cookie.
- **Native:** a bearer session token from the `bearer()` plugin (`set-auth-token` on sign-in, `Authorization: Bearer` afterwards; repo: `packages/payload/src/auth/options.ts:127-129`).
- **Either client:** a short-lived JWT from `GET /payload-api/auth/token` (repo: `options.ts:130-142`):
  - Signed EdDSA Ed25519.
  - `iss` and `aud` are the Better Auth base origin.
  - Expires in `15m`.
  - Claims: `sub` (the user id), `email` and `role`.
- **Verification:**
  - Better Auth publishes the keys at `/payload-api/auth/jwks` (src: `better-auth/dist/plugins/jwt/index.mjs:26`, `jwksPath ?? "/jwks"`).
  - Issuer and audience default to the base URL origin (src: `better-auth/dist/plugins/jwt/sign.mjs:85-92`, `verify.mjs:35-36`).
- **Session lifetime:** Better Auth's default, 604800 s or 7 days (src: `better-auth/dist/context/create-context.mjs:149`). This repo does not override it.

**Medusa side:**

- A custom auth provider extends `AbstractAuthModuleProvider` from `@medusajs/framework/utils`, has a static `identifier`, and implements `authenticate`, plus `register`, `update`, `validateCallback` and `validateOptions` where they apply.
- `authenticate` returns `{ success, authIdentity }` from `authIdentityProviderService.retrieve({ entity_id })`.
- It is exported with `ModuleProvider(Modules.AUTH, { services: [...] })` and registered under the `@medusajs/medusa/auth` module's `providers`, which must keep `emailpass` because the list replaces the default (docs: https://docs.medusajs.com/resources/references/auth/provider).
- `projectConfig.http.authMethodsPerActor` restricts which providers each actor type may use. By default `user` is limited to `emailpass`, and other actors may use any provider (docs: https://docs.medusajs.com/learn/configurations/medusa-config#httpauthmethodsperactor).

**Identity to customer:**

- The auth identity stores the actor id in `app_metadata` as `customer_id` (docs: https://docs.medusajs.com/resources/commerce-modules/auth/auth-identity-and-actor-types).
- `createCustomerAccountWorkflow` creates the customer and calls `setAuthAppMetadataStep` (docs: https://docs.medusajs.com/resources/references/medusa-workflows/createCustomerAccountWorkflow).
- The store flow is `POST /auth/customer/<provider>/register` for a registration token, then `POST /store/customers` with it (docs: https://docs.medusajs.com/resources/storefront-development/customers/register).
- M2 plan: the provider verifies the Better Auth JWT against `/payload-api/auth/jwks`, checking `iss`, `aud` and expiry. It uses `sub` as `entity_id` and resolves or creates the customer through the workflow above.

## 6. Medusa in production

| Need | What Medusa expects | Source | M0 |
| --- | --- | --- | --- |
| Postgres | `projectConfig.databaseUrl` | docs: https://docs.medusajs.com/learn/configurations/medusa-config | `DATABASE_URL`, server-only, Medusa's own database |
| Session store | `projectConfig.redisUrl` or `sessionOptions.dynamodbOptions`; without either, sessions are in process memory (`@medusajs/framework` `dist/http/express-loader.js`) | docs: https://docs.medusajs.com/learn/configurations/medusa-config#redisurl | No cookie sessions; bearer JWTs only (ADR 0013, NOREDIS decision N7) |
| Event bus | Redis or in-memory module | docs: https://docs.medusajs.com/resources/infrastructure-modules/event | `src/modules/event-bus-postgres` on pg-boss (ADR 0013) |
| Workflow engine | Redis or in-memory module | docs: https://docs.medusajs.com/resources/infrastructure-modules/workflow-engine | `src/modules/workflow-engine-postgres`: Medusa's orchestrator on Postgres storage (ADR 0013) |
| Locking | `@medusajs/medusa/locking` with a provider; Medusa ships `locking-postgres` | docs: https://docs.medusajs.com/resources/infrastructure-modules/locking/postgres | Official Postgres provider, subclassed (`src/modules/locking-postgres`) |
| Caching | `@medusajs/medusa/caching` with a provider | docs: https://docs.medusajs.com/resources/infrastructure-modules/caching | `src/modules/caching-postgres` (ADR 0013) |
| Worker mode | `projectConfig.workerMode`: `shared`, `server` or `worker` | docs: https://docs.medusajs.com/learn/production/worker-mode | `MEDUSA_WORKER_MODE` |
| Admin hosting | `admin.disable`, `admin.backendUrl` | docs: https://docs.medusajs.com/learn/configurations/medusa-config#disable | `MEDUSA_DISABLE_ADMIN`, `MEDUSA_BACKEND_URL`; the worker never builds the admin |
| File storage | S3 file provider (`@medusajs/medusa/file-s3`); the local provider is for development only | docs: https://docs.medusajs.com/resources/infrastructure-modules/file/s3 | Not wired: follow-up F3 |
| Secrets and CORS | `JWT_SECRET` and `COOKIE_SECRET` are required in production; `STORE_CORS`, `ADMIN_CORS`, `AUTH_CORS` | docs: https://docs.medusajs.com/learn/deployment/general | `src/env.ts` refuses to start production without them |

- The deployment guide also asks for at least 2 GB of RAM, a `predeploy: medusa db:migrate` step and a `/health` check (docs: https://docs.medusajs.com/learn/deployment/general).
- Historical (M0): a local boot with `REDIS_URL` set connected all five Redis-backed parts (`/Volumes/QNX/tmp/m0-dev-redis.log`). [ADR 0013](../../../../docs/adr/0013-medusa-on-postgres-only.md) replaced every one of them with a Postgres module; the evidence is in [NOREDIS/VERIFICATION.md](../NOREDIS/VERIFICATION.md).

## 7. Capability check

| Capability | Provided by | Source |
| --- | --- | --- |
| Multi-currency pricing | Pricing and Currency modules | docs: https://docs.medusajs.com/resources/commerce-modules/pricing |
| Stock locations | Stock Location module | docs: https://docs.medusajs.com/resources/commerce-modules/stock-location |
| Reservations | Inventory module (`ReservationItem`) | docs: https://docs.medusajs.com/resources/commerce-modules/inventory/concepts |
| Shipping options | Fulfillment module | docs: https://docs.medusajs.com/resources/commerce-modules/fulfillment/shipping-option |
| Tax calculation | Tax module, through a tax module provider (`tp_system` built in) | docs: https://docs.medusajs.com/resources/commerce-modules/tax |
| Promotions | Promotion module | docs: https://docs.medusajs.com/resources/commerce-modules/promotion |
| Returns, exchanges | Order module | docs: https://docs.medusajs.com/resources/commerce-modules/order/return, https://docs.medusajs.com/resources/commerce-modules/order/exchange |
| Draft orders | `@medusajs/draft-order` plugin, open to all users | docs: https://docs.medusajs.com/resources/commerce-modules/order/draft-orders |
| Customer quotes | Custom: a tutorial, no module | docs: https://docs.medusajs.com/resources/examples/guides/quote-management |
| Gift cards | `@medusajs/loyalty-plugin` 2.23.1, MIT | docs: https://docs.medusajs.com/resources/commerce-modules/loyalty/gift-cards |
| White-glove delivery slots | Custom module (M4) | Prompt 3 section 1 |

- NOT FOUND: whether any loyalty-plugin feature needs a Medusa license key. v2.22.0 added license-key checks to some core packages (release: v2.22.0, #16678), and v2.23.1 relicensed core packages as MIT only (#17990).

## 8. React Native

- Medusa's Expo guide uses `@medusajs/js-sdk` as published (docs: https://docs.medusajs.com/resources/storefront-development/guides/react-native-expo). Its configuration is `auth: { type: "jwt", jwtTokenStorageMethod: "custom", storage: AsyncStorage }` with `publishableKey`.
- NOT FOUND: an explicit Hermes statement. The guide adds no fetch or URL polyfills. NOT VERIFIED on React Native 0.88 here, since no device runs are allowed in this lane. M5 checks it under Hermes.
- Storage in ATELIER:
  - The publishable key is public by design (docs: https://docs.medusajs.com/resources/storefront-development/publishable-api-keys), so it can ship as `EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY`.
  - The SDK's custom storage should be `expo-secure-store`, which the app already uses for the Better Auth token (repo: `apps/mobile/package.json:50`), not AsyncStorage.

## 9. Stripe on native

- `@stripe/stripe-react-native` 0.85.1 peers `expo >=46.0.9`, `react-native >=0.75.0`, `react` and `react-native-webview` (`npm view @stripe/stripe-react-native peerDependencies`). Expo 58 and React Native 0.88.1 sit inside those ranges. `react-native-webview` is not in the repo yet.
- Pairing:
  - Medusa's Stripe provider (`pp_stripe_stripe`) creates a PaymentIntent per payment session, and the client secret is `payment_sessions[0].data.client_secret` (docs: https://docs.medusajs.com/resources/storefront-development/checkout/payment/stripe).
  - The native PaymentSheet takes that value as `paymentIntentClientSecret` (docs: https://docs.stripe.com/payments/accept-a-payment?platform=react-native).
  - After payment, the client completes the cart, and Medusa receives Stripe's webhook at `/hooks/payment/stripe_stripe` (docs: https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider/stripe).
- NOT FOUND: a Medusa page for Stripe on React Native. The Expo guide handles only `pp_system_default`.

## Other findings from M0

- F1. Medusa 2.23.1 lets an app-channel cart take a variant whose product is only on the web channel. `POST /store/carts/{id}/line-items` answered 200. Add-to-cart checks stock locations for the cart's channel (src: `@medusajs/core-flows/dist/cart/utils/prepare-confirm-inventory-input.js:140`), not product membership in that channel. The Store API's product list does filter by channel (`integration-tests/http/checkout.spec.ts`). Both channels share one warehouse, so the check passes. M4 adds a guard if the channels ever sell different catalogs.
- F2. Medusa v2 stores amounts in the currency's main unit: `amount: 1250` is $1,250.00, and the test's order total is `1250`. Master-prompt law 9 says minor units. The conversion happens once, at the boundary: M1's catalog seed divides `priceFromUSDCents` by 100, and M5's client turns Medusa amounts into a cents-and-currency type for display.
- F3. In this repo pnpm uses its isolated layout. The `node-linker=hoisted` line in `.npmrc` is not applied by pnpm 12.22.0: there is no root `node_modules/payload`. `medusa build` therefore needs `@medusajs/dashboard` and `@medusajs/admin-shared` declared directly (`apps/medusa/package.json`).
- F4. `@swc/core` 1.16.22 refuses to cache its native binding under a directory with a group-writable parent, and `/Volumes/QNX` is one. Local runs set `SWC_NATIVE_BINDING_CACHE` to a private directory. CI runners are unaffected.
