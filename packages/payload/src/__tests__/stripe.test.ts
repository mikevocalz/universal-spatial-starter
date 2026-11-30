import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { stripe } from '@better-auth/stripe';
import type { SanitizedConfig } from 'payload';
import Stripe from 'stripe';
import { providerHealth } from '../admin/providers.ts';
import { readStripeEnv } from '../stripe/env.ts';
import { isMedusaOwned, stripeEventHandler, toVerifiedEvent } from '../stripe/events.ts';
import { stripeAuthPlugins, stripePluginOptions } from '../stripe/plugin.ts';
import { loadConfig } from './load-config.ts';

// Made-up values shaped like Stripe's. Nothing here calls Stripe.
const TEST_KEY = 'sk_' + 'test_FakeFakeFake0123456789';
const WHSEC = 'whsec' + '_FakeSigningSecret0123';

describe('Stripe environment', () => {
  it('is off without keys, and a half-set or live environment is refused', () => {
    assert.equal(readStripeEnv({}).status, 'unconfigured');
    assert.equal(readStripeEnv({ STRIPE_SECRET_KEY: TEST_KEY }).status, 'invalid');
    assert.equal(readStripeEnv({ STRIPE_SECRET_KEY: 'pk_' + 'test_x', STRIPE_WEBHOOKS_SIGNING_SECRET: WHSEC }).status, 'invalid');
    assert.equal(readStripeEnv({ STRIPE_SECRET_KEY: TEST_KEY, STRIPE_WEBHOOKS_SIGNING_SECRET: 'nope' }).status, 'invalid');
    const live = readStripeEnv({ STRIPE_SECRET_KEY: 'sk_' + 'live_FakeFake0123', STRIPE_WEBHOOKS_SIGNING_SECRET: WHSEC });
    assert.equal(live.status, 'invalid');
    assert.equal(readStripeEnv({ STRIPE_SECRET_KEY: 'sk_' + 'live_FakeFake0123', STRIPE_WEBHOOKS_SIGNING_SECRET: WHSEC, STRIPE_ALLOW_LIVE_MODE: 'true' }).status, 'configured');
    const ok = readStripeEnv({ STRIPE_SECRET_KEY: TEST_KEY, STRIPE_WEBHOOKS_SIGNING_SECRET: WHSEC });
    assert.deepEqual(ok, { status: 'configured', secretKey: TEST_KEY, webhookSecret: WHSEC, mode: 'test', createCustomerOnSignUp: false });
    const signUp = readStripeEnv({ STRIPE_SECRET_KEY: TEST_KEY, STRIPE_WEBHOOKS_SIGNING_SECRET: WHSEC, STRIPE_CREATE_CUSTOMER_ON_SIGN_UP: 'true' });
    assert.equal(signUp.status === 'configured' && signUp.createCustomerOnSignUp, true);
  });

  it('never puts a key in a reason', () => {
    const reasons = [
      readStripeEnv({ STRIPE_SECRET_KEY: 'sk_' + 'live_FakeFake0123', STRIPE_WEBHOOKS_SIGNING_SECRET: WHSEC }),
      readStripeEnv({ STRIPE_SECRET_KEY: TEST_KEY, STRIPE_WEBHOOKS_SIGNING_SECRET: 'nope' }),
    ].map((env) => ('reason' in env ? env.reason : ''));
    for (const reason of reasons) assert.doesNotMatch(reason, /Fake|nope/);
  });
});

