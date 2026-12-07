import { staffPromotionsEndpoint } from './admin/staff-promotions.ts';
import { commerceAnalyticsEndpoint } from './admin/commerce-analytics.ts';
import { staffOrdersEndpoint } from './admin/staff-orders.ts';
// ATELIER's Payload config: Postgres on Neon through `postgresAdapter`, Better
// Auth on Payload through @delmaredigital/payload-better-auth, Bunny for media
// bytes (docs/adr/0011-neon-and-bunny-media.md). The collections cover
// storefront content (pages, products, materials, 3D models), the Medusa
// sync's service account and the option collections it fills, and the Inbox:
// conversations, messages, quotes, consultation slots and push tokens.
// apps/admin-vite renders the admin from this config.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { betterAuthCollections, createBetterAuthPlugin, payloadAdapter } from '@delmaredigital/payload-better-auth';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { seoPlugin } from '@payloadcms/plugin-seo';
import { betterAuth } from 'better-auth';
import { buildConfig } from 'payload';
import { STAFF_ROLES } from './access/roles.ts';
import { adminWorkspaceAccessEndpoint, adminWorkspaceCustomersEndpoint, adminWorkspaceCustomerSearchEndpoint, adminWorkspaceEndpoint } from './admin/workspace-endpoint.ts';
import { customizeAuthCollection } from './auth/collections.ts';
import { AUTH_BASE_PATH, authEmailFrom, betterAuthOptions, MIN_PASSWORD_LENGTH, PAYLOAD_API_ROUTE, PAYLOAD_ORIGINS, sendMail } from './auth/options.ts';
import { createPayloadEmailAdapter } from './auth/payload-email.ts';
import { AnalyticsConsent } from './collections/AnalyticsConsent.ts';
import { AuditLogs } from './collections/AuditLogs.ts';
import { businessCapabilitiesEndpoint } from './business/endpoint.ts';
import { claimDeploymentOnInit } from './business/claim.ts';
import { postgresMarkerStore } from './business/marker-postgres.ts';
import { readDeploymentBusiness } from './business/deployment.ts';
import { gateCollection, gateEndpoint } from './business/gate.ts';
import { ConsultationSlots } from './collections/ConsultationSlots.ts';
import { SchedulingEvents } from './collections/SchedulingEvents.ts';
import { Conversations } from './collections/Conversations.ts';
import { CustomerNotes } from './collections/CustomerNotes.ts';
import { Entitlements } from './collections/Entitlements.ts';
import { pieceExportEndpoint } from './exports/endpoints.ts';
import { Materials } from './collections/Materials.ts';
import { Media } from './collections/Media.ts';
import { MembershipPlans } from './collections/MembershipPlans.ts';
import { Messages } from './collections/Messages.ts';
import { Pages } from './collections/Pages.ts';
import { CatalogTaxonomy } from './collections/CatalogTaxonomy.ts';
import { OptionValues, ProductOptions } from './collections/ProductOptions.ts';
import { Products } from './collections/Products.ts';
import { PushTokens } from './collections/PushTokens.ts';
import { Quotes } from './collections/Quotes.ts';
import { RoomProjects } from './collections/RoomProjects.ts';
import { ServiceAccounts } from './collections/ServiceAccounts.ts';
import { ShowroomRooms } from './collections/ShowroomRooms.ts';
import { SpatialModels } from './collections/SpatialModels.ts';
import { SubscriptionProjections } from './collections/SubscriptionProjections.ts';
import { Users } from './collections/Users.ts';
import { WebhookEvents } from './collections/WebhookEvents.ts';
import { Wishlists } from './collections/Wishlists.ts';
import { previewMediaCollection } from './storage/previewMedia.ts';
import { readServerEnv } from './env.ts';
import { reportError } from './hooks.ts';
import { conciergeTextEndpoints } from './inbox/concierge-text-endpoints.ts';
import { conciergeAvatarEndpoints } from './inbox/concierge-avatar-endpoints.ts';
import { revenueCatWebhookEndpoint } from './revenuecat/webhook.ts';
import { stripeCustomerEndpoint } from './stripe/customer.ts';
import { readStripeEnv } from './stripe/env.ts';
import { JournalAuthors } from './blog/author-collection.ts';
import { JournalPosts } from './blog/article-collection.ts';
import { JournalComments } from './blog/comments.ts';
import { stripeAuthPlugins } from './stripe/plugin.ts';
import { getSquareHost } from './square-host/host.ts';

