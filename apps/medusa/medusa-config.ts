import { defineConfig, loadEnv, Modules } from "@medusajs/framework/utils"

import { payloadSyncOptions, readMedusaEnv, stripeOptions } from "./src/env"
import { deliveryFulfillmentProviders } from "./src/fulfillment-providers"
import { assertPostgresInfrastructure } from "./src/infra/postgres/guard"
import { BETTER_AUTH_PROVIDER } from "./src/modules/better-auth/service"
import { meiliOptions, searchMode, staffMeiliOptions } from "./src/modules/search-meilisearch/engine"
import { ticketDeliveryEmailModule } from "./src/modules/ticket-delivery-email"
import { squarePosProofKeyFrom } from "./src/square-pos-proof"
import { stripeTaxOptions } from "./src/tax-providers"

// Loads apps/medusa/.env (and .env.<NODE_ENV>) into process.env; values
// already in the environment win.
loadEnv(process.env.NODE_ENV || "development", process.cwd())

const env = readMedusaEnv()
const stripe = stripeOptions()
const payloadSync = payloadSyncOptions()
const stripeTax = stripeTaxOptions()
const search = searchMode()
const catalogSearchModules = search === "meilisearch" ? [{
  resolve: "@medusajs/medusa/search",
  options: {
    index_prefix: meiliOptions().prefix,
    providers: [{ resolve: "./src/modules/search-meilisearch", id: "meilisearch", options: { ...meiliOptions(), staff: staffMeiliOptions() } }],
  },
}] : []
// A payment provider that declines every authorisation, so the integration
// suite can test a failed payment without Stripe. Registered only under Jest
// (NODE_ENV=test) on a local database. It lives under src/ because Medusa
// resolves a relative provider path there (@medusajs/utils
// dist/common/normalize-import-path-with-source.js).
const declineProvider =
  process.env.NODE_ENV === "test" && !env.strict
    ? [{ resolve: "./src/modules/test-decline-payment", id: "decline" }]
    : []

// Point-of-sale payments that Square already took (src/modules/square-pos-payment).
// Its proof key is derived from JWT_SECRET (src/square-sync.ts), so it needs
// no setting of its own and is never the JWT key itself.
const squarePosProofKey = squarePosProofKeyFrom(env.jwtSecret)

// Infrastructure modules on Postgres, in every environment: no Redis and
// none of Medusa's in-memory defaults (docs/adr/0013-medusa-on-postgres-only.md).
// Each module below replaces the default Medusa would otherwise load for that
// key; assertPostgresInfrastructure (src/infra/postgres/guard.ts) refuses to
// boot a config where one of them is missing.
const infra = {
  directDatabaseUrl: env.directDatabaseUrl,
  poolMax: env.infraPoolMax,
  strict: env.strict,
  heartbeatSeconds: env.jobHeartbeatSeconds,
}

const infrastructureModules = [
  // `key` names the Medusa module each local one replaces.
  { key: Modules.EVENT_BUS, resolve: "./src/modules/event-bus-postgres", options: infra },
  { key: Modules.WORKFLOW_ENGINE, resolve: "./src/modules/workflow-engine-postgres", options: infra },
  { key: Modules.CACHE, resolve: "./src/modules/cache-postgres", options: infra },
  {
    resolve: "@medusajs/medusa/locking",
    options: {
      providers: [{ resolve: "./src/modules/locking-postgres", id: "locking-postgres", is_default: true }],
    },
  },
  {
    // The Caching module (MEDUSA_FF_CACHING turns on Medusa's own use of it;
    // Medusa marks that flag work in progress, so it stays off). Its built-in
    // memory provider is off; entries live in Postgres for every instance.
    resolve: "@medusajs/medusa/caching",
    options: {
      in_memory: { enable: false },
      providers: [{ resolve: "./src/modules/caching-postgres", id: "caching-postgres", is_default: true, options: infra }],
    },
  },
]

