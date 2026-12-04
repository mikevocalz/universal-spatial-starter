import { createSquareApi, type FetchLike } from "../modules/square-sync/api"
import { parseSquareWebhook, readSyncEvent } from "../modules/square-sync/events"
import { squareCapabilities } from "../square-sync"

// Mocked: no database and no Square. Terminal webhook parsing, the Square
// calls for pairing codes and Interac refunds (path, body and permission), and
// the Terminal capability's permissions.

const envelope = (type: string, object: Record<string, unknown>) =>
  JSON.stringify({ merchant_id: "MERCHANT_A", type, event_id: "evt-1", created_at: "2026-12-04T10:00:00Z", data: { type: "checkout", id: "TC1", object } })

describe("Terminal webhooks", () => {
  const checkout = { id: "TC1", status: "COMPLETED", payment_ids: ["PAY1"], amount_money: { amount: 111, currency: "USD" }, updated_at: "2026-12-04T10:00:00Z" }

  it("reads terminal.checkout.* and terminal.refund.* into their kinds", () => {
    const read = (type: string, object: Record<string, unknown>) => readSyncEvent(parseSquareWebhook(envelope(type, object))!)
    expect(read("terminal.checkout.updated", { checkout })).toEqual({ kind: "terminal_checkout", checkout: { id: "TC1", status: "COMPLETED", updated_at: "2026-12-04T10:00:00Z" } })
    expect(read("terminal.checkout.created", { checkout: { ...checkout, status: "PENDING" } }).kind).toBe("terminal_checkout")
    expect(read("terminal.refund.updated", { refund: { id: "TR1", status: "CANCELED", updated_at: "2026-12-04T10:00:00Z" } })).toEqual({
      kind: "terminal_refund",
      refund: { id: "TR1", status: "CANCELED", updated_at: "2026-12-04T10:00:00Z" },
    })
    expect(read("terminal.action.updated", {}).kind).toBe("unsupported")
  })

  it("rejects a malformed Terminal event before it is stored", () => {
    expect(parseSquareWebhook(envelope("terminal.checkout.updated", { checkout: { ...checkout, status: "PAID" } }))).toBeNull()
    expect(parseSquareWebhook(envelope("terminal.checkout.updated", {}))).toBeNull()
    expect(parseSquareWebhook(envelope("terminal.refund.updated", { refund: { id: "TR1", status: "COMPLETED" } }))).toBeNull()
  })
})

describe("Square client: pairing codes and Interac refunds", () => {
  type Call = { url: string; method: string; body?: string; scopes: readonly string[] }
  function recorder(json: unknown) {
    const calls: Call[] = []
    let scopes: readonly string[] = []
    const fetch: FetchLike = async (url, init) => {
      calls.push({ url, method: init.method, body: init.body, scopes })
      return { ok: true, status: 200, json: async () => json }
    }
    const api = createSquareApi({
      getAccessToken: async (_merchant, needed) => {
        scopes = needed
        return "sandbox-token"
      },
      fetch,
    })
    return { calls, api }
  }

  it("lists devices and pairing codes with their distinct Square permissions", async () => {
    const { calls, api } = recorder({ devices: [], device_codes: [] })
    await api.listDevices("M", "L/1")
    await api.listDeviceCodes("M", "L/1")
    expect(calls.map((c) => [c.method, c.url, c.scopes])).toEqual([
      ["GET", "https://connect.squareupsandbox.com/v2/devices?location_id=L%2F1", ["DEVICES_READ"]],
      ["GET", "https://connect.squareupsandbox.com/v2/devices/codes?location_id=L%2F1&product_type=TERMINAL_API", ["DEVICE_CREDENTIAL_MANAGEMENT"]],
    ])
  })

  it("creates a Terminal API device code with DEVICE_CREDENTIAL_MANAGEMENT", async () => {
    const { calls, api } = recorder({ device_code: { id: "DC1", code: "EMXBKP", status: "UNPAIRED", location_id: "L1" } })
    const code = await api.createDeviceCode("M", "key-1", { name: "Counter", location_id: "L1" })
    expect(code).toMatchObject({ id: "DC1", code: "EMXBKP" })
    expect(calls[0]).toMatchObject({ url: "https://connect.squareupsandbox.com/v2/devices/codes", method: "POST", scopes: ["DEVICE_CREDENTIAL_MANAGEMENT"] })
    expect(JSON.parse(calls[0]!.body!)).toEqual({ idempotency_key: "key-1", device_code: { name: "Counter", location_id: "L1", product_type: "TERMINAL_API" } })
  })

  it("creates, reads and cancels a Terminal refund", async () => {
    const { calls, api } = recorder({ refund: { id: "TR/1", status: "PENDING", payment_id: "PAY1" } })
    await api.createTerminalRefund("M", "key-2", { payment_id: "PAY1", amount_money: { amount: 500, currency: "CAD" }, device_id: "DEV1", reason: "Chipped" })
    await api.getTerminalRefund("M", "TR/1")
    await api.cancelTerminalRefund("M", "TR/1")
    expect(calls.map((c) => [c.method, c.url, c.scopes])).toEqual([
      ["POST", "https://connect.squareupsandbox.com/v2/terminals/refunds", ["PAYMENTS_WRITE"]],
      ["GET", "https://connect.squareupsandbox.com/v2/terminals/refunds/TR%2F1", ["PAYMENTS_READ"]],
      ["POST", "https://connect.squareupsandbox.com/v2/terminals/refunds/TR%2F1/cancel", ["PAYMENTS_WRITE"]],
    ])
    expect(JSON.parse(calls[0]!.body!)).toEqual({
      idempotency_key: "key-2",
      refund: { payment_id: "PAY1", amount_money: { amount: 500, currency: "CAD" }, device_id: "DEV1", reason: "Chipped" },
    })
  })
})

describe("Terminal capability", () => {
  it("needs DEVICE_CREDENTIAL_MANAGEMENT on top of the payment permissions", () => {
    const base = { connected: true, webhookConfigured: true, apiAvailable: true }
    const terminal = (granted: string[]) => squareCapabilities({ ...base, granted }).find((c) => c.name === "payments_terminal")!
    const payments = ["ORDERS_WRITE", "PAYMENTS_READ", "PAYMENTS_WRITE", "DEVICES_READ"]
    expect(terminal(payments)).toMatchObject({ enabled: false, reason: "missing_scopes", missing_scopes: ["DEVICE_CREDENTIAL_MANAGEMENT"] })
    expect(terminal([...payments, "DEVICE_CREDENTIAL_MANAGEMENT"]).enabled).toBe(true)
  })
})
