import { createHash } from "node:crypto"
import { SQUARE_API_VERSION, SQUARE_SANDBOX_BASE, SquareApiError, type FetchLike, type SquareTokenSource } from "./api"

export const BUSINESS_SCOPES = {
  catalog: ["ITEMS_READ"], inventory: ["INVENTORY_READ"], orders: ["ORDERS_READ"],
  payments: ["PAYMENTS_READ"], customers: ["CUSTOMERS_READ"], locations: ["MERCHANT_PROFILE_READ"],
  appointments: ["APPOINTMENTS_READ", "APPOINTMENTS_ALL_READ"],
  appointmentSettings: ["APPOINTMENTS_BUSINESS_SETTINGS_READ"],
  appointmentWrites: ["APPOINTMENTS_WRITE", "APPOINTMENTS_ALL_WRITE"],
  team: ["EMPLOYEES_READ"], labor: ["TIMECARDS_READ"], loyalty: ["LOYALTY_READ"],
  giftCards: ["GIFTCARDS_READ"], subscriptions: ["SUBSCRIPTIONS_READ"], invoices: ["INVOICES_READ"],
  vendors: ["VENDOR_READ"],
} as const

/** A grant is not proof of entitlement, feature wiring or provider readiness. */
export function businessScopeReport(granted: readonly string[]) {
  return Object.entries(BUSINESS_SCOPES).map(([capability, scopes]) => {
    const missing_scopes = scopes.filter((scope) => !granted.includes(scope))
    return { capability, missing_scopes, permission_granted: missing_scopes.length === 0 }
  })
}

type JsonRecord = Record<string, unknown>
const object = (value: unknown): value is JsonRecord => typeof value === "object" && value !== null && !Array.isArray(value)
const str = (value: unknown): string | null => typeof value === "string" ? value : null
const num = (value: unknown): number | null => typeof value === "number" && Number.isSafeInteger(value) ? value : null
function items(body: JsonRecord, field: string): JsonRecord[] {
  const rows = body[field]
  if (rows === undefined) return []
  if (!Array.isArray(rows) || !rows.every(object)) throw new SquareApiError(502, "INVALID_RESPONSE")
  return rows
}
function required(value: string | null): string {
  if (!value) throw new SquareApiError(502, "INVALID_RESPONSE")
  return value
}
// Square's AppointmentSegment requires only team_member_id; service_variation_id is optional:
// https://developer.squareup.com/reference/square/objects/AppointmentSegment
function segments(value: unknown) {
  if (!Array.isArray(value) || !value.every(object)) throw new SquareApiError(502, "INVALID_RESPONSE")
  return value.map((row) => ({
    team_member_id: required(str(row.team_member_id)),
    service_variation_id: str(row.service_variation_id) || null,
    service_variation_version: num(row.service_variation_version),
    duration_minutes: num(row.duration_minutes),
  }))
}
function scoped<T>(rows: JsonRecord[], locationId: string, project: (row: JsonRecord) => T): T[] {
  // Provider filtering is not an authorization boundary.
  if (rows.some((row) => row.location_id !== locationId)) throw new SquareApiError(502, "LOCATION_MISMATCH")
  return rows.map(project)
}
function page(body: JsonRecord) { return { cursor: str(body.cursor) } }
function hasLocation(value: unknown, locationId: string): boolean {
  return Array.isArray(value) && value.includes(locationId)
}
function presentAt(row: JsonRecord, locationId: string): boolean {
  if (row.is_deleted === true || hasLocation(row.absent_at_location_ids, locationId)) return false
  return row.present_at_all_locations === true || hasLocation(row.present_at_location_ids, locationId)
}
function shiftView(row: JsonRecord, locationId: string) {
  const details = row.published_shift_details
  if (!object(details) || details.location_id !== locationId || details.is_deleted === true) throw new SquareApiError(502, "LOCATION_MISMATCH")
  return {
    id: required(str(row.id)), version: num(row.version), location_id: locationId,
    team_member_id: str(details.team_member_id), job_id: required(str(details.job_id)),
    start_at: required(str(details.start_at)), end_at: required(str(details.end_at)),
  }
}
function range(start: string, end: string) {
  const from = Date.parse(start), to = Date.parse(end)
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from || to - from > 31 * 86400_000) {
    throw new SquareApiError(400, "INVALID_DATE_RANGE")
  }
}

