import { POST } from "../api/admin/square-business/reschedule-appointment/route"
import { squareSyncDb, squareTokenBroker } from "../square-sync"

jest.mock("../square-sync", () => ({ squareSyncDb: jest.fn(), squareTokenBroker: jest.fn() }))

const originalFlag = process.env.SQUARE_SANDBOX_APPOINTMENT_RESCHEDULE
const day = 24 * 60 * 60_000
const startAt = new Date(Date.now() + 2 * day).toISOString()
const body = { location_id: "store", booking_id: "booking", booking_version: 7, start_at: startAt.replace(/Z$/, "+00:00") }
const staff = {
  binding_id: "binding", organization_id: "organization", merchant_id: "merchant", stock_location_id: "stock",
  region_id: "region", sales_channel_id: "channel", role: "manager",
}
const segment = { team_member_id: "staff", service_variation_id: "service", service_variation_version: 3, duration_minutes: 30 }
const booking = {
  id: "booking", location_id: "store", status: "ACCEPTED", version: 7,
  start_at: new Date(Date.now() + day).toISOString(), appointment_segments: [segment],
  customer_id: "private", customer_note: "private",
}
const result = { ...booking, start_at: startAt, version: 8 }
const slot = { start_at: startAt, location_id: "store", appointment_segments: [segment] }
const token = jest.fn(async (_merchant: string, _scopes: readonly string[]) => "test-provider-token")

function fixture(response: Response[] = [Response.json({ booking }), Response.json({ availabilities: [slot] }), Response.json({ booking: result })]) {
  const fetcher = jest.spyOn(globalThis, "fetch")
  response.forEach((item) => fetcher.mockResolvedValueOnce(item))
  fetcher.mockRejectedValue(new Error("Unexpected provider call"))
  const query = jest.fn().mockResolvedValue([staff])
  const db: ReturnType<typeof squareSyncDb> = {
    query,
    tx: async () => { throw new Error("Unexpected database transaction") },
  }
  const broker: ReturnType<typeof squareTokenBroker> = {
    token,
    grantedScopes: async () => { throw new Error("Unexpected unscoped token lookup") },
    deviceToken: async () => { throw new Error("Unexpected device token request") },
  }
  jest.mocked(squareSyncDb).mockReturnValue(db)
  jest.mocked(squareTokenBroker).mockReturnValue(broker)
  return { fetcher, query }
}

async function request(input: unknown = body, signIn = true) {
  const req = { body: input, scope: {}, ...(signIn ? { auth_context: { actor_id: "admin" } } : {}) }
  const res = { setHeader: jest.fn(), headersSent: false, status: jest.fn(), json: jest.fn() }
  res.status.mockReturnValue(res)
  await POST(req as unknown as Parameters<typeof POST>[0], res as unknown as Parameters<typeof POST>[1])
  expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store")
  return res
}

beforeEach(() => {
  jest.clearAllMocks()
  process.env.SQUARE_SANDBOX_APPOINTMENT_RESCHEDULE = "1"
})
afterEach(() => {
  jest.restoreAllMocks()
  if (originalFlag === undefined) delete process.env.SQUARE_SANDBOX_APPOINTMENT_RESCHEDULE
  else process.env.SQUARE_SANDBOX_APPOINTMENT_RESCHEDULE = originalFlag
})

test("reschedules to exact same-location staff/service availability and only writes the time and version", async () => {
  const { fetcher, query } = fixture()
  const res = await request()
  expect(query).toHaveBeenCalledWith(expect.stringContaining("square_location_map"), ["store", "admin"])
  expect(token.mock.calls).toEqual([
    ["merchant", ["APPOINTMENTS_READ", "APPOINTMENTS_ALL_READ"]],
    ["merchant", ["APPOINTMENTS_READ", "APPOINTMENTS_ALL_READ"]],
    ["merchant", ["APPOINTMENTS_WRITE", "APPOINTMENTS_ALL_WRITE"]],
  ])
  expect(fetcher.mock.calls.map(([url, options]) => [url, options?.method])).toEqual([
    ["https://connect.squareupsandbox.com/v2/bookings/booking", "GET"],
    ["https://connect.squareupsandbox.com/v2/bookings/availability/search", "POST"],
    ["https://connect.squareupsandbox.com/v2/bookings/booking", "PUT"],
  ])
  expect(JSON.parse(String(fetcher.mock.calls[1]?.[1]?.body))).toMatchObject({ query: { filter: {
    location_id: "store", segment_filters: [{ service_variation_id: "service", team_member_id_filter: { any: ["staff"] } }],
  } } })
  expect(JSON.parse(String(fetcher.mock.calls[2]?.[1]?.body))).toEqual({
    idempotency_key: expect.stringMatching(/^[a-f0-9]{64}$/),
    booking: { version: 7, start_at: startAt },
  })
  expect(res.json).toHaveBeenCalledWith({
    appointment: { id: "booking", location_id: "store", status: "ACCEPTED", version: 8, start_at: startAt, appointment_segments: [segment] },
    changed: true,
  })
})

