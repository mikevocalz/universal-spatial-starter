// What the admin Health view shows about each provider: configured or not,
// and a link to its dashboard built from environment values. No account id
// is written in this repo, and no metric is computed here: every number on
// the Overview and Health views is a count of rows in this database.
import { senderParts } from '../auth/mail-address.ts';
import { clean, type Env } from '../env.ts';
import { readRevenueCatEnv } from '../revenuecat/env.ts';
import { readStripeEnv } from '../stripe/env.ts';

/** `unknown`: Health could not find out, as when Medusa, which holds a provider's settings, cannot be asked. */
export type ProviderStatus = 'configured' | 'unconfigured' | 'invalid' | 'unknown' | 'responding' | 'unavailable';

export interface ProviderHealth {
  readonly provider: 'stripe' | 'medusa' | 'revenuecat' | 'sentry' | 'posthog' | 'twilio' | 'resend' | 'payload-email' | 'expo-push' | 'catalog-search' | 'pos-search';
  readonly label: string;
  readonly status: ProviderStatus;
  /** Why it is not configured, naming the variables to set. Never holds a value. */
  readonly detail: string;
  /** The provider's dashboard, or `null` when the values to build it are not set. */
  readonly dashboardUrl: string | null;
  /** What to set for the dashboard link, when it is missing. */
  readonly linkNeeds: readonly string[];
}

const SLUG = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/;

/** A slug or id safe to put in a URL path, or `undefined`. */
function slug(value: string | undefined): string | undefined {
  const v = clean(value);
  return v !== undefined && SLUG.test(v) ? v : undefined;
}

function anySet(env: Env, names: readonly string[]): boolean {
  return names.some((name) => clean(env[name]) !== undefined);
}

