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

/**
 * Error body of every 4xx and 5xx answer: Medusa's own shape. `type` is
 * Medusa's error type (`not_found`, `not_allowed`, `invalid_data`,
 * `forbidden`, `payment_authorization_error`, ...); `code` is set for the
 * domain reasons below. Show the message, or pick copy by `code`.
 */
export interface TicketingError {
  type: string;
  code?: TicketingErrorCode;
  message: string;
}

export type TicketingErrorCode =
  /** The staff member's account is not assigned to a business (403). */
  | 'business_not_assigned'
  /** Not enough places left for the selection. */
  | 'sold_out'
  /** A chosen seat is held or sold. */
  | 'seat_taken'
  | 'sales_closed'
  /** The hold ran out before the card was charged; nothing was charged. */
  | 'hold_expired'
  /** The hold ran out during payment and the places sold; the payment was refunded. */
  | 'hold_lapsed_refunded'
  /** Square declined the card; the hold stays until it runs out. */
  | 'payment_declined'
  /** Square has not completed the payment; no tickets were issued. */
  | 'payment_unverified'
  /** No Square payment service is connected for this business. */
  | 'square_not_connected'
  /** Square did not answer; retry with the same idempotency key. */
  | 'square_unavailable'
  | 'refund_rejected'
  | 'not_refundable'
  /** The ticket was already used to enter. */
  | 'ticket_used'
  /** The ticket is refunded or replaced. */
  | 'ticket_inactive'
  | 'upgrade_not_allowed'
  | 'promoter_unknown';

/** Integer minor units with an ISO 4217 code, as in the Square POS contract. */
export interface MoneyMinor {
  amount: number;
  currency: string;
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
  promoter_id: string | null;
  staff_user_id: string | null;
  created_at: string;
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
 * With `cart_id` the tickets become lines of that cart and the POS checkout
 * (POST /admin/square-pos/checkouts) pays for them; add-ons are then ordinary
 * cart lines. The cart must have been created through
 * POST /admin/square-pos/carts by the staff member's organization; any other
 * cart answers 404.
 * Without it, pay with POST /admin/ticketing/holds/:id/checkout.
 */
export interface TicketingHoldCreateRequest {
  session_id: string;
  tickets: TicketRequestLine[];
  cart_id?: string;
  /** Credits the sale to a promoter of this business. */
  promoter_id?: string;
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
  /** Null for a sale of comps only, which takes no payment. */
  square_payment_id: string | null;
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
  /** A promoter's tracking code from the link the buyer followed; an unknown code is refused. */
  promoter_code?: string;
}

export type TicketingReportGroup = 'event' | 'venue' | 'staff' | 'location' | 'channel' | 'promoter';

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
    /** promoter only: gross minus refunded, times the promoter's commission. Reported, never paid out. */
    commission_minor?: number;
  }[];
}

// ------------------------------------------------------------------ catalogue (read)

export type TicketingEventKind = 'collection_launch' | 'exhibition' | 'private_showcase' | 'vip_evening' | 'workshop';
export type TicketingEventStatus = 'draft' | 'on_sale' | 'closed';
export type TicketingSessionStatus = 'scheduled' | 'cancelled';
export type TicketingTicketKind = 'general_admission' | 'vip' | 'comp' | 'group';
export type TicketingRefundPolicy = 'restock' | 'no_restock' | 'non_refundable';
export type TicketingSectionKind = 'general_admission' | 'reserved';
export type TicketingAddOnKind = 'parking' | 'coat_check' | 'merchandise' | 'food_and_beverage';

export interface TicketingSection {
  id: string;
  name: string;
  kind: TicketingSectionKind;
  capacity: number;
  /** Reserved sections: numbered seats. General admission: 0. */
  seat_count: number;
}

export interface TicketingVenue {
  id: string;
  name: string;
  address: string | null;
  time_zone: string;
  stock_location_id: string | null;
  sections: TicketingSection[];
}

export interface TicketingSession {
  id: string;
  starts_at: string;
  ends_at: string;
  capacity: number;
  sales_close_at: string | null;
  status: TicketingSessionStatus;
}

