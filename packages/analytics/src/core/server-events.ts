import type { ServerEventName } from './events.ts';

/**
 * The server-only event names as a plain list, so the client facade can
 * refuse them at runtime without bundling the whole registry. The `satisfies`
 * clause and server-events.test.ts keep it equal to the registry.
 */
export const SERVER_ONLY_EVENTS = [
  'purchase_completed',
  'purchase_refunded',
  'subscription_activated',
  'subscription_renewed',
  'subscription_cancelled',
  'subscription_expired',
  'subscription_restored',
] as const satisfies readonly ServerEventName[];

const SERVER_ONLY = new Set<string>(SERVER_ONLY_EVENTS);

export function isServerOnlyEvent(name: string): boolean {
  return SERVER_ONLY.has(name);
}
