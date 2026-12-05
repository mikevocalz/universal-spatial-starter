import { readBookingCalendarPreviewSource, readScopedBookingCalendarSnapshot } from "../modules/square-sync/booking-calendar-readback"
import type { SyncDb } from "../modules/square-sync/sql"
import { squareSyncDb, squareTokenBroker } from "../square-sync"

jest.mock("../square-sync", () => ({ squareSyncDb: jest.fn(), squareTokenBroker: jest.fn() }))

const scope = { environment: "sandbox", bindingId: "binding", merchantId: "merchant", locationId: "location" } as const
const input = { enabled: true, scope, actorId: "manager", eventId: "event-id" }
const booking = { id: "from-signed-inbox", location_id: "location", version: 4, status: "ACCEPTED" }
const hint = { merchant_id: "merchant", location_id: "location", event_id: "event-id", type: "booking.updated",
  created_at: "2026-12-05T12:00:00Z", data: { type: "booking", object: { booking } } }
const reply = { ...booking, version: 5, customer_id: "sensitive", customer_note: "never retain", seller_note: "also private",
  start_at: "2026-12-06T12:00:00Z", appointment_segments: [{ duration_minutes: 30, team_member_id: "private-staff" }] }

function fixture(result: unknown = { booking: reply }) {
  const query = jest.fn().mockResolvedValue([{ payload: hint }])
  const db: SyncDb = { query, tx: async () => { throw new Error("Unexpected transaction") } }
  const getAccessToken = jest.fn(async (_merchant: string, _scopes: readonly string[]) => "test-seller-token")
  const fetch = jest.fn(async (_url: string, _init: RequestInit) => Response.json(result))
  return { db, query, fetch, getAccessToken }
}

test("returns before DB or provider when disabled or scope is invalid", async () => {
  const ctx = fixture()
  await expect(readScopedBookingCalendarSnapshot(ctx.db, { ...input, enabled: false }, ctx)).resolves.toBeNull()
  await expect(readScopedBookingCalendarSnapshot(ctx.db, { ...input, eventId: "../unknown" }, ctx)).resolves.toBeNull()
  expect(ctx.query).not.toHaveBeenCalled()
  expect(ctx.getAccessToken).not.toHaveBeenCalled()
})

test("only the authorized intake row can select a booking", async () => {
  const ctx = fixture()
  for (const rows of [[], [{ payload: { ...hint, merchant_id: "wrong-merchant" } }],
    [{ payload: { ...hint, location_id: "wrong-location" } }], [{ payload: { ...hint, event_id: "wrong-event" } }]]) {
    ctx.query.mockResolvedValueOnce(rows)
    await expect(readScopedBookingCalendarSnapshot(ctx.db, input, ctx)).resolves.toBeNull()
  }
  expect(ctx.query).toHaveBeenCalledWith(expect.stringContaining("s.role = 'manager'"), ["event-id", "binding", "merchant", "location", "manager"])
  expect(ctx.getAccessToken).not.toHaveBeenCalled()
})

test("reads solely the signed booking at the pinned Sandbox URL with exact scopes, then rechecks authorization", async () => {
  const ctx = fixture()
  const result = await readScopedBookingCalendarSnapshot(ctx.db, input, ctx)
  expect(result).toEqual({
    hint: { scope, bookingId: "from-signed-inbox", version: 4, status: "ACCEPTED" },
    snapshot: { scope, bookingId: "from-signed-inbox", version: 5, status: "ACCEPTED", providerCustomerId: "sensitive",
      startAt: "2026-12-06T12:00:00Z", segments: [{ durationMinutes: 30 }] },
  })
  expect(ctx.query).toHaveBeenCalledTimes(2)
  expect(ctx.getAccessToken).toHaveBeenCalledWith("merchant", ["APPOINTMENTS_READ", "APPOINTMENTS_ALL_READ"])
  const [url, init] = ctx.fetch.mock.calls[0]!
  expect(url).toBe("https://connect.squareupsandbox.com/v2/bookings/from-signed-inbox")
  expect(init).toMatchObject({ method: "GET", redirect: "error", headers: { "square-version": "2026-11-18", authorization: "Bearer test-seller-token" } })
  expect(init).not.toHaveProperty("body")
  expect(JSON.stringify(result)).not.toContain("test-seller-token")
})

