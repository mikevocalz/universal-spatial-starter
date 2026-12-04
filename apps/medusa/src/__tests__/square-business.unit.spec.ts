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