const dirname = path.dirname(fileURLToPath(import.meta.url));
// Throws before anything connects when production is missing Bunny, the
// database URL or the Payload secret, or when a server-only value sits under
// a NEXT_PUBLIC_ or EXPO_PUBLIC_ name.
const env = readServerEnv(process.env);
// The business this deployment serves (docs/BUSINESS-PROFILES.md). A module
// it has off keeps its tables, but its collections deny every access and its
// endpoints answer 404 (business/gate.ts).
const business = readDeploymentBusiness(process.env);
const on = (module: (typeof business.modules)[number]) => business.modules.includes(module);
// Stripe stays off, with an explicit state on the admin Health view, until
// both its values are set; a live key without STRIPE_ALLOW_LIVE_MODE is refused.
const stripeEnv = readStripeEnv(process.env);
// No connection or plugin endpoints unless the host explicitly enables Sandbox.
const squareHost = getSquareHost();

export default buildConfig({
  ...(process.env.PAYLOAD_TELEMETRY_DISABLED === 'true' ? { telemetry: false } : {}),
  email: createPayloadEmailAdapter(authEmailFrom, sendMail),
  admin: {
    user: Users.slug,
    // Paths in admin components resolve from this package; the generated
    // map lives in the app that renders the admin.
    importMap: {
      baseDir: dirname,
      importMapFile: path.resolve(dirname, '../../../apps/admin-vite/src/routes/_payload/importMap.js'),
    },
    components: {
      // Keeps the panel on the system theme while it is in auto mode
      // (src/admin/RootThemeSync.ts).
      providers: ['./admin/RootThemeSync.ts#RootThemeSync'],
      beforeDashboard: ['./admin/WorkspaceHome.tsx#WorkspaceHome'],
      beforeNavLinks: ['./admin/WorkspaceHome.tsx#OrdersLink'],
      views: {
        commerceAnalytics: { Component: './admin/CommerceAnalyticsView.tsx#CommerceAnalyticsView', path: '/analytics', exact: true },
        staffPromotions: { Component: './admin/StaffPromotionsView.tsx#StaffPromotionsView', path: '/promotions', exact: true },
        staffOrders: { Component: './admin/StaffOrdersView.tsx#StaffOrdersView', path: '/orders', exact: true },
        // The login form's "Forgot password" asks Better Auth to send the
        // reset link to `${routes.admin}/reset-password?token=…`. The auth
        // plugin registers only the login view, so this one is mounted here.
        betterAuthResetPassword: {
          Component: {
            path: '@delmaredigital/payload-better-auth/components#ResetPasswordView',
            clientProps: { minPasswordLength: MIN_PASSWORD_LENGTH },
          },
          path: '/reset-password',
          exact: true,
        },
        // Integrations > Square. Mounted on every host so the generated import
        // map does not depend on the environment; with Square off, its
        // endpoints answer 404 and the view says Square is not enabled.
        squareIntegration: {
          Component: './admin/square/SquareIntegrationView.tsx#SquareIntegrationView',
          path: '/integrations/square',
          exact: true,
        },
      },
    },
    dashboard: {
      widgets: [
        { slug: 'atelier-overview', label: 'Overview', Component: '/admin/OverviewWidget.tsx#OverviewWidget', minWidth: 'medium' },
        { slug: 'atelier-health', label: 'Health', Component: '/admin/HealthWidget.tsx#HealthWidget', minWidth: 'medium' },
      ],
      defaultLayout: [
        { widgetSlug: 'atelier-overview', width: 'full' },
        { widgetSlug: 'atelier-health', width: 'full' },
      ],
    },
  },
  routes: {
    api: PAYLOAD_API_ROUTE,
  },
  auth: {
    // Payload's own token is never issued (Users has disableLocalStrategy),
    // so it reads none from `Authorization: Bearer`. That header carries
    // Better Auth's bearer session for the native app, and Payload's `me`
    // operation (payload/dist/auth/operations/me.js:49) decodes any token it
    // extracted as a JWT, which answered 500 for every native `users/me`
    // (docs/AUTH-CONTRACT.md, "Sessions"). betterAuthStrategy still reads the header.
    jwtOrder: ['cookie'],
  },
  collections: [
    Users,
    ServiceAccounts,
    previewMediaCollection(Media, env.readOnlyPreviewMedia),
    gateCollection(Wishlists, on('wishlist')),
    Pages,
    Products,
    ProductOptions,
    CatalogTaxonomy,
    OptionValues,
    Materials,
    previewMediaCollection(SpatialModels, env.readOnlyPreviewMedia),
    gateCollection(RoomProjects, on('spaces')),
    gateCollection(MembershipPlans, on('membership')),
    SubscriptionProjections,
    Entitlements,
    AnalyticsConsent,
    WebhookEvents,
    AuditLogs,
    ...(process.env.ATELIER_JOURNAL_READ === '1' ? [JournalAuthors, JournalPosts, JournalComments] : []),
    // W7: curated showroom galleries.
    gateCollection(ShowroomRooms, on('showroom')),
    // W8: the Inbox and video consultations (docs/adr/0006-messaging-transport.md).
    gateCollection(Conversations, on('inbox')),
    gateCollection(Messages, on('inbox')),
    gateCollection(Quotes, on('inbox')),
    gateCollection(ConsultationSlots, on('consultations')),
    // #107: the appointment outbox Medusa's relay reads. Not gated: with
    // consultations off nothing writes it, and the relay finds it empty
    // instead of failing every minute.
    SchedulingEvents,
    PushTokens,
    // PR #125: staff notes on a customer; the CRM itself lives on `users`.
    CustomerNotes,
  ],
  // W9: the configured-piece design export (packages/payload/src/exports).
  endpoints: [
    stripeCustomerEndpoint,
    revenueCatWebhookEndpoint,
    gateEndpoint(pieceExportEndpoint, on('configurator')),
    businessCapabilitiesEndpoint(business),
    staffOrdersEndpoint,
    commerceAnalyticsEndpoint,
    staffPromotionsEndpoint,
    adminWorkspaceAccessEndpoint,
    adminWorkspaceEndpoint(on('consultations')),
    adminWorkspaceCustomersEndpoint,
    adminWorkspaceCustomerSearchEndpoint,
    ...conciergeTextEndpoints(),
    ...conciergeAvatarEndpoints(),
  ],
  // Records this business as the database's owner, and refuses to start
  // against another business's database (business/claim.ts).
  onInit: (payload) => claimDeploymentOnInit(postgresMarkerStore(payload.db), business, payload.logger),
  // Off: Payload's default lets any user of the admin auth collection manage
  // the instructions, and in ATELIER that collection holds customers too.
  // Whoever adds the MCP plugin turns it back on with staff-only access.
  llmInstructions: false,
  plugins: [
    // Meta title, description and image on pages and products, read by the
    // web routes' generateMetadata. Its fields follow each collection's access.
    seoPlugin({
      collections: [Pages.slug, Products.slug],
      uploadsCollection: Media.slug,
      tabbedUI: false,
      generateTitle: ({ doc }) => (typeof doc?.title === 'string' ? `${doc.title} | ATELIER` : 'ATELIER'),
    }),
    // Generates Better Auth's session, account, verification, passkey, jwks
    // and rate-limit collections; `users` is written by hand in Users.ts.
    betterAuthCollections({
      betterAuthOptions,
      skipCollections: ['user'],
      // No first-user promotion anywhere: the first stranger to sign up on a
      // fresh database would become admin. The plugin's role guard goes with
      // it, which is safe because users.access.create and the role field are
      // admin-only and Better Auth's `role` has `input: false`.
      firstUserAdmin: false,
      acknowledgeRoleGuardDisabled: true,
      customizeCollection: customizeAuthCollection,
    }),
    createBetterAuthPlugin({
      authBasePath: AUTH_BASE_PATH,
      admin: {
        login: {
          title: 'Staff sign in',
          // Any one staff role opens the admin.
          requiredRole: [...STAFF_ROLES],
          requireAllRoles: false,
          enableSignUp: false,
          enablePasskey: true,
        },
        // The default LoginViewWrapper builds its auth client without
        // passkeyClient(), so "Sign in with passkey" stopped at a
        // configuration error before WebAuthn started.
        loginViewComponent: './admin/StaffLogin.tsx#AtelierLoginViewWrapperWithPasskey',
        // On: adds the two-factor and passkey settings to each staff
        // account page (the plugin's TwoFactorField and PasskeysField).
        // API keys stay off, so no sidebar view is added.
        enableManagementUI: true,
        betterAuthOptions,
      },
      // The Stripe plugin is built here, per Payload instance, so its
      // webhook handler writes webhook-events rows through this instance.
      // Its schema adds only `user.stripeCustomerId`, which Users.ts carries
      // (src/__tests__/stripe.test.ts checks), so the generated collections
      // above do not depend on it. Its webhook failures go to Sentry under
      // `webhooks`, like RevenueCat's (hooks.ts).
      createAuth: (payload) =>
        betterAuth({
          ...betterAuthOptions,
          rateLimit: { ...betterAuthOptions.rateLimit, ...(squareHost ? { enabled: true } : {}) },
          plugins: [...betterAuthOptions.plugins, ...stripeAuthPlugins(payload, stripeEnv, { onError: reportError }), ...(squareHost?.plugins ?? [])],
          database: payloadAdapter({ payloadClient: payload }),
        }),
    }),
  ],
  db: postgresAdapter({
    pool: {
      connectionString: env.databaseUrl,
      max: 8,
      connectionTimeoutMillis: 10_000,
      query_timeout: 30_000,
    },
    push: env.push,
    schemaName: 'payload',
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  cors: PAYLOAD_ORIGINS,
  csrf: PAYLOAD_ORIGINS,
  secret: env.payloadSecret,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
    autoGenerate: false,
  },
});
