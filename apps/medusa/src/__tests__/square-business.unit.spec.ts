import { businessScopeReport, createSquareBusinessApi } from "../modules/square-sync/business-api"
import { SquareApiError, type FetchLike } from "../modules/square-sync/api"

const start = "2026-12-04T15:00:00Z", end = "2026-12-05T15:00:00Z"
const segment = { team_member_id: "staff", service_variation_id: "service", service_variation_version: 1, duration_minutes: 30 }
function fixture(payload: unknown, status = 200) {
  const getAccessToken = jest.fn(async (_merchant: string, _scopes: readonly string[]) => "sandbox-secret")
  const fetcher: FetchLike = jest.fn(async (_url, _init) => ({ ok: status === 200, status, json: async () => payload }))
  return { getAccessToken, fetcher, api: createSquareBusinessApi({ getAccessToken, fetch: fetcher }) }
}

test("only granted scopes are reported, not invented readiness", () => {
  const report = businessScopeReport(["APPOINTMENTS_READ"])
  expect(report.find((row) => row.capability === "appointments")).toEqual({ capability: "appointments", missing_scopes: ["APPOINTMENTS_ALL_READ"], permission_granted: false })
})
test("live availability calls fixed Sandbox endpoint and strips extra fields", async () => {
  const { api, fetcher, getAccessToken } = fixture({ availabilities: [{ location_id: "location", start_at: start, appointment_segments: [segment], customer_note: "private" }] })
  const result = await api.availability("merchant", { locationId: "location", start, end, serviceVariationId: "service", teamMemberIds: ["staff"] })
  expect(result).toEqual({ availabilities: [{ location_id: "location", start_at: start, appointment_segments: [segment] }] })
  expect(getAccessToken).toHaveBeenCalledWith("merchant", ["APPOINTMENTS_READ", "APPOINTMENTS_ALL_READ"])
  expect(fetcher).toHaveBeenCalledWith("https://connect.squareupsandbox.com/v2/bookings/availability/search", expect.objectContaining({
    method: "POST", redirect: "error", body: JSON.stringify({ query: { filter: { location_id: "location", start_at_range: { start_at: start, end_at: end }, segment_filters: [{ service_variation_id: "service", team_member_id_filter: { any: ["staff"] } }] } } }),
  }))
  expect(JSON.stringify(result)).not.toContain("sandbox-secret")
})
test("appointment location mismatch and provider failures fail closed", async () => {
  const { api } = fixture({ bookings: [{ location_id: "foreign" }] })
  await expect(api.appointments("merchant", "location", start, end)).rejects.toMatchObject({ code: "LOCATION_MISMATCH" })
  await expect(fixture({}, 403).api.bookableStaff("merchant", "location")).rejects.toBeInstanceOf(SquareApiError)
})
test("appointments keep a segment without a service variation as nullable (Square marks it optional)", async () => {
  // https://developer.squareup.com/reference/square/objects/AppointmentSegment: only team_member_id is required.
  const { team_member_id, service_variation_version, duration_minutes } = segment
  const booking = { id: "booking", version: 2, start_at: start, status: "ACCEPTED", location_id: "location", appointment_segments: [{ team_member_id, service_variation_version, duration_minutes }] }
  await expect(fixture({ bookings: [booking] }).api.appointments("merchant", "location", start, end)).resolves.toEqual({
    cursor: null,
    appointments: [{ ...booking, appointment_segments: [{ team_member_id, service_variation_id: null, service_variation_version, duration_minutes }] }],
  })
  const blank = { ...booking, appointment_segments: [{ ...segment, service_variation_id: "" }] }
  await expect(fixture({ bookings: [blank] }).api.appointments("merchant", "location", start, end)).resolves.toMatchObject({
    appointments: [{ appointment_segments: [{ service_variation_id: null }] }],
  })
  const unassigned = { ...booking, appointment_segments: [{ service_variation_id: "service", service_variation_version, duration_minutes }] }
  await expect(fixture({ bookings: [unassigned] }).api.appointments("merchant", "location", start, end)).rejects.toMatchObject({ code: "INVALID_RESPONSE" })
})
test("pagination is preserved and encoded; invalid dates never call the provider", async () => {
  const { api, fetcher } = fixture({ bookings: [], cursor: "next" })
  await expect(api.appointments("merchant", "location", start, end, "a&b")).resolves.toEqual({ appointments: [], cursor: "next" })
  expect(fetcher).toHaveBeenCalledWith(expect.stringContaining("cursor=a%26b"), expect.anything())
  await expect(api.appointments("merchant", "location", end, start)).rejects.toMatchObject({ code: "INVALID_DATE_RANGE" })
  expect(fetcher).toHaveBeenCalledTimes(1)
})
test("booking profile cannot cross a merchant boundary", async () => {
  await expect(fixture({ business_booking_profile: { seller_id: "foreign", booking_enabled: true } }).api.bookingSettings("merchant")).rejects.toMatchObject({ code: "MERCHANT_MISMATCH" })
})