export interface TicketingTicketType {
  id: string;
  session_id: string;
  section_id: string;
  name: string;
  kind: TicketingTicketKind;
  /** From the linked variant in the store's default region; null when it has no price there. */
  price: MoneyMinor | null;
  admits: number;
  allotment: number;
  refund_policy: TicketingRefundPolicy;
  /** Ticket type ids in the same session this type may upgrade to. */
  upgrade_to: string[];
  variant_id: string;
}

export interface TicketingAddOn {
  id: string;
  variant_id: string;
  kind: TicketingAddOnKind;
  title: string;
  price: MoneyMinor | null;
}

export interface TicketingEvent {
  id: string;
  title: string;
  kind: TicketingEventKind;
  status: TicketingEventStatus;
  product_id: string;
  venue: TicketingVenue;
  sessions: TicketingSession[];
  ticket_types: TicketingTicketType[];
  add_ons: TicketingAddOn[];
}

/** GET /admin/ticketing/events?status=&limit=&offset= */
export interface TicketingEventListResponse {
  events: TicketingEvent[];
  count: number;
  limit: number;
  offset: number;
}

/** GET /admin/ticketing/events/:id */
export interface TicketingEventResponse {
  event: TicketingEvent;
}

/** GET /admin/ticketing/venues */
export interface TicketingVenueListResponse {
  venues: TicketingVenue[];
}

/** GET /admin/ticketing/venues/:id */
export interface TicketingVenueResponse {
  venue: TicketingVenue;
}

export type TicketingSeatState = 'available' | 'held' | 'sold';

/** GET /admin/ticketing/sessions/:id/seats: the seat map of the session's reserved sections. */
export interface TicketingSeatMapResponse {
  sections: {
    id: string;
    name: string;
    seats: { id: string; row: string; number: string; state: TicketingSeatState }[];
  }[];
}

export type TicketingCredentialStatus = 'active' | 'admitted' | 'revoked';

/** GET /admin/ticketing/sessions/:id/attendees?q=&status=&limit=&offset= (q matches email, credential id or order id). */
export interface TicketingAttendeeListResponse {
  attendees: {
    credential_id: string;
    ticket_type: { id: string; name: string; kind: TicketingTicketKind };
    seat: { row: string; number: string } | null;
    admits: number;
    holder_email: string | null;
    status: TicketingCredentialStatus;
    admitted_at: string | null;
    order_id: string;
    channel: TicketingChannel;
  }[];
  count: number;
  limit: number;
  offset: number;
}

/** GET /admin/ticketing/sales?session_id=&channel=&staff_user_id=&promoter_id=&limit=&offset=: confirmed holds, newest first. */
export interface TicketingSaleListResponse {
  sales: TicketingHold[];
  count: number;
  limit: number;
  offset: number;
}

// ------------------------------------------------------------------ catalogue (write)
// Every write answers the full object (TicketingVenueResponse,
// TicketingEventResponse) so the screen can replace what it shows.

/** POST /admin/ticketing/venues */
export interface TicketingVenueCreateRequest {
  name: string;
  address?: string | null;
  time_zone: string;
  stock_location_id?: string | null;
  /** Reserved sections list their rows; seat numbers run 1..seats_per_row. */
  sections: (
    | { name: string; kind: 'general_admission'; capacity: number }
    | { name: string; kind: 'reserved'; rows: string[]; seats_per_row: number }
  )[];
}

/** POST /admin/ticketing/venues/:id (sections cannot change once tickets sell; add a venue instead). */
export interface TicketingVenueUpdateRequest {
  name?: string;
  address?: string | null;
  time_zone?: string;
  stock_location_id?: string | null;
}

/**
 * POST /admin/ticketing/events: creates the Medusa product behind the event
 * (one variant per ticket type, no inventory, no shipping) in every sales
 * channel of the store.
 */
export interface TicketingEventCreateRequest {
  venue_id: string;
  title: string;
  kind: TicketingEventKind;
  description?: string;
  status?: TicketingEventStatus;
  /** Variant ids of add-on products (parking, coat check, merchandise, food and drink). */
  add_ons?: { variant_id: string; kind: TicketingAddOnKind }[];
}