describe('Better Auth Stripe plugin', () => {
  const env = readStripeEnv({ STRIPE_SECRET_KEY: TEST_KEY, STRIPE_WEBHOOKS_SIGNING_SECRET: WHSEC });
  assert.ok(env.status === 'configured');

  it('is absent when Stripe is not configured', () => {
    assert.deepEqual(stripeAuthPlugins({} as never, readStripeEnv({})), []);
  });

  it('has subscriptions off, so its only endpoint is the webhook', () => {
    const options = stripePluginOptions({} as never, env);
    assert.deepEqual(options.subscription, { enabled: false });
    const [plugin] = stripeAuthPlugins({} as never, env);
    assert.ok(plugin);
    assert.deepEqual(Object.keys(plugin.endpoints ?? {}), ['stripeWebhook']);
  });

  it('adds only user fields that Users.ts carries', async () => {
    const config: SanitizedConfig = await loadConfig();
    const users = config.collections.find((c) => c.slug === 'users')!;
    const plugin = stripe({ stripeClient: new Stripe(TEST_KEY), stripeWebhookSecret: WHSEC, subscription: { enabled: false } });
    const schema = plugin.schema as Record<string, { fields: Record<string, unknown> }>;
    assert.deepEqual(Object.keys(schema).sort(), ['user']);
    for (const field of Object.keys(schema.user!.fields)) {
      assert.ok(users.flattenedFields.some((f) => f.name === field), `users is missing the plugin field ${field}`);
    }
  });
});

describe('Stripe events', () => {
  const event = (type: string, livemode = false) =>
    ({ id: 'evt_Fake01', type, livemode, created: 1_764_000_000, data: { object: { id: 'cus_Fake01' } } }) as unknown as Stripe.Event;

  it('reduces an event to what a row keeps', () => {
    const verified = toVerifiedEvent(event('customer.deleted'));
    assert.equal(verified.provider, 'stripe');
    assert.equal(verified.environment, 'test');
    assert.equal(verified.eventId, 'evt_Fake01');
    assert.match(verified.payloadHash, /^[0-9a-f]{64}$/);
    assert.equal(verified.occurredAt?.toISOString(), '2025-11-24T16:00:00.000Z');
  });

  it("marks Medusa's payment events as misrouted", () => {
    assert.equal(isMedusaOwned('payment_intent.succeeded'), true);
    assert.equal(isMedusaOwned('charge.refunded'), true);
    assert.equal(isMedusaOwned('customer.deleted'), false);
  });

  it('skips events it does not own and events from the other mode, without touching the database', async () => {
    const req = new Proxy({}, { get: () => assert.fail('the handler must not touch req for a skipped event') });
    assert.equal(await stripeEventHandler(event('payment_intent.succeeded'), 'test')(req as never), 'skipped');
    assert.equal(await stripeEventHandler(event('customer.updated'), 'test')(req as never), 'skipped');
    assert.equal(await stripeEventHandler(event('customer.deleted', true), 'test')(req as never), 'skipped');
  });
});