test("requires opt-in authentication, mapped manager access and a future time", async () => {
  const { fetcher, query } = fixture()
  delete process.env.SQUARE_SANDBOX_APPOINTMENT_RESCHEDULE
  expect((await request()).status).toHaveBeenCalledWith(404)
  process.env.SQUARE_SANDBOX_APPOINTMENT_RESCHEDULE = "1"
  expect((await request(body, false)).status).toHaveBeenCalledWith(403)
  expect((await request({ ...body, start_at: "no timezone" })).status).toHaveBeenCalledWith(400)
  query.mockResolvedValueOnce([{ ...staff, role: "cashier" }]).mockResolvedValueOnce([])
  expect((await request()).status).toHaveBeenCalledWith(403)
  expect((await request()).status).toHaveBeenCalledWith(404)
  expect((await request({ ...body, start_at: new Date(Date.now() - day).toISOString() })).status).toHaveBeenCalledWith(400)
  expect(token).not.toHaveBeenCalled()
  expect(fetcher).not.toHaveBeenCalled()
})

test.each<[typeof booking, number]>([
  [{ ...booking, id: "wrong-booking" }, 503],
  [{ ...booking, location_id: "wrong-location" }, 404],
  [{ ...booking, version: 8 }, 409],
  [{ ...booking, appointment_segments: [segment, segment] }, 409],
  [{ ...booking, status: "CANCELLED_BY_SELLER" }, 409],
])("does not mutate an unverified, stale, or unsupported appointment (%j)", async (record, status) => {
  const { fetcher } = fixture([Response.json({ booking: record })])
  expect((await request()).status).toHaveBeenCalledWith(status)
  expect(fetcher).toHaveBeenCalledTimes(1)
})

test("an appointment without a service variation is unsupported and never searched or written", async () => {
  const { team_member_id, service_variation_version, duration_minutes } = segment
  const record = { ...booking, appointment_segments: [{ team_member_id, service_variation_version, duration_minutes }] }
  const { fetcher } = fixture([Response.json({ booking: record })])
  const res = await request()
  expect(res.status).toHaveBeenCalledWith(409)
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ code: "conflict" }))
  expect(fetcher).toHaveBeenCalledTimes(1)
})

test("a different staff member or location cannot satisfy availability", async () => {
  const availability = (row: typeof slot) => Response.json({ availabilities: [row] })
  const { fetcher } = fixture([
    Response.json({ booking }), availability({ ...slot, appointment_segments: [{ ...segment, team_member_id: "different" }] }),
    Response.json({ booking }), availability({ ...slot, location_id: "wrong-location" }),
  ])
  expect((await request()).status).toHaveBeenCalledWith(409)
  expect((await request()).status).toHaveBeenCalledWith(503)
  expect(fetcher.mock.calls.some(([, options]) => options?.method === "PUT")).toBe(false)
})

test("an already-moved appointment is a read-only replay", async () => {
  const { fetcher } = fixture([Response.json({ booking: result })])
  expect((await request()).json).toHaveBeenCalledWith(expect.objectContaining({ changed: false }))
  expect(fetcher).toHaveBeenCalledTimes(1)
})

test("retries the same write key and requires confirmation of the target time and version", async () => {
  const { fetcher } = fixture([
    Response.json({ booking }), Response.json({ availabilities: [slot] }), Response.json({}, { status: 503 }),
    Response.json({ booking }), Response.json({ availabilities: [slot] }), Response.json({ booking: { ...result, version: 7 } }),
  ])
  expect((await request()).status).toHaveBeenCalledWith(503)
  expect((await request()).status).toHaveBeenCalledWith(503)
  expect(fetcher.mock.calls[2]?.[1]?.body).toEqual(fetcher.mock.calls[5]?.[1]?.body)
})