/** POST /admin/ticketing/events/:id */
export interface TicketingEventUpdateRequest {
  title?: string;
  status?: TicketingEventStatus;
  add_ons?: { variant_id: string; kind: TicketingAddOnKind }[];
}

/** POST /admin/ticketing/events/:id/sessions */
export interface TicketingSessionCreateRequest {
  starts_at: string;
  ends_at: string;
  capacity: number;
  sales_close_at?: string | null;
}

/** POST /admin/ticketing/sessions/:id (capacity cannot drop below what is sold and held). */
export interface TicketingSessionUpdateRequest {
  starts_at?: string;
  ends_at?: string;
  capacity?: number;
  sales_close_at?: string | null;
  status?: TicketingSessionStatus;
}

/**
 * POST /admin/ticketing/sessions/:id/ticket-types: adds a variant to the
 * event's product with this price, and the ticket type on top of it.
 */
export interface TicketingTicketTypeCreateRequest {
  section_id: string;
  name: string;
  kind: TicketingTicketKind;
  /** Minor units in the store's default currency; 0 for a comp. */
  price_minor: number;
  admits?: number;
  allotment: number;
  refund_policy?: TicketingRefundPolicy;
  upgrade_to?: string[];
}

/** POST /admin/ticketing/ticket-types/:id (allotment cannot drop below what is sold and held). */
export interface TicketingTicketTypeUpdateRequest {
  name?: string;
  price_minor?: number;
  allotment?: number;
  refund_policy?: TicketingRefundPolicy;
  upgrade_to?: string[];
}

export interface TicketingTicketTypeResponse {
  ticket_type: TicketingTicketType;
}

export interface TicketingSessionResponse {
  session: TicketingSession;
}

// ------------------------------------------------------------------ promoters

export interface TicketingPromoter {
  id: string;
  name: string;
  contact_email: string | null;
  /** Goes on the promoter's links as `promoter_code`; unique per business, [a-z0-9-], 3 to 40 characters. */
  tracking_code: string;
  /** Reported commission on net ticket sales, in basis points (500 = 5%). Never paid out by the starter. */
  commission_bps: number | null;
  created_at: string;
}

/** GET /admin/ticketing/promoters */
export interface TicketingPromoterListResponse {
  promoters: TicketingPromoter[];
}

/** POST /admin/ticketing/promoters */
export interface TicketingPromoterCreateRequest {
  name: string;
  contact_email?: string | null;
  tracking_code: string;
  commission_bps?: number | null;
}

/** POST /admin/ticketing/promoters/:id */
export type TicketingPromoterUpdateRequest = Partial<TicketingPromoterCreateRequest>;

/** GET, POST /admin/ticketing/promoters/:id; DELETE answers { id, deleted: true }. */
export interface TicketingPromoterResponse {
  promoter: TicketingPromoter;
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
  events: '/admin/ticketing/events',
  event: (id: string) => `/admin/ticketing/events/${encodeURIComponent(id)}`,
  eventSessions: (id: string) => `/admin/ticketing/events/${encodeURIComponent(id)}/sessions`,
  session: (id: string) => `/admin/ticketing/sessions/${encodeURIComponent(id)}`,
  sessionSeats: (id: string) => `/admin/ticketing/sessions/${encodeURIComponent(id)}/seats`,
  sessionAttendees: (id: string) => `/admin/ticketing/sessions/${encodeURIComponent(id)}/attendees`,
  sessionTicketTypes: (id: string) => `/admin/ticketing/sessions/${encodeURIComponent(id)}/ticket-types`,
  ticketType: (id: string) => `/admin/ticketing/ticket-types/${encodeURIComponent(id)}`,
  venues: '/admin/ticketing/venues',
  venue: (id: string) => `/admin/ticketing/venues/${encodeURIComponent(id)}`,
  sales: '/admin/ticketing/sales',
  promoters: '/admin/ticketing/promoters',
  promoter: (id: string) => `/admin/ticketing/promoters/${encodeURIComponent(id)}`,
  storeHolds: '/store/ticketing/holds',
  storeSessionAvailability: (id: string) => `/store/ticketing/sessions/${encodeURIComponent(id)}/availability`,
} as const;