function httpsOrigin(value: string | undefined): string | undefined {
  const v = clean(value);
  if (v === undefined) return undefined;
  try {
    const url = new URL(v);
    if (url.username !== '' || url.password !== '') return undefined;
    return url.protocol === 'https:' || url.hostname === 'localhost' || url.hostname === '127.0.0.1' ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

export function providerHealth(env: Env): ProviderHealth[] {
  const resendKey = clean(env.RESEND_API_KEY) !== undefined;
  const payloadSender = clean(env.AUTH_EMAIL_FROM);
  const payloadEmailStatus = !resendKey && payloadSender === undefined
    ? 'unconfigured'
    : resendKey && senderParts(payloadSender) !== undefined
      ? 'configured'
      : 'invalid';

  const stripe = readStripeEnv(env);
  const stripeBase = stripe.status === 'configured' && stripe.mode === 'live' ? 'https://dashboard.stripe.com' : 'https://dashboard.stripe.com/test';

  const medusaUrl = httpsOrigin(env.MEDUSA_BACKEND_URL);
  const medusaKey = clean(env.MEDUSA_PUBLISHABLE_KEY);
  const medusaStatus: ProviderStatus =
    medusaUrl === undefined && medusaKey === undefined && clean(env.MEDUSA_BACKEND_URL) === undefined
      ? 'unconfigured'
      : medusaUrl !== undefined && medusaKey !== undefined
        ? 'configured'
        : 'invalid';

  // The same reader the webhook uses, so Health never says "configured" for
  // values the webhook answers 503 to (a short header, a public SDK key).
  const revenuecat = readRevenueCatEnv(env);
  const rcProject = slug(env.REVENUECAT_PROJECT_ID);

  const sentryOrg = slug(env.SENTRY_ORG);
  const sentryProject = slug(env.SENTRY_PROJECT);
  const sentryOn = anySet(env, ['SENTRY_DSN', 'NEXT_PUBLIC_SENTRY_DSN', 'EXPO_PUBLIC_SENTRY_DSN']);

  const posthogProject = clean(env.POSTHOG_PROJECT_ID);
  const posthogRegion = clean(env.POSTHOG_REGION) === 'eu' ? 'eu' : 'us';
  // Server analytics (serverAnalyticsEnv in @acme/analytics/server) read
  // POSTHOG_SERVER_KEY and fall back to NEXT_PUBLIC_POSTHOG_KEY only, so report
  // the same states. The Expo key alone leaves the server with nothing to send with.
  const posthogServer = clean(env.POSTHOG_SERVER_KEY) !== undefined;
  const posthogShared = !posthogServer && anySet(env, ['NEXT_PUBLIC_POSTHOG_KEY']);
  const posthogAppOnly = !posthogServer && !posthogShared && anySet(env, ['EXPO_PUBLIC_POSTHOG_KEY']);

  return [
    {
      provider: 'payload-email',
      label: 'Resend (Payload and account email)',
      status: payloadEmailStatus,
      detail: payloadEmailStatus === 'configured'
        ? 'Sender settings are present. Delivery has not been checked.'
        : 'Set RESEND_API_KEY and a valid AUTH_EMAIL_FROM on the Payload host.',
      dashboardUrl: 'https://resend.com/emails',
      linkNeeds: [],
    },
    {
      provider: 'stripe',
      label: 'Stripe (customers)',
      status: stripe.status,
      detail: stripe.status === 'configured' ? `${stripe.mode} mode` : stripe.reason,
      // Stripe's dashboard opens the signed-in account, so no account id is needed.
      dashboardUrl: `${stripeBase}/webhooks`,
      linkNeeds: [],
    },
    {
      provider: 'medusa',
      label: 'Medusa (catalog, carts, orders, payments)',
      status: medusaStatus,
      detail:
        medusaStatus === 'configured'
          ? 'Storefront calls go to Medusa.'
          : medusaStatus === 'unconfigured'
            ? 'MEDUSA_BACKEND_URL and MEDUSA_PUBLISHABLE_KEY are not set; the storefront runs the in-memory demo store.'
            : 'Set MEDUSA_BACKEND_URL (https) and MEDUSA_PUBLISHABLE_KEY together.',
      dashboardUrl: medusaUrl === undefined ? null : `${medusaUrl}/app`,
      linkNeeds: medusaUrl === undefined ? ['MEDUSA_BACKEND_URL'] : [],
    },
    {
      provider: 'revenuecat',
      label: 'RevenueCat (Studio+)',
      status: revenuecat.status,
      detail: revenuecat.status === 'configured' ? `Webhook and REST key set; sandbox ${revenuecat.allowSandbox ? 'allowed' : 'ignored'}.` : revenuecat.reason,
      dashboardUrl: rcProject === undefined ? null : `https://app.revenuecat.com/projects/${rcProject}`,
      linkNeeds: rcProject === undefined ? ['REVENUECAT_PROJECT_ID'] : [],
    },
    {
      provider: 'sentry',
      label: 'Sentry',
      status: sentryOn ? 'configured' : 'unconfigured',
      detail: sentryOn ? 'A DSN is set.' : 'No Sentry DSN is set.',
      dashboardUrl: sentryOrg !== undefined && sentryProject !== undefined ? `https://${sentryOrg}.sentry.io/projects/${sentryProject}/` : null,
      linkNeeds: sentryOrg !== undefined && sentryProject !== undefined ? [] : ['SENTRY_ORG', 'SENTRY_PROJECT'],
    },
    {
      provider: 'posthog',
      label: 'PostHog',
      status: posthogServer || posthogShared ? 'configured' : 'unconfigured',
      detail: posthogServer
        ? 'POSTHOG_SERVER_KEY is set.'
        : posthogShared
          ? 'Shared key: the server sends with the public project key until POSTHOG_SERVER_KEY is set.'
          : posthogAppOnly
            ? 'Only the app key is set. Server events need POSTHOG_SERVER_KEY or NEXT_PUBLIC_POSTHOG_KEY.'
            : 'No PostHog key is set (POSTHOG_SERVER_KEY, or NEXT_PUBLIC_POSTHOG_KEY).',
      dashboardUrl: posthogProject !== undefined && /^\d{1,12}$/.test(posthogProject) ? `https://${posthogRegion}.posthog.com/project/${posthogProject}` : null,
      linkNeeds: posthogProject !== undefined && /^\d{1,12}$/.test(posthogProject) ? [] : ['POSTHOG_PROJECT_ID (and POSTHOG_REGION=eu for the EU cloud)'],
    },
  ];
}
