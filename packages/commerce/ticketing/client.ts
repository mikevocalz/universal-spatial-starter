// A typed client for the /admin/ticketing routes (contract.ts). The Medusa
// admin dashboard sends its session cookie; a native staff device sends the
// staff member's bearer token through `headers`. The client sends choices
// (a session, ticket types, seats, a card token); every price and total
// comes back from Medusa.
import {
  TICKETING_ADMIN_BASE_PATH,
  type TicketingAdminAvailabilityResponse,
  type TicketingAdmissionRequest,
  type TicketingAdmissionResponse,
  type TicketingAttendeeListResponse,
  type TicketingChannel,
  type TicketingCheckoutRequest,
  type TicketingCheckoutResponse,
  type TicketingCredentialStatus,
  type TicketingErrorCode,
  type TicketingEventCreateRequest,
  type TicketingEventListResponse,
  type TicketingEventResponse,
  type TicketingEventStatus,
  type TicketingEventUpdateRequest,
  type TicketingHoldCreateRequest,
  type TicketingHoldResponse,
  type TicketingPromoterCreateRequest,
  type TicketingPromoterListResponse,
  type TicketingPromoterResponse,
  type TicketingPromoterUpdateRequest,
  type TicketingRefundRequest,
  type TicketingRefundResponse,
  type TicketingReportGroup,
  type TicketingReportResponse,
  type TicketingSaleListResponse,
  type TicketingSeatMapResponse,
  type TicketingSessionCreateRequest,
  type TicketingSessionResponse,
  type TicketingSessionUpdateRequest,
  type TicketingTicketTypeCreateRequest,
  type TicketingTicketTypeResponse,
  type TicketingTicketTypeUpdateRequest,
  type TicketingUpgradeRequest,
  type TicketingVenueCreateRequest,
  type TicketingVenueListResponse,
  type TicketingVenueResponse,
  type TicketingVenueUpdateRequest,
} from './contract.ts';

const DOMAIN_CODES: ReadonlySet<string> = new Set<TicketingErrorCode>([
  'business_not_assigned', 'sold_out', 'seat_taken', 'sales_closed', 'hold_expired', 'hold_lapsed_refunded',
  'payment_declined', 'payment_unverified', 'square_not_connected', 'square_unavailable', 'refund_rejected',
  'not_refundable', 'ticket_used', 'ticket_inactive', 'upgrade_not_allowed', 'promoter_unknown',
]);

/**
 * Codes the client adds to the contract's domain codes:
 * - `route_missing`: a 404 without Medusa's error body. The server does not
 *   serve this route yet (an older build), as opposed to `not_found`, a
 *   record this business cannot see.
 * - `network`: no answer arrived. `unauthorized`, `forbidden`, `not_found`,
 *   `invalid_input`, `not_allowed`: Medusa's own refusals without a domain code.
 */
export type TicketingClientErrorCode =
  | TicketingErrorCode
  | 'route_missing'
  | 'network'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'invalid_input'
  | 'not_allowed'
  | 'unknown';

/** A failed call. `code` picks the message the screen shows; `status` is 0 when no answer arrived. */
export class TicketingRequestError extends Error {
  readonly code: TicketingClientErrorCode;
  readonly status: number;
  /** Medusa's error `type` when the body carried one. */
  readonly type: string | null;
  constructor(code: TicketingClientErrorCode, status: number, message: string, type: string | null = null) {
    super(message);
    this.name = 'TicketingRequestError';
    this.code = code;
    this.status = status;
    this.type = type;
  }
}

export interface TicketingClientOptions {
  /** Medusa's origin, or '' / '/' for the same origin (the Medusa admin dashboard). */
  readonly baseUrl: string;
  /** 'include' sends the dashboard's session cookie; native staff devices use 'omit' and a bearer token. */
  readonly credentials: 'include' | 'omit';
  /** Extra headers per request, e.g. `{ authorization: 'Bearer …' }`. Called on every request. */
  readonly headers?: () => Promise<Record<string, string>> | Record<string, string>;
  readonly fetch?: typeof fetch;
}

type Query = Readonly<Record<string, string | number | undefined | null>>;

function search(query: Query | undefined): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : '';
}

const MEDUSA_TYPES: Readonly<Record<string, TicketingClientErrorCode>> = {
  invalid_data: 'invalid_input',
  not_found: 'not_found',
  not_allowed: 'not_allowed',
  unauthorized: 'unauthorized',
  forbidden: 'forbidden',
  payment_authorization_error: 'payment_declined',
};

/** Maps an error answer to a TicketingRequestError: the domain `code` first, then Medusa's `type`, then the status. */
export function readTicketingError(status: number, body: unknown): TicketingRequestError {
  const record = typeof body === 'object' && body !== null ? (body as Record<string, unknown>) : null;
  const type = record && typeof record.type === 'string' ? record.type : null;
  const message = record && typeof record.message === 'string' && record.message ? record.message : `Medusa answered ${status}.`;
  const code = record?.code;
  if (typeof code === 'string' && DOMAIN_CODES.has(code)) return new TicketingRequestError(code as TicketingErrorCode, status, message, type);
  // A 404 with no Medusa error body is the router's own answer: no such route.
  if (status === 404 && type === null) return new TicketingRequestError('route_missing', status, message, type);
  const fromType = type ? MEDUSA_TYPES[type] : undefined;
  if (fromType) return new TicketingRequestError(fromType, status, message, type);
  if (status === 400) return new TicketingRequestError('invalid_input', status, message, type);
  if (status === 401) return new TicketingRequestError('unauthorized', status, message, type);
  if (status === 403) return new TicketingRequestError('forbidden', status, message, type);
  if (status === 404) return new TicketingRequestError('not_found', status, message, type);
  return new TicketingRequestError('unknown', status, message, type);
}

