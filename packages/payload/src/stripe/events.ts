// What this repo does with the Stripe events Better Auth's webhook endpoint
// verifies. It owns customers only, so it acts on `customer.deleted` and
// records everything else as `skipped`. A `payment_intent.*` or `charge.*`
// event here means the endpoint is subscribed to Medusa's events by mistake
// (docs/billing/webhooks.md); it is skipped, never processed, and the admin
// Health view counts it.
import type { PayloadRequest } from 'payload';
import type Stripe from 'stripe';
import { writeAuditLog } from '../audit/log.ts';
import { payloadHash } from '../webhooks/hash.ts';
import type { EventHandler, HandlerResult, VerifiedEvent } from '../webhooks/processor.ts';

/** Event types this endpoint should be subscribed to (docs/billing/webhooks.md). */
export const STRIPE_CUSTOMER_EVENTS = ['customer.created', 'customer.updated', 'customer.deleted'] as const;

/** Prefixes that belong to Medusa's payment webhook, not this one. */
export const MEDUSA_OWNED_PREFIXES = ['payment_intent.', 'charge.', 'refund.', 'checkout.session.'] as const;

export function isMedusaOwned(type: string): boolean {
  return MEDUSA_OWNED_PREFIXES.some((prefix) => type.startsWith(prefix));
}

export function toVerifiedEvent(event: Stripe.Event): VerifiedEvent {
  return {
    provider: 'stripe',
    eventId: event.id,
    type: event.type,
    environment: event.livemode ? 'live' : 'test',
    occurredAt: new Date(event.created * 1000),
    // Better Auth hands over the parsed event, not the body; the hash is of
    // the event as Stripe signed and this server parsed it.
    payloadHash: payloadHash(JSON.stringify(event)),
  };
}

async function onCustomerDeleted(req: PayloadRequest, customerId: string): Promise<HandlerResult> {
  const users = await req.payload.find({
    collection: 'users',
    where: { stripeCustomerId: { equals: customerId } },
    limit: 10,
    depth: 0,
    overrideAccess: true,
    req,
  });
  if (users.docs.length === 0) return 'skipped';
  for (const user of users.docs) {
    await req.payload.update({ collection: 'users', id: user.id, data: { stripeCustomerId: null }, depth: 0, overrideAccess: true, req });
    await writeAuditLog(req, {
      action: 'stripe.customer.unlinked',
      actorType: 'webhook',
      subjectType: 'users',
      subjectId: user.id,
      before: { stripeCustomerId: customerId },
      after: { stripeCustomerId: null },
    });
  }
  return 'processed';
}

/**
 * The handler for one verified event. `mode` is the configured key's mode:
 * an event from the other mode is skipped, so test and live never mix.
 */
export function stripeEventHandler(event: Stripe.Event, mode: 'test' | 'live'): EventHandler {
  return async (req) => {
    if (event.livemode !== (mode === 'live')) return 'skipped';
    if (event.type === 'customer.deleted') return onCustomerDeleted(req, event.data.object.id);
    return 'skipped';
  };
}
