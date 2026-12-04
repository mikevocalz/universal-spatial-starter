// Request and response types for the ticketing routes apps/medusa serves
// under /admin/ticketing and /store/ticketing. The Events & Ticketing admin,
// the box-office register and the door scanner import these; the Medusa
// routes build their responses with the same types
// (apps/medusa/src/api/ticketing-output.ts), so a change breaks both sides at
// build time. Types only.
//
// Rules the routes keep:
// - Amounts are integer minor units (cents for USD). Prices come from
//   Medusa's Pricing Module; a caller never sends a price.
// - Staff routes answer for the staff member's business only: another
//   business's hold, session or ticket answers 404, and staff with no
//   business answer 403.
// - Tickets are issued only after the server verified the payment: Square's
//   payment read back as COMPLETED for exactly the hold, or a Medusa cart
//   that completed.

export const TICKETING_ADMIN_BASE_PATH = '/admin/ticketing' as const;
export const TICKETING_STORE_BASE_PATH = '/store/ticketing' as const;

export interface TicketingError {
  type: string;
  message: string;
}

export interface TicketRequestLine {
  ticket_type_id: string;
  quantity: number;
  /** One per ticket for a reserved section; omitted for general admission. */
  seat_ids?: string[];
}

export type TicketingChannel = 'online' | 'box_office';
export type TicketingHoldStatus = 'held' | 'confirmed' | 'released' | 'expired';
export type TicketingTicketStatus = 'held' | 'sold' | 'released' | 'refunded';

export interface TicketingHold {
  id: string;
  session_id: string;
  channel: TicketingChannel;
  status: TicketingHoldStatus;
  /** ISO time the hold lapses while still `held`. */
  expires_at: string;
  cart_id: string | null;
  order_id: string | null;
  currency_code: string;
  amount_minor: number;
  add_ons: { variant_id: string; quantity: number; unit_amount_minor: number }[];
  tickets: { id: string; ticket_type_id: string; seat_id: string | null; people: number; unit_amount_minor: number; status: TicketingTicketStatus }[];
}

export interface TicketingHoldResponse {
  hold: TicketingHold;
}

/**
 * POST /admin/ticketing/holds
 * With `cart_id` (a Square POS cart) the tickets become cart lines and the
 * POS checkout pays for them; add-ons are then ordinary cart lines.
 * Without it, pay with POST /admin/ticketing/holds/:id/checkout.
 */
export interface TicketingHoldCreateRequest {
  session_id: string;
  tickets: TicketRequestLine[];
  cart_id?: string;
  add_ons?: { variant_id: string; quantity: number }[];
  email?: string;
  stock_location_id?: string;
}

/** GET /admin/ticketing/holds/:id and DELETE /admin/ticketing/holds/:id (release) answer TicketingHoldResponse. */

/** POST /admin/ticketing/holds/:id/checkout */
export interface TicketingCheckoutRequest {
  /** One-time source id from Square's Web Payments SDK, Mobile Payments SDK or a Terminal checkout. */
  source_id: string;
  /** One per logical attempt; a repeat returns the same sale and never charges twice. */
  idempotency_key: string;
  email?: string;
}

export interface IssuedTicket {
  credential_id: string;
  admits: number;
  /** Encode as the QR code. */
  qr_payload: string;
}

export interface TicketingCheckoutResponse {
  hold: TicketingHold;
  order_id: string;
  square_payment_id: string;
  tickets: IssuedTicket[];
}

/** POST /admin/ticketing/upgrades: answers TicketingHoldResponse with a hold priced at the difference. */
export interface TicketingUpgradeRequest {
  credential_id: string;
  ticket_type_id: string;
  seat_id?: string;
  email?: string;
}

/** POST /admin/ticketing/refunds */
export interface TicketingRefundRequest {
  /** Tickets from one sale, 1 to 50. */
  credential_ids: string[];
  /** At most 192 characters. */
  reason: string;
}

export interface TicketingRefundResponse {
  refund: { id: string; amount_minor: number; credential_ids: string[] };
}

/** POST /admin/ticketing/admissions: the door scanner. A refused scan answers 200 with a reason. */
export interface TicketingAdmissionRequest {
  payload: string;
  session_id?: string;
}

export type TicketingAdmissionRefusal = 'invalid' | 'wrong_session' | 'already_admitted' | 'revoked' | 'session_ended';

export type TicketingAdmissionResponse =
  | { admitted: true; credential_id: string; admits: number; session_id: string }
  | { admitted: false; reason: TicketingAdmissionRefusal; message: string; admitted_at: string | null };

/** GET /admin/ticketing/sessions/:id/availability */
export interface TicketingAdminAvailabilityResponse {
  ticket_types: { id: string; remaining_people: number; remaining_tickets: number }[];
}

/** GET /store/ticketing/sessions/:id/availability */
export interface TicketingStoreAvailabilityResponse {
  ticket_types: { id: string; remaining_tickets: number }[];
}

/** POST /store/ticketing/holds: answers TicketingHoldResponse (201). */
export interface TicketingStoreHoldRequest {
  cart_id: string;
  session_id: string;
  tickets: TicketRequestLine[];
}

export type TicketingReportGroup = 'event' | 'venue' | 'staff' | 'location' | 'channel';

/** GET /admin/ticketing/reports?group_by=&from=&to= (ISO dates) */
export interface TicketingReportResponse {
  group_by: TicketingReportGroup;
  rows: {
    key: string | null;
    label: string | null;
    tickets_sold: number;
    tickets_refunded: number;
    tickets_admitted: number;
    people: number;
    gross_minor: number;
    refunded_minor: number;
  }[];
}

/** Every ticketing route, for clients that build URLs. */
export const TICKETING_ROUTES = {
  holds: '/admin/ticketing/holds',
  hold: (id: string) => `/admin/ticketing/holds/${encodeURIComponent(id)}`,
  holdCheckout: (id: string) => `/admin/ticketing/holds/${encodeURIComponent(id)}/checkout`,
  upgrades: '/admin/ticketing/upgrades',
  refunds: '/admin/ticketing/refunds',
  admissions: '/admin/ticketing/admissions',
  sessionAvailability: (id: string) => `/admin/ticketing/sessions/${encodeURIComponent(id)}/availability`,
  reports: '/admin/ticketing/reports',
  storeHolds: '/store/ticketing/holds',
  storeSessionAvailability: (id: string) => `/store/ticketing/sessions/${encodeURIComponent(id)}/availability`,
} as const;