test("bookable services require both item and variation location visibility", async () => {
  const variation = { id: "variation", version: 42, present_at_all_locations: true, item_variation_data: { available_for_booking: true, service_duration: 1800000, name: "Classic" } }
  const item = { id: "service", present_at_all_locations: true, item_data: { name: "Haircut", product_type: "APPOINTMENTS_SERVICE", variations: [variation, { ...variation, id: "foreign", absent_at_location_ids: ["location"] }] } }
  const { api, fetcher } = fixture({ items: [item, { ...item, id: "hidden", present_at_all_locations: false, present_at_location_ids: ["foreign"] }] })
  await expect(api.bookableServices("merchant", "location")).resolves.toEqual({ cursor: null, services: [{ item_id: "service", service_variation_id: "variation", service_variation_version: 42, name: "Haircut", variation_name: "Classic", duration_ms: 1800000 }] })
  expect(fetcher).toHaveBeenCalledWith(expect.stringContaining("/v2/catalog/search-catalog-items"), expect.objectContaining({ method: "POST" }))
})
test("team and published shift discovery exclude private details and foreign locations", async () => {
  const member = { id: "staff", given_name: "Sam", family_name: "Example", status: "ACTIVE", assigned_locations: { assignment_type: "EXPLICIT_LOCATIONS", location_ids: ["location"] }, email_address: "private@example.test" }
  await expect(fixture({ team_members: [member] }).api.teamMembers("merchant", "location")).resolves.toEqual({ cursor: null, team: [{ id: "staff", given_name: "Sam", family_name: "Example", status: "ACTIVE" }] })
  await expect(fixture({ team_members: [member] }).api.teamMembers("merchant", "foreign")).rejects.toMatchObject({ code: "LOCATION_MISMATCH" })
  const shift = { id: "shift", version: 2, published_shift_details: { location_id: "location", team_member_id: "staff", job_id: "job", start_at: start, end_at: end, notes: "private" }, draft_shift_details: { location_id: "foreign" } }
  await expect(fixture({ scheduled_shifts: [shift] }).api.publishedShifts("merchant", "location", start, end)).resolves.toEqual({ cursor: null, shifts: [{ id: "shift", version: 2, location_id: "location", team_member_id: "staff", job_id: "job", start_at: start, end_at: end }] })
})
test("subscription and invoice reads redact payment credentials and private recipients", async () => {
  const { api } = fixture({ subscriptions: [{ id: "sub", location_id: "location", status: "ACTIVE", card_id: "private" }], cursor: "next" })
  const result = await api.subscriptions("merchant", "location")
  expect(result.cursor).toBe("next")
  expect(result.subscriptions[0]?.status).toBe("ACTIVE")
  expect(JSON.stringify(result)).not.toContain("private")
  await expect(fixture({ invoices: [{ id: "invoice", location_id: "foreign" }] }).api.invoices("merchant", "location")).rejects.toMatchObject({ code: "LOCATION_MISMATCH" })
})
test("loyalty only returns program for selected location, vendors return merchant summary", async () => {
  const program = { id: "program", status: "ACTIVE", location_ids: ["location"], reward_tiers: [{ id: "tier", points: 10, name: "Reward" }] }
  await expect(fixture({ program }).api.loyaltyProgram("merchant", "foreign")).resolves.toEqual({ program: null })
  await expect(fixture({ program }).api.loyaltyProgram("merchant", "location")).resolves.toEqual({ program: { id: "program", status: "ACTIVE", reward_tiers: [{ id: "tier", points: 10, name: "Reward" }] } })
  await expect(fixture({ vendors: [{ id: "vendor", name: "Supplier", status: "ACTIVE", version: 1, contacts: [{ email_address: "private" }] }] }).api.vendors("merchant")).resolves.toEqual({ cursor: null, vendors: [{ id: "vendor", name: "Supplier", status: "ACTIVE", version: 1 }] })
})
