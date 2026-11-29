// RevenueCat webhook events: parsing, which users an event concerns, and the
// server event (analytics) each lifecycle event maps to. The webhook body is
// only a trigger: state is always read back from RevenueCat (./rest.ts).
import { isEntitlementId, type EntitlementId } from '../entitlements/plans.ts';
import type { RcEnvironment } from '../entitlements/state.ts';

/** Every event type RevenueCat documents for webhooks (read 2026-11-29). */
export const RC_EVENT_TYPES = [
  'TEST',
  'INITIAL_PURCHASE',
  'RENEWAL',
  'CANCELLATION',
  'UNCANCELLATION',
  'NON_RENEWING_PURCHASE',
  'SUBSCRIPTION_PAUSED',
  'EXPIRATION',
  'BILLING_ISSUE',
  'PRODUCT_CHANGE',
  'TRANSFER',
  'SUBSCRIPTION_EXTENDED',
  'TEMPORARY_ENTITLEMENT_GRANT',
  'REFUND_REVERSED',
  'INVOICE_ISSUANCE',
  'VIRTUAL_CURRENCY_TRANSACTION',
] as const;

export interface RcEvent {
  readonly id: string;
  readonly type: string;
  readonly environment: RcEnvironment;
  readonly occurredAt: Date;
  readonly appUserIds: readonly string[];
  readonly transferredFrom: readonly string[];
  readonly transferredTo: readonly string[];
  readonly cancelReason: string | null;
  readonly productId: string | null;
  readonly store: string | null;
  readonly entitlementIds: readonly EntitlementId[];
}

export type ParseResult = { readonly ok: true; readonly event: RcEvent } | { readonly ok: false; readonly reason: string };

const MAX_IDS = 50;
const MAX_ID_LENGTH = 255;

function str(value: unknown): string | null {
  return typeof value === 'string' && value !== '' && value.length <= MAX_ID_LENGTH ? value : null;
}

function strings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, MAX_IDS)
    .map(str)
    .filter((v): v is string => v !== null);
}

/** Parses `{ api_version, event }`. Only the fields this server uses are kept; prices, emails and attributes are dropped. */
export function parseRcWebhook(body: unknown): ParseResult {
  if (typeof body !== 'object' || body === null) return { ok: false, reason: 'not an object' };
  const event = (body as { event?: unknown }).event;
  if (typeof event !== 'object' || event === null) return { ok: false, reason: 'no event' };
  const e = event as Record<string, unknown>;
  const id = str(e.id);
  const type = str(e.type);
  if (id === null || type === null) return { ok: false, reason: 'event needs an id and a type' };
  const env = e.environment;
  if (env !== 'SANDBOX' && env !== 'PRODUCTION') return { ok: false, reason: 'environment must be SANDBOX or PRODUCTION' };
  const ms = e.event_timestamp_ms;
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return { ok: false, reason: 'event_timestamp_ms must be a positive number' };
  const appUserIds = [str(e.app_user_id), str(e.original_app_user_id), ...strings(e.aliases)].filter((v): v is string => v !== null);
  return {
    ok: true,
    event: {
      id,
      type,
      environment: env === 'SANDBOX' ? 'sandbox' : 'production',
      occurredAt: new Date(ms),
      appUserIds: [...new Set(appUserIds)],
      transferredFrom: strings(e.transferred_from),
      transferredTo: strings(e.transferred_to),
      cancelReason: str(e.cancel_reason),
      productId: str(e.product_id),
      store: str(e.store),
      entitlementIds: strings(e.entitlement_ids).filter(isEntitlementId),
    },
  };
}

/**
 * RevenueCat app user ids are this server's user ids, as decimal strings
 * (the client logs in to RevenueCat with the Better Auth user id).
 * Anonymous ids (`$RCAnonymousID:...`) and anything else map to nothing.
 */
export function toUserId(appUserId: string): number | undefined {
  return /^[1-9][0-9]{0,14}$/.test(appUserId) ? Number(appUserId) : undefined;
}

/** The users an event concerns: both sides of a transfer, otherwise the app user and its aliases. */
export function userIdsOf(event: RcEvent): number[] {
  const ids = event.type === 'TRANSFER' ? [...event.transferredFrom, ...event.transferredTo] : event.appUserIds;
  return [...new Set(ids.map(toUserId).filter((v): v is number => v !== undefined))];
}

export const SERVER_EVENTS = ['subscription_activated', 'subscription_renewed', 'subscription_cancelled', 'subscription_expired', 'subscription_restored', 'purchase_refunded'] as const;
export type ServerEventName = (typeof SERVER_EVENTS)[number];

/**
 * The server event for a lifecycle event, or `null`. A refund arrives as
 * CANCELLATION with cancel_reason CUSTOMER_SUPPORT.
 */
export function serverEventName(event: Pick<RcEvent, 'type' | 'cancelReason'>): ServerEventName | null {
  switch (event.type) {
    case 'INITIAL_PURCHASE':
    case 'NON_RENEWING_PURCHASE':
      return 'subscription_activated';
    case 'RENEWAL':
      return 'subscription_renewed';
    case 'CANCELLATION':
      return event.cancelReason === 'CUSTOMER_SUPPORT' ? 'purchase_refunded' : 'subscription_cancelled';
    case 'EXPIRATION':
      return 'subscription_expired';
    case 'UNCANCELLATION':
    case 'TRANSFER':
      return 'subscription_restored';
    default:
      return null;
  }
}

/** The user a server event is about: the receiving side of a transfer, otherwise the app user. */
export function primaryUserId(event: RcEvent): number | undefined {
  const ids = event.type === 'TRANSFER' ? event.transferredTo : event.appUserIds;
  for (const id of ids) {
    const user = toUserId(id);
    if (user !== undefined) return user;
  }
  return undefined;
}
