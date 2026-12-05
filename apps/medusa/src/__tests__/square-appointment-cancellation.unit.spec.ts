import { POST } from "../api/admin/square-business/cancel-appointment/route"
import { squareSyncDb, squareTokenBroker } from "../square-sync"

jest.mock("../square-sync", () => ({ squareSyncDb: jest.fn(), squareTokenBroker: jest.fn() }))

const config = process.env.SQUARE_SANDBOX_APPOINTMENT_CANCELLATION
const body = { location_id: "store", booking_id: "booking", booking_version: 7 }
const staff = {
  binding_id: "binding", organization_id: "organization", merchant_id: "merchant", stock_location_id: "stock",
  region_id: "region", sales_channel_id: "channel", role: "manager",
}
const booking = { id: "booking", location_id: "store", status: "ACCEPTED", version: 7, customer_id: "private", customer_note: "private" }
const result = { ...booking, status: "CANCELLED_BY_SELLER", version: 8 }
const token = jest.fn(async (_merchant: string, _scopes: readonly string[]) => "test-provider-token")

function fixture(response = [Response.json({ booking }), Response.json({ booking: result })]) {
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
  process.env.SQUARE_SANDBOX_APPOINTMENT_CANCELLATION = "1"
})
afterEach(() => {
  jest.restoreAllMocks()
  if (config === undefined) delete process.env.SQUARE_SANDBOX_APPOINTMENT_CANCELLATION
  else process.env.SQUARE_SANDBOX_APPOINTMENT_CANCELLATION = config
})

test("actual admin handler maps the manager location and cancels the exact version without leaking provider details", async () => {
  const { fetcher, query } = fixture()
  const res = await request()
  expect(query).toHaveBeenCalledWith(expect.stringContaining("square_location_map"), ["store", "admin"])
  expect(token.mock.calls).toEqual([
    ["merchant", ["APPOINTMENTS_READ", "APPOINTMENTS_ALL_READ"]],
    ["merchant", ["APPOINTMENTS_WRITE", "APPOINTMENTS_ALL_WRITE"]],
  ])
  expect(fetcher.mock.calls[0]).toEqual([
    "https://connect.squareupsandbox.com/v2/bookings/booking",
    expect.objectContaining({ method: "GET", redirect: "error" }),
  ])
  const [url, options] = fetcher.mock.calls[1]!
  expect(url).toBe("https://connect.squareupsandbox.com/v2/bookings/booking/cancel")
  expect(options).toEqual(expect.objectContaining({ method: "POST", redirect: "error" }))
  expect(JSON.parse(String(options?.body))).toEqual({ booking_version: 7, idempotency_key: expect.stringMatching(/^[a-f0-9]{64}$/) })
  expect(res.json).toHaveBeenCalledWith({ appointment: { id: "booking", location_id: "store", status: "CANCELLED_BY_SELLER", version: 8 }, changed: true })
})

test("disabled, signed-out, and malformed requests never resolve a location or call the provider", async () => {
  const { fetcher, query } = fixture()
  delete process.env.SQUARE_SANDBOX_APPOINTMENT_CANCELLATION
  expect((await request()).status).toHaveBeenCalledWith(404)
  process.env.SQUARE_SANDBOX_APPOINTMENT_CANCELLATION = "1"
  expect((await request(body, false)).status).toHaveBeenCalledWith(403)
  expect((await request({ ...body, booking_id: "../wrong" })).status).toHaveBeenCalledWith(400)
  expect(query).not.toHaveBeenCalled()
  expect(token).not.toHaveBeenCalled()
  expect(fetcher).not.toHaveBeenCalled()
})

test("cashiers and unmanaged locations cannot reach the provider", async () => {
  const { fetcher, query } = fixture()
  query.mockResolvedValueOnce([{ ...staff, role: "cashier" }]).mockResolvedValueOnce([])
  expect((await request()).status).toHaveBeenCalledWith(403)
  expect((await request()).status).toHaveBeenCalledWith(404)
  expect(token).not.toHaveBeenCalled()
  expect(fetcher).not.toHaveBeenCalled()
})

test.each<[typeof booking, number]>([
  [{ ...booking, location_id: "elsewhere" }, 404],
  [{ ...booking, id: "another" }, 503],
  [{ ...booking, version: 8 }, 409],
  [{ ...booking, status: "NO_SHOW" }, 409],
])("rejects unauthorized or stale provider records before posting (%j)", async (record, status) => {
  const { fetcher } = fixture([Response.json({ booking: record })])
  expect((await request()).status).toHaveBeenCalledWith(status)
  expect(fetcher).toHaveBeenCalledTimes(1)
})

test("a cancelled record is replay-safe without another provider write", async () => {
  const { fetcher } = fixture([Response.json({ booking: result })])
  const res = await request()
  expect(res.json).toHaveBeenCalledWith({ appointment: { id: "booking", location_id: "store", status: "CANCELLED_BY_SELLER", version: 8 }, changed: false })
  expect(fetcher).toHaveBeenCalledTimes(1)
})

test("the exact same version produces the same idempotency key on retry", async () => {
  const { fetcher } = fixture([
    Response.json({ booking }), Response.json({}, { status: 503 }),
    Response.json({ booking }), Response.json({ booking: result }),
  ])
  expect((await request()).status).toHaveBeenCalledWith(503)
  const retry = await request()
  expect(retry.json).toHaveBeenCalledWith(expect.objectContaining({ changed: true }))
  expect(fetcher.mock.calls[1]?.[1]?.body).toEqual(fetcher.mock.calls[3]?.[1]?.body)
})

test("does not report a successful cancellation without an advanced cancelled booking version", async () => {
  const { fetcher } = fixture([Response.json({ booking }), Response.json({ booking: { ...result, version: 7 } })])
  const res = await request()
  expect(res.status).toHaveBeenCalledWith(503)
  expect(res.json).not.toHaveBeenCalledWith(expect.objectContaining({ changed: true }))
  expect(fetcher).toHaveBeenCalledTimes(2)
})
