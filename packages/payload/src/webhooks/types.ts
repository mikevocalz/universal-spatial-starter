/** Who sent a webhook. Each provider's event ids are unique only within it. */
export const WEBHOOK_PROVIDERS = ['stripe', 'revenuecat'] as const;
export type WebhookProvider = (typeof WEBHOOK_PROVIDERS)[number];

/**
 * received    stored, not processed yet (only while a transaction is open)
 * processed   the handler ran and committed
 * skipped     verified and stored, but nothing here acts on this type
 * failed      the handler threw; attempts and lastError say how often and why
 */
export const WEBHOOK_STATUSES = ['received', 'processed', 'skipped', 'failed'] as const;
export type WebhookStatus = (typeof WEBHOOK_STATUSES)[number];

/** Which side of the provider sent it. Never mixed: each environment has its own rows. */
export const WEBHOOK_ENVIRONMENTS = ['test', 'live', 'sandbox', 'production'] as const;
export type WebhookEnvironment = (typeof WEBHOOK_ENVIRONMENTS)[number];