// Medusa Admin signs staff in with a bearer token instead of a cookie
// session. Medusa keeps cookie sessions in Redis, DynamoDB or process memory
// (@medusajs/framework dist/http/express-loader.js); with neither of the first
// two, a session would die with its process and never reach a second
// instance. The dashboard reads this at build time
// (@medusajs/admin-bundler dist/index.js, ADMIN_AUTH_TYPE).
process.env.ADMIN_AUTH_TYPE ??= "jwt"

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: env.databaseUrl,
    // Medusa's own knex pool. With the infrastructure pool and one LISTEN
    // connection it is everything one process opens (docs/runbooks/medusa-postgres.md).
    databaseDriverOptions: { pool: { min: 1, max: env.dbPoolMax } },
    workerMode: env.workerMode,
    http: {
      storeCors: env.storeCors,
      adminCors: env.adminCors,
      authCors: env.authCors,
      jwtSecret: env.jwtSecret,
      jwtExpiresIn: env.jwtExpiresIn,
      cookieSecret: env.cookieSecret,
      // One identity (prompt 3 M2): customers sign in only through Better
      // Auth, staff only through Medusa's own invite-only emailpass accounts
      // (P3-0 DECISIONS.md 4). The map limits which provider each actor may
      // use (https://docs.medusajs.com/learn/configurations/medusa-config#httpauthmethodsperactor),
      // so POST /auth/customer/emailpass/register, a second sign-up, is refused.
      // Marketplace vendor people sign in with emailpass too, and only after
      // redeeming a staff invite (src/marketplace/vendor-invites.ts).
      authMethodsPerActor: {
        user: ["emailpass"],
        customer: [BETTER_AUTH_PROVIDER],
        vendor: ["emailpass"],
      },
    },
  },
  admin: {
    // The worker process serves no HTTP, so it does not build the admin.
    disable: env.disableAdmin || env.workerMode === "worker",
    backendUrl: env.backendUrl,
  },
  modules: [
    ...catalogSearchModules,
    {
      // Listing providers replaces the default list, so emailpass (staff) is
      // named again (https://docs.medusajs.com/resources/references/auth/provider).
      resolve: "@medusajs/medusa/auth",
      options: {
        providers: [
          { resolve: "@medusajs/medusa/auth-emailpass", id: "emailpass" },
          { resolve: "./src/modules/better-auth", id: BETTER_AUTH_PROVIDER, options: env.betterAuth },
        ],
      },
    },
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: [
          // The stock Stripe provider, reusing Better Auth's Stripe customer
          // (src/modules/stripe). Still pp_stripe_stripe, and still only with
          // STRIPE_API_KEY, whose live-key refusal is in src/env.ts.
          ...(stripe ? [{ resolve: "./src/modules/stripe", id: "stripe", options: stripe }] : []),
          { resolve: "./src/modules/square-pos-payment", id: "square-pos", options: { proofKey: squarePosProofKey } },
          ...declineProvider,
        ],
      },
    },
    // Stripe Tax as a Tax Module provider (M4, src/modules/stripe-tax). Without
    // STRIPE_API_KEY only Medusa's built-in tp_system is registered, and
    // src/tax-providers.ts allows that on a local database only.
    {
      resolve: "@medusajs/medusa/tax",
      options: {
        providers: stripeTax ? [{ resolve: "./src/modules/stripe-tax", id: "stripe", options: stripeTax }] : [],
      },
    },
    // Fulfillment providers. Listing providers replaces Medusa's default
    // list, so the manual provider (parcel and white-glove) is named again.
    // Own-driver local delivery is added only when switched on
    // (src/fulfillment-providers.ts).
    {
      resolve: "@medusajs/medusa/fulfillment",
      options: { providers: deliveryFulfillmentProviders() },
    },
    // White-glove delivery slots (M4).
    { resolve: "./src/modules/delivery-slot" },
    // Approved business accounts, buyers and quote terms (B2B, PR #132).
    { resolve: "./src/modules/b2b" },
    // Marketplace vendors and the commission ledger (PR #132). No payouts.
    { resolve: "./src/modules/marketplace" },
    // Showroom and curbside pickup handovers (src/pickup.ts).
    { resolve: "./src/modules/pickup" },
    // Gift cards and store credit: a balance ledger redeemed through Medusa's
    // cart and order credit lines (src/store-credit.ts).
    { resolve: "./src/modules/store-credit" },
    // Downloads and gift cards sold as products: what an order granted its
    // customer (src/digital.ts).
    { resolve: "./src/modules/digital" },
    // Square POS synchronization and point-of-sale ledger (src/modules/square-sync).
    // Inert until a binding exists; provider calls stay off until Payload's
    // Square host hands out merchant tokens (SQUARE_ACCESS_TOKEN_URL).
    { resolve: "./src/modules/square-sync" },
    // Ticketing and box office: venues, seating, events, sessions, ticket
    // types, holds and admission credentials, on Medusa's ticket booking
    // recipe (https://docs.medusajs.com/resources/recipes/ticket-booking).
    { resolve: "./src/modules/ticketing" },
    // Issued tickets by email through Resend (src/modules/ticket-delivery-email),
    // registered under TICKET_DELIVERY_SENDER. Only with RESEND_API_KEY and
    // BUSINESS_NOTIFICATION_EMAIL_FROM; without them deliveries wait.
    ...ticketDeliveryEmailModule(),
    // Local delivery jobs, drivers and tracking timeline (src/modules/delivery-dispatch).
    { resolve: "./src/modules/delivery-dispatch" },
    // Product content in Payload (Prompt 3, M1), as Medusa's Payload guide
    // registers it (step 3e). Off until PAYLOAD_SERVER_URL and
    // PAYLOAD_API_KEY are set.
    { resolve: "./src/modules/payload", options: payloadSync },
    // Restaurant menus, modifiers and the kitchen display (#130). Always
    // registered so its tables exist; BUSINESS_INDUSTRY decides whether its
    // routes answer (src/modules/restaurant/feature.ts).
    { resolve: "./src/modules/restaurant" },
    ...infrastructureModules,
  ],
})

assertPostgresInfrastructure(module.exports)
