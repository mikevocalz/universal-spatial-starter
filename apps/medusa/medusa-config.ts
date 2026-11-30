import { defineConfig, loadEnv } from "@medusajs/framework/utils"

import { payloadSyncOptions, readMedusaEnv, stripeOptions } from "./src/env"
import { BETTER_AUTH_PROVIDER } from "./src/modules/better-auth/service"
import { stripeTaxOptions } from "./src/tax-providers"

// Loads apps/medusa/.env (and .env.<NODE_ENV>) into process.env; values
// already in the environment win.
loadEnv(process.env.NODE_ENV || "development", process.cwd())

const env = readMedusaEnv()
const stripe = stripeOptions()
const payloadSync = payloadSyncOptions()
const stripeTax = stripeTaxOptions()
// A payment provider that declines every authorisation, so the integration
// suite can test a failed payment without Stripe. Registered only under Jest
// (NODE_ENV=test) on a local database. It lives under src/ because Medusa
// resolves a relative provider path there (@medusajs/utils
// dist/common/normalize-import-path-with-source.js).
const declineProvider =
  process.env.NODE_ENV === "test" && !env.strict
    ? [{ resolve: "./src/modules/test-decline-payment", id: "decline" }]
    : []

// Redis-backed infrastructure modules replace the in-memory defaults when
// REDIS_URL is set. Production requires it (src/env.ts); development and the
// integration tests run on the defaults. docs/adr/0012-medusa-backend.md.
const redisModules = env.redisUrl
  ? [
      { resolve: "@medusajs/medusa/event-bus-redis", options: { redisUrl: env.redisUrl } },
      { resolve: "@medusajs/medusa/workflow-engine-redis", options: { redis: { redisUrl: env.redisUrl } } },
      {
        resolve: "@medusajs/medusa/caching",
        options: {
          providers: [
            { resolve: "@medusajs/medusa/caching-redis", id: "caching-redis", is_default: true, options: { redisUrl: env.redisUrl } },
          ],
        },
      },
      {
        resolve: "@medusajs/medusa/locking",
        options: {
          providers: [
            { resolve: "@medusajs/medusa/locking-redis", id: "locking-redis", is_default: true, options: { redisUrl: env.redisUrl } },
          ],
        },
      },
    ]
  : []

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: env.databaseUrl,
    redisUrl: env.redisUrl,
    workerMode: env.workerMode,
    http: {
      storeCors: env.storeCors,
      adminCors: env.adminCors,
      authCors: env.authCors,
      jwtSecret: env.jwtSecret,
      cookieSecret: env.cookieSecret,
      // One identity (prompt 3 M2): customers sign in only through Better
      // Auth, staff only through Medusa's own invite-only emailpass accounts
      // (P3-0 DECISIONS.md 4). The map limits which provider each actor may
      // use (https://docs.medusajs.com/learn/configurations/medusa-config#httpauthmethodsperactor),
      // so POST /auth/customer/emailpass/register, a second sign-up, is refused.
      authMethodsPerActor: {
        user: ["emailpass"],
        customer: [BETTER_AUTH_PROVIDER],
      },
    },
  },
  admin: {
    // The worker process serves no HTTP, so it does not build the admin.
    disable: env.disableAdmin || env.workerMode === "worker",
    backendUrl: env.backendUrl,
  },
  modules: [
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
    // White-glove delivery slots (M4).
    { resolve: "./src/modules/delivery-slot" },
    // Product content in Payload (Prompt 3, M1), as Medusa's Payload guide
    // registers it (step 3e). Off until PAYLOAD_SERVER_URL and
    // PAYLOAD_API_KEY are set.
    { resolve: "./src/modules/payload", options: payloadSync },
    ...redisModules,
  ],
})
