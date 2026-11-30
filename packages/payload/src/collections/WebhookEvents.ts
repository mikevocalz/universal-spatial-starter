import type { CollectionConfig } from 'payload';
import { hasRole, nobody } from '../access/helpers.ts';
import { WEBHOOK_ENVIRONMENTS, WEBHOOK_PROVIDERS, WEBHOOK_STATUSES } from '../webhooks/types.ts';

/** Staff who read the webhook and audit logs: admins, and ops who run payments day to day. */
export const LOG_READERS = ['admin', 'ops'] as const;

// One row per provider event (src/webhooks/processor.ts). No raw body: the
// row keeps the provider, the event id and type, timestamps, the outcome, a
// scrubbed error and a hash of the body. Written only by the processor
// through the Local API; nobody writes it over REST, staff read it.
export const WebhookEvents: CollectionConfig = {
  slug: 'webhook-events',
  admin: {
    useAsTitle: 'type',
    defaultColumns: ['provider', 'type', 'status', 'attempts', 'receivedAt'],
    group: 'Operations',
  },
  versions: false,
  access: {
    create: nobody,
    read: hasRole(LOG_READERS),
    update: nobody,
    delete: nobody,
  },
  // The idempotency key: one row per event id within a provider.
  indexes: [{ fields: ['provider', 'eventId'], unique: true }],
  fields: [
    { name: 'provider', type: 'select', required: true, options: [...WEBHOOK_PROVIDERS], index: true },
    { name: 'eventId', type: 'text', required: true, maxLength: 255 },
    { name: 'type', type: 'text', required: true, maxLength: 255, index: true },
    { name: 'environment', type: 'select', required: true, options: [...WEBHOOK_ENVIRONMENTS] },
    { name: 'status', type: 'select', required: true, options: [...WEBHOOK_STATUSES], index: true },
    { name: 'attempts', type: 'number', required: true, defaultValue: 0, min: 0 },
    { name: 'occurredAt', type: 'date' },
    { name: 'receivedAt', type: 'date', required: true, index: true },
    { name: 'processedAt', type: 'date' },
    { name: 'lastError', type: 'text', maxLength: 500 },
    { name: 'payloadHash', type: 'text', required: true, maxLength: 64 },
    // What the event is about, for reconcile: a user id for RevenueCat. Never an email.
    { name: 'subject', type: 'text', maxLength: 255, index: true },
    // The analytics event to send once the event is processed, so reconcile
    // sends it when it is the one that processes a failed row. Registry
    // properties and a user id only: never a price, email, product id or body.
    { name: 'serverEvent', type: 'json' },
  ],
};
