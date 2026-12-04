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
function segments(value: unknown) {
  if (!Array.isArray(value) || !value.every(object)) throw new SquareApiError(502, "INVALID_RESPONSE")
  return value.map((row) => ({
    team_member_id: required(str(row.team_member_id)),
    service_variation_id: required(str(row.service_variation_id)),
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

/** Fixed Sandbox origin and endpoint allowlist; no raw proxy or browser tokens.
 * The caller must resolve the merchant and location from an authorized binding.
 * Read-only: POST availability is a search, not a booking mutation.
 */
export function createSquareBusinessApi(options: { getAccessToken: SquareTokenSource; fetch?: FetchLike }) {
  const doFetch: FetchLike = options.fetch ?? (async (url, init) => {
    const response = await fetch(url, init)
    return { ok: response.ok, status: response.status, json: () => response.json() }
  })
  async function call(merchantId: string, scopes: readonly string[], path: string, body?: unknown): Promise<JsonRecord> {
    const token = await options.getAccessToken(merchantId, scopes)
    const response = await doFetch(SQUARE_SANDBOX_BASE + path, {
      method: body === undefined ? "GET" : "POST",
      headers: { authorization: "Bearer " + token, "square-version": SQUARE_API_VERSION, "content-type": "application/json", accept: "application/json" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      redirect: "error", signal: AbortSignal.timeout(15_000),
    })
    if (!response.ok) throw new SquareApiError(response.status, "BUSINESS_REQUEST_FAILED")
    const json = await response.json()
    if (!object(json) || (Array.isArray(json.errors) && json.errors.length)) throw new SquareApiError(502, "INVALID_RESPONSE")
    return json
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
    async availability(merchantId: string, input: AppointmentSearch) {
      range(input.start, input.end)
      const filter = {
        location_id: input.locationId, start_at_range: { start_at: input.start, end_at: input.end },
        segment_filters: [{ service_variation_id: input.serviceVariationId, ...(input.teamMemberIds?.length ? { team_member_id_filter: { any: input.teamMemberIds } } : {}) }],
      }
      const body = await call(merchantId, BUSINESS_SCOPES.appointments, "/v2/bookings/availability/search", { query: { filter } })
      return { availabilities: scoped(items(body, "availabilities"), input.locationId, (row) => ({
        start_at: required(str(row.start_at)), location_id: input.locationId, appointment_segments: segments(row.appointment_segments),
      })) }
    },
  }
}
