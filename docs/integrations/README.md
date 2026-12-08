# Starter provider setup and acceptance

Start here before turning on provider keys. A configured variable or passing
unit test doesn't establish that a sandbox account, hosted job, or device ran.
Keep development, staging, and production accounts separate; give each host only
the credentials its section in [Environments](../ENVIRONMENT.md) calls for.

| Integration | Owner and host | Configure and verify |
| --- | --- | --- |
| **Payload + Better Auth + Neon** | Payload's web/admin hosts own content, accounts and entitlement projections. Medusa has a separate Postgres database. | [Backend](../BACKEND.md), [auth routes and sessions](../AUTH-CONTRACT.md), [migrate/deploy](../DEPLOYMENT.md), [backup and restore](../OPERATIONS.md). Test account switching and guest cart import against local Postgres. |
| **Medusa + Stripe** | Medusa owns carts, prices/stock, payment sessions, refunds and orders. Payload's Stripe key is for customer identity only. | [Ownership](../adr/0015-commerce-and-stripe-boundary.md), [separate webhook endpoints](../billing/webhooks.md), [Stripe test setup](../release/TEST-MODE.md). Same Stripe test account/mode, different webhook signing secrets. Reconcile guest and signed-in order receipts, cancellation/refund, and stock; do not use an analytics total as a ledger. |
| **Meilisearch** | Medusa owns live catalog visibility and prices. Public catalog search and staff POS use separate indexes, credentials and instances. | [Setup, Health and disposable provider test](catalog-search.md). Indexed search failures never fall back silently. An index responding does not verify freshness or permission scope. |
| **Catalog taxonomy** | Medusa owns category, collection, tag and media relationships. The separate Payload projection preserves editorial copy and drafts. | [Migration, sync and repair](catalog-taxonomy.md). Verify idempotence, reparent/reorder, unpublish and deletion in a disposable environment. |
| **RevenueCat** | Web/native billing SDKs use platform public keys; Payload verifies and owns the app's entitlement projection. Not used for physical carts. | [RevenueCat project, offerings and sandbox](../billing/revenuecat.md), [webhook ownership](../billing/webhooks.md). Test purchase, restore and entitlement changes from the same enrolled account before release. |
| **Resend, Twilio and Expo push** | Account mail is on the Payload host; business receipts and appointment/order messages use the Medusa Postgres outbox. | [Auth email](../AUTH-CONTRACT.md), [host-specific variables](../ENVIRONMENT.md), [notification ownership and retries](../adr/0021-order-messaging-outbox.md). Run the business-notification test with mocked providers, then verify configured sandbox transport and replay separately. |
| **Bunny storage/CDN** | Payload owns media metadata and authorization. Bunny serves approved media; it doesn't own products or price. | [Media configuration](../ENVIRONMENT.md), [catalog media guide](../SEED-CATALOG.md), [asset/variant reconciliation](ATELIER-VARIANT-MEDIA.md). Verify a test asset's upload, approval and storefront read-back in an isolated zone. |
| **Square** | Sandbox integration in the admin and Medusa, with separate scoped capabilities for catalog, booking and in-person payments. | [Square onboarding, scopes and endpoint setup](square.md), [connector and profile gating](SQUARE-BUSINESS-CONNECTOR.md), [catalog preview](ATELIER-SQUARE-IMPORT-PREVIEW.md). A dry run or fixture is not a verified card payment or booking. |
| **PostHog** | Product analytics on web/native and supported server flows; separate from order management and finance. | [Projects, host and consent settings](../analytics/posthog.md), [event ownership](../analytics/events.md), [dashboards](../analytics/dashboards.md). A test with no provider call proves consent behavior, not ingestion. |
| **Sentry** | Web/native reliability and supported server flows; source map upload token is for the build, not the client. | [Configuration, scrub rules and sampling](../observability/sentry.md), [alerts](../observability/alerts.md). Verify one staging error/trace and source mapping without logging account or checkout data. |
| **Fishjam** | Scoped authenticated conversations and consultations, not a commerce or customer database. | [Concierge and session gates](../ATELIER_AI_CONCIERGE.md), [environment](../ENVIRONMENT.md). Check an authorized join, recovery, expiry and unauthorized denial with test identities. |

## Test sequence for a new buyer

1. Run the [fresh-clone setup](../GETTING_STARTED.md). Keep test databases
   disposable and run the source migrations in the documented order. Never put
   a production hostname into a test variable. Check that web, admin and
   Medusa connect to the intended hosts.
2. Follow the [merchant guide](../MERCHANT-GUIDE.md) for real catalog changes and
   the [seed guide](../SEED-CATALOG.md) for demo inventory. Verify the web and app
   publishable keys are scoped to their own Medusa sales channels.
3. Use the [release checklist](../release/DEPLOY-CHECKLIST.md) for test payers,
   webhook separation, Sentry/PostHog setup and environment gates. Verify
   purchase/refund state with Medusa/Stripe and membership with RevenueCat.
4. If a step fails, use the [runbooks](../runbooks/) before changing keys or
   rerunning a write. Record the exact app commit, test environment and result;
   don't record secrets or recipient, address, payment and account details.
5. Keep a provider disabled until its own test succeeds. Verify optional
   providers such as Meilisearch against the running release. The presence of
   an SDK or a feature branch is not a configured integration.