export type AppointmentSearch = {
  locationId: string
  start: string
  end: string
  serviceVariationId: string
  teamMemberIds?: string[]
}

export type AppointmentCancellation = {
  locationId: string
  bookingId: string
  version: number
}

export type AppointmentReschedule = AppointmentCancellation & { startAt: string }

function cancellationView(body: JsonRecord, input: AppointmentCancellation) {
  const row = body.booking
  if (!object(row) || row.id !== input.bookingId) throw new SquareApiError(502, "BOOKING_MISMATCH")
  if (row.location_id !== input.locationId) throw new SquareApiError(404, "BOOKING_NOT_FOUND")
  const version = num(row.version)
  if (version === null || version < 0 || version > 2_147_483_647) throw new SquareApiError(502, "INVALID_BOOKING_VERSION")
  return { id: input.bookingId, location_id: input.locationId, version, status: required(str(row.status)) }
}

function appointmentStart(raw: unknown): number {
  const at = typeof raw === "string" ? Date.parse(raw) : NaN
  if (!Number.isFinite(at)) throw new SquareApiError(502, "INVALID_BOOKING_START")
  return at
}

function rescheduleView(body: JsonRecord, input: AppointmentReschedule) {
  const current = cancellationView(body, input)
  const row = body.booking as JsonRecord
  const startsAt = appointmentStart(row.start_at)
  const appointmentSegments = segments(row.appointment_segments)
  return { ...current, start_at: new Date(startsAt).toISOString(), appointment_segments: appointmentSegments }
}

function schedulesMatch(
  a: ReturnType<typeof segments>, b: ReturnType<typeof segments>,
): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

const isActiveAppointment = (status: string) => status === "ACCEPTED" || status === "PENDING"

const isCancelled = (status: string) => status === "CANCELLED_BY_SELLER" || status === "CANCELLED_BY_CUSTOMER"

/** Fixed Sandbox origin and endpoint allowlist; no raw proxy or browser tokens.
 * The caller must resolve the merchant and location from an authorized binding.
 * Availability is read-only. The separate default-off admin write routes
 * require a mapped location and seller-level authorization.
 */