describe('admin Health', () => {
  let rows: ReturnType<typeof providerHealth>;
  before(() => {
    rows = providerHealth({});
  });

  it('says "not configured" for every provider without keys, and builds no link it cannot', () => {
    const byProvider = Object.fromEntries(rows.map((row) => [row.provider, row]));
    for (const provider of ['stripe', 'medusa', 'revenuecat', 'sentry', 'posthog']) assert.equal(byProvider[provider]?.status, 'unconfigured', provider);
    assert.equal(byProvider.medusa?.dashboardUrl, null);
    assert.equal(byProvider.revenuecat?.dashboardUrl, null);
    assert.equal(byProvider.sentry?.dashboardUrl, null);
    assert.equal(byProvider.posthog?.dashboardUrl, null);
    assert.equal(byProvider.stripe?.dashboardUrl, 'https://dashboard.stripe.com/test/webhooks');
  });

  it('says what the RevenueCat webhook will do: a header it would refuse is misconfigured, not configured', () => {
    const rc = (env: Record<string, string>) => providerHealth(env).find((row) => row.provider === 'revenuecat');
    // Made-up values, built in parts so no key-shaped literal sits in the source.
    const key = 'sk_' + 'FakeRevenueCatSecretForHealth01';
    const header = ['health', 'check', 'webhook', 'header', 'value', '0123456789'].join('-');
    assert.equal(rc({ REVENUECAT_SECRET_API_KEY: key, REVENUECAT_WEBHOOK_AUTH_HEADER: header })?.status, 'configured');
    const short = rc({ REVENUECAT_SECRET_API_KEY: key, REVENUECAT_WEBHOOK_AUTH_HEADER: 'short' });
    assert.equal(short?.status, 'invalid');
    assert.match(short?.detail ?? '', /at least 32 characters/);
    assert.equal(rc({ REVENUECAT_SECRET_API_KEY: 'appl' + '_publicSdkKey0123', REVENUECAT_WEBHOOK_AUTH_HEADER: header })?.status, 'invalid');
    assert.equal(rc({ REVENUECAT_SECRET_API_KEY: key })?.status, 'invalid');
  });

  it('builds dashboard links from the environment only, refusing values that are not slugs', () => {
    const linked = providerHealth({
      REVENUECAT_PROJECT_ID: 'projfake01',
      SENTRY_ORG: 'example-org',
      SENTRY_PROJECT: 'atelier-web',
      POSTHOG_PROJECT_ID: '12345',
      POSTHOG_REGION: 'eu',
      MEDUSA_BACKEND_URL: 'https://shop.example.com/',
      MEDUSA_PUBLISHABLE_KEY: 'pk_fake',
    });
    const url = Object.fromEntries(linked.map((row) => [row.provider, row.dashboardUrl]));
    assert.equal(url.revenuecat, 'https://app.revenuecat.com/projects/projfake01');
    assert.equal(url.sentry, 'https://example-org.sentry.io/projects/atelier-web/');
    assert.equal(url.posthog, 'https://eu.posthog.com/project/12345');
    assert.equal(url.medusa, 'https://shop.example.com/app');
    const hostile = providerHealth({ SENTRY_ORG: 'evil.example/x', SENTRY_PROJECT: 'p', MEDUSA_BACKEND_URL: 'javascript:alert(1)' });
    assert.equal(hostile.find((r) => r.provider === 'sentry')?.dashboardUrl, null);
    assert.equal(hostile.find((r) => r.provider === 'medusa')?.dashboardUrl, null);
  });

  it('checks POSTHOG_SERVER_KEY, reports a shared key with only the web key, and nothing with only the app key', () => {
    const posthog = (env: Record<string, string>) => providerHealth(env).find((r) => r.provider === 'posthog');
    const server = posthog({ POSTHOG_SERVER_KEY: 'fake-server-key' });
    assert.equal(server?.status, 'configured');
    assert.equal(server?.detail, 'POSTHOG_SERVER_KEY is set.');
    const shared = posthog({ NEXT_PUBLIC_POSTHOG_KEY: 'fake-public-key' });
    assert.equal(shared?.status, 'configured');
    assert.match(shared?.detail ?? '', /^Shared key\b/);
    // The server never falls back to the Expo key, so it alone sends nothing.
    const appOnly = posthog({ EXPO_PUBLIC_POSTHOG_KEY: 'fake-public-key' });
    assert.equal(appOnly?.status, 'unconfigured');
    assert.match(appOnly?.detail ?? '', /^Only the app key/);
    assert.match(posthog({ POSTHOG_SERVER_KEY: 'fake-server-key', NEXT_PUBLIC_POSTHOG_KEY: 'fake-public-key' })?.detail ?? '', /^POSTHOG_SERVER_KEY/);
    // A name no code reads does not count.
    assert.equal(posthog({ POSTHOG_API_KEY: 'fake-key' })?.status, 'unconfigured');
  });
});

describe('POST /stripe/customer and service accounts', () => {
  it('answers 401 to the Medusa sync service account before reading Stripe or the database', async () => {
    const { stripeCustomerEndpoint } = await import('../stripe/customer.ts');
    // Same id as a user would have: readUserId must still refuse it (access/roles.ts).
    const req = { user: { id: 41, collection: 'service-accounts', _strategy: 'api-key' } };
    const response = await stripeCustomerEndpoint.handler(req as never);
    assert.equal(response.status, 401);
  });
});
