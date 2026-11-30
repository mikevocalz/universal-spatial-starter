// RevenueCat webhook events: parsing, which users an event concerns, and the
// server event (analytics) each lifecycle event maps to. The webhook body is
// only a trigger: state is always read back from RevenueCat (./rest.ts).
import { isEntitlementId, STUDIO_PLUS, type EntitlementId } from '../entitlements/plans.ts';
import { toStore, type RcEnvironment } from '../entitlements/state.ts';
import type { ServerEventProps } from '../hooks.ts';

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
  /**
   * `null` only on a TRANSFER that does not say: RevenueCat documents
   * `environment` as sometimes missing there. The sync reads each environment
   * from the subscriber, so access never depends on it.
   */
  readonly environment: RcEnvironment | null;
  readonly occurredAt: Date;
  readonly appUserIds: readonly string[];
  readonly transferredFrom: readonly string[];
  readonly transferredTo: readonly string[];
  readonly cancelReason: string | null;
  readonly expirationReason: string | null;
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
  const unsaid = env === undefined || env === null;
  if (!(unsaid && type === 'TRANSFER') && env !== 'SANDBOX' && env !== 'PRODUCTION') return { ok: false, reason: 'environment must be SANDBOX or PRODUCTION' };
  const ms = e.event_timestamp_ms;
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return { ok: false, reason: 'event_timestamp_ms must be a positive number' };
  const appUserIds = [str(e.app_user_id), str(e.original_app_user_id), ...strings(e.aliases)].filter((v): v is string => v !== null);
  return {
    ok: true,
    event: {
      id,
      type,
      environment: env === 'SANDBOX' ? 'sandbox' : env === 'PRODUCTION' ? 'production' : null,
      occurredAt: new Date(ms),
      appUserIds: [...new Set(appUserIds)],
      transferredFrom: strings(e.transferred_from),
      transferredTo: strings(e.transferred_to),
      cancelReason: str(e.cancel_reason),
      expirationReason: str(e.expiration_reason),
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

// Server events, in the shape of the analytics registry (@acme/analytics,
// packages/analytics/src/core/events.ts), so whoever wires onServerEvent to
// PostHog can send them as they are. A refund is `subscription_cancelled`
// with reason `refund`: `purchase_refunded` belongs to physical orders, and
// Studio+ and physical commerce never share an event (docs/adr/0014, W9).
export const SERVER_EVENTS = ['subscription_activated', 'subscription_renewed', 'subscription_cancelled', 'subscription_expired', 'subscription_restored'] as const;
export type ServerEventName = (typeof SERVER_EVENTS)[number];

/** The registry's `store`: the two app stores, or the web (RevenueCat Web Billing and Stripe). */
export type AnalyticsStore = 'app_store' | 'play_store' | 'web';
/** The registry's `reason` on a cancellation or an expiry. */
export type EndReason = 'customer' | 'billing_error' | 'refund' | 'developer' | 'other';

/** The server event name for a lifecycle event, or `null`. */
export function serverEventName(event: Pick<RcEvent, 'type'>): ServerEventName | null {
  switch (event.type) {
    case 'INITIAL_PURCHASE':
    case 'NON_RENEWING_PURCHASE':
      return 'subscription_activated';
    case 'RENEWAL':
      return 'subscription_renewed';
    case 'CANCELLATION':
      return 'subscription_cancelled';
    case 'EXPIRATION':
      return 'subscription_expired';
    case 'UNCANCELLATION':
    case 'TRANSFER':
      return 'subscription_restored';
    default:
      return null;
  }
}

/** RevenueCat's store (`APP_STORE`, `PLAY_STORE`, ...) as the registry names it, or `null` for one it has no name for. */
export function analyticsStore(store: string | null): AnalyticsStore | null {
  switch (toStore(store?.toLowerCase())) {
    case 'app_store':
      return 'app_store';
    case 'play_store':
      return 'play_store';
    case 'rc_billing':
    case 'stripe':
      return 'web';
    default:
      return null;
  }
}

/**
 * RevenueCat's cancel_reason or expiration_reason as the registry's reason. A
 * refund arrives as CANCELLATION with cancel_reason CUSTOMER_SUPPORT.
 */
export function endReason(reason: string | null): EndReason | undefined {
  switch (reason) {
    case null:
      return undefined;
    case 'UNSUBSCRIBE':
      return 'customer';
    case 'BILLING_ERROR':
      return 'billing_error';
    case 'CUSTOMER_SUPPORT':
      return 'refund';
    case 'DEVELOPER_INITIATED':
      return 'developer';
    default:
      return 'other';
  }
}

/**
 * The server event a lifecycle event maps to, with registry properties, or
 * `null` when it maps to none or its store has no registry name (a
 * promotional grant, Amazon, the Test Store). Properties never hold a price,
 * an email or a store product id.
 */
export function serverEventFor(event: RcEvent): { readonly name: ServerEventName; readonly properties: ServerEventProps } | null {
  const name = serverEventName(event);
  const store = analyticsStore(event.store);
  if (name === null || store === null) return null;
  const base = { plan_id: event.entitlementIds[0] ?? STUDIO_PLUS.entitlementId, store, provider: 'revenuecat' } as const;
  switch (name) {
    case 'subscription_activated':
    case 'subscription_renewed':
      return { name, properties: { ...base, period: STUDIO_PLUS.billingPeriod } };
    case 'subscription_cancelled':
    case 'subscription_expired': {
      const reason = endReason(name === 'subscription_cancelled' ? event.cancelReason : event.expirationReason);
      return { name, properties: reason === undefined ? base : { ...base, reason } };
    }
    case 'subscription_restored':
      return { name, properties: base };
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

/**
 * The server event a webhook row keeps for later: what serverEventFor gives,
 * and whose it is (the primary user). Registry properties only, so it never
 * holds a price, an email, a store product id or the body.
 */
export interface PendingServerEvent {
  readonly name: ServerEventName;
  readonly properties: ServerEventProps;
  readonly distinctId: string;
}

export function pendingServerEvent(event: RcEvent): PendingServerEvent | null {
  const serverEvent = serverEventFor(event);
  const userId = primaryUserId(event);
  return serverEvent === null || userId === undefined ? null : { ...serverEvent, distinctId: String(userId) };
}

const PENDING_KEYS = new Set(['plan_id', 'store', 'provider', 'period', 'reason']);

/** Reads a stored PendingServerEvent back, or `null` for anything else. */
export function parsePendingServerEvent(value: unknown): PendingServerEvent | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (!(SERVER_EVENTS as readonly unknown[]).includes(v.name)) return null;
  if (typeof v.distinctId !== 'string' || toUserId(v.distinctId) === undefined) return null;
  if (typeof v.properties !== 'object' || v.properties === null || Array.isArray(v.properties)) return null;
  const properties: Record<string, string> = {};
  for (const [key, prop] of Object.entries(v.properties as Record<string, unknown>)) {
    if (!PENDING_KEYS.has(key) || typeof prop !== 'string' || prop.length === 0 || prop.length > 64) return null;
    properties[key] = prop;
  }
  return { name: v.name as ServerEventName, properties, distinctId: v.distinctId };
}
