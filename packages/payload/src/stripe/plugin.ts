// The Better Auth Stripe plugin, built per Payload instance so its `onEvent`
// can write `webhook-events` rows. Subscriptions are off and stay off:
// Studio+ is sold through RevenueCat only (docs/adr/0015), so this plugin
// can never create a subscription, a Checkout Session or a billing portal.
// The plugin's only endpoint is then `POST /payload-api/auth/stripe/webhook`.
import { stripe } from '@better-auth/stripe';
import type { Payload } from 'payload';
import Stripe from 'stripe';
import { processWebhookEvent, type ProcessorHooks } from '../webhooks/processor.ts';
import type { StripeEnv } from './env.ts';
import { stripeEventHandler, toVerifiedEvent } from './events.ts';

type Configured = Extract<StripeEnv, { status: 'configured' }>;

/** One Stripe client per secret key. */
const clients = new Map<string, Stripe>();
export function stripeClient(env: Configured): Stripe {
  let client = clients.get(env.secretKey);
  if (client === undefined) {
    client = new Stripe(env.secretKey, { maxNetworkRetries: 2, appInfo: { name: 'atelier-payload' } });
    clients.set(env.secretKey, client);
  }
  return client;
}

/** The plugin options, apart from the client, so tests can read them. */
export function stripePluginOptions(payload: Payload, env: Configured, hooks: ProcessorHooks = {}) {
  return {
    stripeWebhookSecret: env.webhookSecret,
    createCustomerOnSignUp: env.createCustomerOnSignUp,
    subscription: { enabled: false as const },
    onEvent: async (event: Stripe.Event) => {
      const result = await processWebhookEvent(payload, toVerifiedEvent(event), stripeEventHandler(event, env.mode), hooks);
      // The plugin turns a throw into a 400, and Stripe retries any non-2xx.
      if (result.outcome === 'failed') throw new Error('The event was recorded as failed and will be retried.');
    },
  };
}

/** The Better Auth plugin list for Stripe: empty when Stripe is not configured. */
export function stripeAuthPlugins(payload: Payload, env: StripeEnv, hooks: ProcessorHooks = {}) {
  if (env.status !== 'configured') return [];
  return [stripe({ stripeClient: stripeClient(env), ...stripePluginOptions(payload, env, hooks) })];
}