export function createSquareBusinessApi(options: { getAccessToken: SquareTokenSource; fetch?: FetchLike }) {
  const doFetch: FetchLike = options.fetch ?? (async (url, init) => {
    const response = await fetch(url, init)
    return { ok: response.ok, status: response.status, json: () => response.json() }
  })
  async function call(merchantId: string, scopes: readonly string[], path: string, body?: unknown, method: "POST" | "PUT" = "POST"): Promise<JsonRecord> {
    const token = await options.getAccessToken(merchantId, scopes)
    const response = await doFetch(SQUARE_SANDBOX_BASE + path, {
      method: body === undefined ? "GET" : method,
      headers: { authorization: "Bearer " + token, "square-version": SQUARE_API_VERSION, "content-type": "application/json", accept: "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      redirect: "error", signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) throw new SquareApiError(response.status, "BUSINESS_REQUEST_FAILED")
    const json = await response.json()
    if (!object(json) || (Array.isArray(json.errors) && json.errors.length)) throw new SquareApiError(502, "INVALID_RESPONSE")
    return json
  }
  async function searchAvailability(merchantId: string, input: AppointmentSearch) {
    range(input.start, input.end)
    const filter = {
      location_id: input.locationId, start_at_range: { start_at: input.start, end_at: input.end },
      segment_filters: [{ service_variation_id: input.serviceVariationId, ...(input.teamMemberIds?.length ? { team_member_id_filter: { any: input.teamMemberIds } } : {}) }],
    }
    const body = await call(merchantId, BUSINESS_SCOPES.appointments, "/v2/bookings/availability/search", { query: { filter } })
    return { availabilities: scoped(items(body, "availabilities"), input.locationId, (row) => ({
      start_at: required(str(row.start_at)), location_id: input.locationId, appointment_segments: segments(row.appointment_segments),
    })) }
  }
  return {
    async bookingSettings(merchantId: string) {
      const body = await call(merchantId, BUSINESS_SCOPES.appointmentSettings, "/v2/bookings/business-booking-profile")
      const profile = body.business_booking_profile
      if (!object(profile) || typeof profile.booking_enabled !== "boolean") throw new SquareApiError(502, "INVALID_BOOKING_PROFILE")
      if (profile.seller_id !== merchantId) throw new SquareApiError(502, "MERCHANT_MISMATCH")
      return { booking_enabled: profile.booking_enabled }
    },
    async bookableStaff(merchantId: string, locationId: string, cursor?: string) {
      const query = new URLSearchParams({ location_id: locationId, bookable_only: "true" })
      if (cursor) query.set("cursor", cursor)
      const body = await call(merchantId, BUSINESS_SCOPES.appointmentSettings, "/v2/bookings/team-member-booking-profiles?" + query)
      return { ...page(body), staff: items(body, "team_member_booking_profiles").map((row) => ({
        team_member_id: required(str(row.team_member_id)), display_name: str(row.display_name), is_bookable: row.is_bookable === true,
      })) }
    },
    async appointments(merchantId: string, locationId: string, start: string, end: string, cursor?: string) {
      range(start, end)
      const query = new URLSearchParams({ location_id: locationId, start_at_min: start, start_at_max: end, limit: "50" })
      if (cursor) query.set("cursor", cursor)
      const body = await call(merchantId, BUSINESS_SCOPES.appointments, "/v2/bookings?" + query)
      return { ...page(body), appointments: scoped(items(body, "bookings"), locationId, (row) => ({
        id: required(str(row.id)), version: num(row.version), start_at: required(str(row.start_at)), status: str(row.status),
        location_id: locationId, appointment_segments: segments(row.appointment_segments),
      })) }
    },
    async readBookingCalendarSnapshot(merchantId: string, input: AppointmentCancellation) {
      // This reader is internal to the gated preview. Never accept path or origin from callers.
      if (![merchantId, input.bookingId, input.locationId].every((id) => /^[A-Za-z0-9_-]{1,192}$/.test(id)) ||
          !Number.isInteger(input.version) || input.version < 0 || input.version > 2_147_483_647) {
        throw new SquareApiError(400, "INVALID_BOOKING_SNAPSHOT")
      }
      const body = await call(merchantId, BUSINESS_SCOPES.appointments, "/v2/bookings/" + encodeURIComponent(input.bookingId))
      const current = cancellationView(body, input)
      const row = body.booking as JsonRecord
      // Square documents no merchant_id field on Booking; the scoped token is authoritative.
      // If the transport supplies an explicit merchant, it must agree as well.
      if ((body.merchant_id !== undefined && body.merchant_id !== merchantId) ||
          (row.merchant_id !== undefined && row.merchant_id !== merchantId)) {
        throw new SquareApiError(404, "BOOKING_NOT_FOUND")
      }
      if (current.version < input.version) throw new SquareApiError(409, "BOOKING_READBACK_STALE")
      const statuses = ["PENDING", "ACCEPTED", "CANCELLED_BY_CUSTOMER", "CANCELLED_BY_SELLER", "DECLINED", "NO_SHOW"] as const
      const status = statuses.find((entry) => entry === current.status)
      if (!status || typeof row.customer_id !== "string" || !/^[A-Za-z0-9_-]{1,192}$/.test(row.customer_id)) {
        throw new SquareApiError(502, "INVALID_BOOKING_SNAPSHOT")
      }
      const snapshot = { bookingId: input.bookingId, version: current.version, status, providerCustomerId: row.customer_id }
      if (!isActiveAppointment(status)) return snapshot
      const [segment] = Array.isArray(row.appointment_segments) && row.appointment_segments.length === 1 ? row.appointment_segments : []
      if (!object(segment) || typeof segment.duration_minutes !== "number" || !Number.isInteger(segment.duration_minutes) ||
          segment.duration_minutes < 1 || segment.duration_minutes > 1_440 ||
          typeof row.start_at !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(row.start_at)) {
        throw new SquareApiError(502, "INVALID_BOOKING_SCHEDULE")
      }
      appointmentStart(row.start_at)
      return { ...snapshot, startAt: row.start_at, segments: [{ durationMinutes: segment.duration_minutes }] }
    },
    async cancelAppointment(merchantId: string, input: AppointmentCancellation) {
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(input.bookingId)
        || !Number.isInteger(input.version) || input.version < 0 || input.version > 2_147_483_647) {
        throw new SquareApiError(400, "INVALID_CANCELLATION")
      }
      const path = "/v2/bookings/" + encodeURIComponent(input.bookingId)
      // Verify the provider-returned ID and location before performing any write.
      // A caller who retries after a lost reply can safely read the cancelled state.
      const current = cancellationView(await call(merchantId, BUSINESS_SCOPES.appointments, path), input)
      if (isCancelled(current.status)) return { appointment: current, changed: false }
      if (current.version !== input.version || !["ACCEPTED", "PENDING"].includes(current.status)) {
        throw new SquareApiError(409, "BOOKING_STATE_CHANGED")
      }
      const key = createHash("sha256").update(JSON.stringify([
        "starter:cancel-square-appointment:v1", merchantId, input.locationId, input.bookingId, input.version,
      ])).digest("hex")
      const result = cancellationView(await call(merchantId, BUSINESS_SCOPES.appointmentWrites, path + "/cancel", {
        booking_version: input.version,
        idempotency_key: key,
      }), input)
      if (!isCancelled(result.status) || result.version <= current.version) {
        throw new SquareApiError(502, "CANCELLATION_NOT_CONFIRMED")
      }
      return { appointment: result, changed: true }
    },
    async rescheduleAppointment(merchantId: string, input: AppointmentReschedule) {
      const requested = Date.parse(input.startAt)
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(input.bookingId)
        || !Number.isInteger(input.version) || input.version < 0 || input.version > 2_147_483_647
        || !Number.isFinite(requested) || requested <= Date.now()) {
        throw new SquareApiError(400, "INVALID_RESCHEDULE")
      }
      const startAt = new Date(requested).toISOString()
      const path = "/v2/bookings/" + encodeURIComponent(input.bookingId)
      const current = rescheduleView(await call(merchantId, BUSINESS_SCOPES.appointments, path), input)
      if (!isActiveAppointment(current.status) || current.version < input.version) {
        throw new SquareApiError(409, "BOOKING_STATE_CHANGED")
      }
      // A lost success reply can be retried without moving the booking again.
      if (current.start_at === startAt) return { appointment: current, changed: false }
      if (current.version !== input.version || Date.parse(current.start_at) <= Date.now()) {
        throw new SquareApiError(409, "BOOKING_STATE_CHANGED")
      }
      const [segment] = current.appointment_segments
      // Keep the pilot narrow: no changes to location, staff, service, customer,
      // or multi-segment assignments. Booking version + provider remains authoritative.
      // Availability search needs a service variation, so a segment without one is unsupported.
      if (current.appointment_segments.length !== 1 || !segment || segment.service_variation_id === null
        || segment.service_variation_version === null
        || segment.service_variation_version < 0 || segment.duration_minutes === null
        || segment.duration_minutes <= 0 || segment.duration_minutes > 1_440) {
        throw new SquareApiError(409, "UNSUPPORTED_APPOINTMENT")
      }
      const available = await searchAvailability(merchantId, {
        locationId: input.locationId, start: startAt,
        end: new Date(requested + segment.duration_minutes * 60_000).toISOString(),
        serviceVariationId: segment.service_variation_id, teamMemberIds: [segment.team_member_id],
      })
      if (!available.availabilities.some((slot) =>
        Date.parse(slot.start_at) === requested && schedulesMatch(slot.appointment_segments, current.appointment_segments))) {
        throw new SquareApiError(409, "APPOINTMENT_TIME_UNAVAILABLE")
      }
      const key = createHash("sha256").update(JSON.stringify([
        "starter:reschedule-square-appointment:v1", merchantId, input.locationId, input.bookingId, input.version, startAt,
      ])).digest("hex")
      const result = rescheduleView(await call(merchantId, BUSINESS_SCOPES.appointmentWrites, path, {
        idempotency_key: key, booking: { version: input.version, start_at: startAt },
      }, "PUT"), input)
      if (!isActiveAppointment(result.status) || result.version <= current.version || result.start_at !== startAt
        || !schedulesMatch(result.appointment_segments, current.appointment_segments)) {
        throw new SquareApiError(502, "RESCHEDULE_NOT_CONFIRMED")
      }
      return { appointment: result, changed: true }
    },
    async bookableServices(merchantId: string, locationId: string, cursor?: string) {
      const body = await call(merchantId, BUSINESS_SCOPES.catalog, "/v2/catalog/search-catalog-items", {
        product_types: ["APPOINTMENTS_SERVICE"], ...(cursor ? { cursor } : {}),
      })
      return { ...page(body), services: items(body, "items").flatMap((row) => {
        const item = row.item_data
        if (!object(item) || item.product_type !== "APPOINTMENTS_SERVICE" || !presentAt(row, locationId)) return []
        return items(item, "variations").flatMap((variation) => {
          const details = variation.item_variation_data
          if (!object(details) || details.available_for_booking !== true || !presentAt(variation, locationId)) return []
          const duration = num(details.service_duration)
          const version = num(variation.version)
          if (duration === null || duration <= 0 || version === null) throw new SquareApiError(502, "INVALID_SERVICE")
          // Do not advertise a price: location-specific overrides and taxes must be resolved by checkout.
          return [{
            item_id: required(str(row.id)), service_variation_id: required(str(variation.id)), service_variation_version: version,
            name: required(str(item.name)), variation_name: str(details.name), duration_ms: duration,
          }]
        })
      }) }
    },
    async teamMembers(merchantId: string, locationId: string, cursor?: string) {
      const body = await call(merchantId, BUSINESS_SCOPES.team, "/v2/team-members/search", {
        query: { filter: { location_ids: [locationId], status: "ACTIVE" } }, limit: 50, ...(cursor ? { cursor } : {}),
      })
      return { ...page(body), team: items(body, "team_members").map((row) => {
        const assignment = row.assigned_locations
        if (!object(assignment) || (assignment.assignment_type !== "ALL_CURRENT_AND_FUTURE_LOCATIONS" && !hasLocation(assignment.location_ids, locationId))) {
          throw new SquareApiError(502, "LOCATION_MISMATCH")
        }
        return { id: required(str(row.id)), given_name: str(row.given_name), family_name: str(row.family_name), status: str(row.status) }
      }) }
    },
    async publishedShifts(merchantId: string, locationId: string, start: string, end: string, cursor?: string) {
      range(start, end)
      const body = await call(merchantId, BUSINESS_SCOPES.labor, "/v2/labor/scheduled-shifts/search", {
        query: { filter: { location_ids: [locationId], scheduled_shift_statuses: ["PUBLISHED"], start: { start_at: start, end_at: end } } },
        limit: 50, ...(cursor ? { cursor } : {}),
      })
      return { ...page(body), shifts: items(body, "scheduled_shifts").map((row) => shiftView(row, locationId)) }
    },
    async subscriptions(merchantId: string, locationId: string, cursor?: string) {
      const body = await call(merchantId, BUSINESS_SCOPES.subscriptions, "/v2/subscriptions/search", {
        query: { filter: { location_ids: [locationId] } }, limit: 50, ...(cursor ? { cursor } : {}),
      })
      return { ...page(body), subscriptions: scoped(items(body, "subscriptions"), locationId, (row) => ({
        id: required(str(row.id)), location_id: locationId, plan_variation_id: str(row.plan_variation_id),
        version: num(row.version), status: str(row.status), start_date: str(row.start_date), charged_through_date: str(row.charged_through_date),
      })) }
    },
    async invoices(merchantId: string, locationId: string, cursor?: string) {
      const query = new URLSearchParams({ location_id: locationId, limit: "50" })
      if (cursor) query.set("cursor", cursor)
      const body = await call(merchantId, BUSINESS_SCOPES.invoices, "/v2/invoices?" + query)
      return { ...page(body), invoices: scoped(items(body, "invoices"), locationId, (row) => ({
        id: required(str(row.id)), version: num(row.version), location_id: locationId, order_id: str(row.order_id),
        invoice_number: str(row.invoice_number), status: str(row.status),
      })) }
    },
    async loyaltyProgram(merchantId: string, locationId: string) {
      const body = await call(merchantId, BUSINESS_SCOPES.loyalty, "/v2/loyalty/programs/main")
      const program = body.program
      if (!object(program)) throw new SquareApiError(502, "INVALID_RESPONSE")
      if (!hasLocation(program.location_ids, locationId)) return { program: null }
      return { program: { id: required(str(program.id)), status: str(program.status), reward_tiers: items(program, "reward_tiers").map((row) => ({
        id: required(str(row.id)), name: str(row.name), points: num(row.points),
      })) } }
    },
    /** Vendors belong to the merchant, not a location; manager role is mandatory at the route. */
    async vendors(merchantId: string, cursor?: string) {
      const body = await call(merchantId, BUSINESS_SCOPES.vendors, "/v2/vendors/search", { filter: { status: ["ACTIVE", "INACTIVE"] }, ...(cursor ? { cursor } : {}) })
      return { ...page(body), vendors: items(body, "vendors").map((row) => ({
        id: required(str(row.id)), name: str(row.name), status: str(row.status), version: num(row.version),
      })) }
    },
    availability: searchAvailability,
  }
}