export interface TicketingListQuery {
  limit?: number;
  offset?: number;
}

export function createTicketingClient(options: TicketingClientOptions) {
  const base = options.baseUrl.replace(/\/+$/, '') + TICKETING_ADMIN_BASE_PATH;
  const run = options.fetch ?? fetch;

  async function request<T>(path: string, init: { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown; query?: Query } = {}): Promise<T> {
    const headers: Record<string, string> = { accept: 'application/json', ...(await options.headers?.()) };
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    let response: Response;
    try {
      response = await run(base + path + search(init.query), {
        method: init.method ?? 'GET',
        credentials: options.credentials,
        headers,
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      });
    } catch (cause) {
      throw new TicketingRequestError('network', 0, cause instanceof Error ? cause.message : 'The request did not reach Medusa.');
    }
    const text = await response.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    if (!response.ok) throw readTicketingError(response.status, body);
    return body as T;
  }

  const id = encodeURIComponent;
  const post = <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body });

  return {
    // ---------------------------------------------------------------- catalogue
    events: (query: TicketingListQuery & { status?: TicketingEventStatus } = {}) => request<TicketingEventListResponse>('/events', { query: { ...query } }),
    event: (eventId: string) => request<TicketingEventResponse>(`/events/${id(eventId)}`),
    createEvent: (body: TicketingEventCreateRequest) => post<TicketingEventResponse>('/events', body),
    updateEvent: (eventId: string, body: TicketingEventUpdateRequest) => post<TicketingEventResponse>(`/events/${id(eventId)}`, body),
    createSession: (eventId: string, body: TicketingSessionCreateRequest) => post<TicketingSessionResponse>(`/events/${id(eventId)}/sessions`, body),
    updateSession: (sessionId: string, body: TicketingSessionUpdateRequest) => post<TicketingSessionResponse>(`/sessions/${id(sessionId)}`, body),
    createTicketType: (sessionId: string, body: TicketingTicketTypeCreateRequest) =>
      post<TicketingTicketTypeResponse>(`/sessions/${id(sessionId)}/ticket-types`, body),
    updateTicketType: (ticketTypeId: string, body: TicketingTicketTypeUpdateRequest) =>
      post<TicketingTicketTypeResponse>(`/ticket-types/${id(ticketTypeId)}`, body),

    venues: () => request<TicketingVenueListResponse>('/venues'),
    venue: (venueId: string) => request<TicketingVenueResponse>(`/venues/${id(venueId)}`),
    createVenue: (body: TicketingVenueCreateRequest) => post<TicketingVenueResponse>('/venues', body),
    updateVenue: (venueId: string, body: TicketingVenueUpdateRequest) => post<TicketingVenueResponse>(`/venues/${id(venueId)}`, body),

    // ---------------------------------------------------------------- sessions
    availability: (sessionId: string) => request<TicketingAdminAvailabilityResponse>(`/sessions/${id(sessionId)}/availability`),
    seats: (sessionId: string) => request<TicketingSeatMapResponse>(`/sessions/${id(sessionId)}/seats`),
    attendees: (sessionId: string, query: TicketingListQuery & { q?: string; status?: TicketingCredentialStatus } = {}) =>
      request<TicketingAttendeeListResponse>(`/sessions/${id(sessionId)}/attendees`, { query: { ...query } }),

    // ---------------------------------------------------------------- box office
    createHold: (body: TicketingHoldCreateRequest) => post<TicketingHoldResponse>('/holds', body),
    hold: (holdId: string) => request<TicketingHoldResponse>(`/holds/${id(holdId)}`),
    releaseHold: (holdId: string) => request<TicketingHoldResponse>(`/holds/${id(holdId)}`, { method: 'DELETE' }),
    checkout: (holdId: string, body: TicketingCheckoutRequest) => post<TicketingCheckoutResponse>(`/holds/${id(holdId)}/checkout`, body),
    upgrade: (body: TicketingUpgradeRequest) => post<TicketingHoldResponse>('/upgrades', body),
    refund: (body: TicketingRefundRequest) => post<TicketingRefundResponse>('/refunds', body),
    admit: (body: TicketingAdmissionRequest) => post<TicketingAdmissionResponse>('/admissions', body),

    // ---------------------------------------------------------------- sales and reports
    sales: (query: TicketingListQuery & { session_id?: string; channel?: TicketingChannel; staff_user_id?: string; promoter_id?: string } = {}) =>
      request<TicketingSaleListResponse>('/sales', { query: { ...query } }),
    reports: (query: { group_by: TicketingReportGroup; from?: string; to?: string }) => request<TicketingReportResponse>('/reports', { query: { ...query } }),

    // ---------------------------------------------------------------- promoters
    promoters: () => request<TicketingPromoterListResponse>('/promoters'),
    promoter: (promoterId: string) => request<TicketingPromoterResponse>(`/promoters/${id(promoterId)}`),
    createPromoter: (body: TicketingPromoterCreateRequest) => post<TicketingPromoterResponse>('/promoters', body),
    updatePromoter: (promoterId: string, body: TicketingPromoterUpdateRequest) => post<TicketingPromoterResponse>(`/promoters/${id(promoterId)}`, body),
    deletePromoter: (promoterId: string) => request<{ id: string; deleted: true }>(`/promoters/${id(promoterId)}`, { method: 'DELETE' }),
  };
}

export type TicketingClient = ReturnType<typeof createTicketingClient>;