test("rejects wrong booking, location, or explicit merchant, stale readbacks and equal-version conflicts", async () => {
  const mismatch = [
    [{ booking: { ...reply, id: "wrong" } }, "BOOKING_MISMATCH"],
    [{ booking: { ...reply, location_id: "wrong" } }, "BOOKING_NOT_FOUND"],
    [{ booking: { ...reply, merchant_id: "wrong" } }, "BOOKING_NOT_FOUND"],
    [{ merchant_id: "wrong", booking: reply }, "BOOKING_NOT_FOUND"],
    [{ booking: { ...reply, version: 3 } }, "BOOKING_READBACK_STALE"],
    [{ booking: { ...reply, version: 4, status: "PENDING" } }, "BOOKING_READBACK_CONFLICT"],
  ] as const
  for (const [result, code] of mismatch) {
    const ctx = fixture(result)
    await expect(readScopedBookingCalendarSnapshot(ctx.db, input, ctx)).rejects.toMatchObject({ code })
    expect(ctx.fetch).toHaveBeenCalledTimes(1)
  }
})

test("drops the fetched record when authorization is revoked during lookup", async () => {
  const ctx = fixture()
  ctx.query.mockResolvedValueOnce([{ payload: hint }]).mockResolvedValueOnce([])
  await expect(readScopedBookingCalendarSnapshot(ctx.db, input, ctx)).resolves.toBeNull()
  expect(ctx.fetch).toHaveBeenCalledTimes(1)
})

test("requires one valid timed segment for active records and sheds schedule detail for a cancellation", async () => {
  const bad = fixture({ booking: { ...reply, appointment_segments: [{ duration_minutes: 20 }, { duration_minutes: 20 }] } })
  await expect(readScopedBookingCalendarSnapshot(bad.db, input, bad)).rejects.toMatchObject({ code: "INVALID_BOOKING_SCHEDULE" })
  const cancelled = fixture({ booking: { ...reply, status: "CANCELLED_BY_SELLER" } })
  const result = await readScopedBookingCalendarSnapshot(cancelled.db, input, cancelled)
  expect(result?.snapshot).toEqual({ scope, bookingId: "from-signed-inbox", version: 5, status: "CANCELLED_BY_SELLER", providerCustomerId: "sensitive" })
})

test("the off-by-default production shell never loads the broker before authorization", async () => {
  const previous = process.env.SQUARE_SANDBOX_BOOKING_CALENDAR_PREVIEW
  const ctx = fixture()
  ctx.query.mockResolvedValue([])
  const container = {} as Parameters<typeof readBookingCalendarPreviewSource>[0]
  jest.mocked(squareSyncDb).mockReturnValue(ctx.db)
  try {
    delete process.env.SQUARE_SANDBOX_BOOKING_CALENDAR_PREVIEW
    await expect(readBookingCalendarPreviewSource(container, input)).resolves.toBeNull()
    expect(squareSyncDb).not.toHaveBeenCalled()
    process.env.SQUARE_SANDBOX_BOOKING_CALENDAR_PREVIEW = "1"
    await expect(readBookingCalendarPreviewSource(container, input)).resolves.toBeNull()
    expect(squareTokenBroker).not.toHaveBeenCalled()
  } finally {
    if (previous === undefined) delete process.env.SQUARE_SANDBOX_BOOKING_CALENDAR_PREVIEW
    else process.env.SQUARE_SANDBOX_BOOKING_CALENDAR_PREVIEW = previous
  }
})


test("the opted-in shell uses the existing server token broker after loading the authorized hint", async () => {
  const previous = process.env.SQUARE_SANDBOX_BOOKING_CALENDAR_PREVIEW
  const ctx = fixture()
  const container = {} as Parameters<typeof readBookingCalendarPreviewSource>[0]
  const broker: NonNullable<ReturnType<typeof squareTokenBroker>> = {
    token: ctx.getAccessToken,
    grantedScopes: async () => { throw new Error("Unexpected unscoped grant") },
    deviceToken: async () => { throw new Error("Unexpected device token") },
  }
  jest.mocked(squareSyncDb).mockReturnValue(ctx.db)
  jest.mocked(squareTokenBroker).mockReturnValue(broker)
  const fake = jest.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ booking: reply }))
  try {
    process.env.SQUARE_SANDBOX_BOOKING_CALENDAR_PREVIEW = "1"
    await expect(readBookingCalendarPreviewSource(container, input)).resolves.toMatchObject({ snapshot: { version: 5 } })
    expect(squareTokenBroker).toHaveBeenCalledWith(container)
    expect(ctx.getAccessToken).toHaveBeenCalledWith("merchant", ["APPOINTMENTS_READ", "APPOINTMENTS_ALL_READ"])
    expect(fake).toHaveBeenCalledTimes(1)
  } finally {
    fake.mockRestore()
    jest.clearAllMocks()
    if (previous === undefined) delete process.env.SQUARE_SANDBOX_BOOKING_CALENDAR_PREVIEW
    else process.env.SQUARE_SANDBOX_BOOKING_CALENDAR_PREVIEW = previous
  }
})
