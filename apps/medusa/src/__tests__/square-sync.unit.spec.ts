import { readFileSync } from "node:fs"
import { join } from "node:path"

import { createSquareApi, SCOPES, SQUARE_API_VERSION, SQUARE_POS_SCOPES, SQUARE_SYNC_SCOPES, SquareApiError, type FetchLike } from "../modules/square-sync/api"
import { classifyOrder, emailHash, stockQuantity } from "../modules/square-sync/engine"
import { parseSquareWebhook, readSyncEvent } from "../modules/square-sync/events"
import { signSquarePayload, verifySquareSignature } from "../modules/square-sync/signature"
import { toKnexBindings } from "../modules/square-sync/sql"
import { squareSyncWebhookConfig } from "../square-sync"

const URL_ = "https://commerce.example.test/hooks/square-sync"
const KEY = "test-signature-key"

const envelope = (type: string, object: Record<string, unknown>, eventId = "evt-1") => ({
  merchant_id: "MERCHANT_A",
  type,
  event_id: eventId,
  created_at: "2026-12-01T10:00:00Z",
  data: { type: type.split(".")[0], id: "obj-1", object },
})

describe("Square webhook signature", () => {
  const body = Buffer.from(JSON.stringify(envelope("order.created", {})))
  it("accepts the exact bytes signed for the exact subscription URL", () => {
    expect(verifySquareSignature(signSquarePayload(body, URL_, KEY), body, URL_, KEY)).toBe(true)
  })
  it("refuses a changed body, another URL, another key and malformed headers", () => {
    const signature = signSquarePayload(body, URL_, KEY)
    expect(verifySquareSignature(signature, Buffer.concat([body, Buffer.from(" ")]), URL_, KEY)).toBe(false)
    expect(verifySquareSignature(signature, body, `${URL_}/`, KEY)).toBe(false)
    expect(verifySquareSignature(signature, body, URL_, "other")).toBe(false)
    expect(verifySquareSignature(null, body, URL_, KEY)).toBe(false)
    expect(verifySquareSignature("not-base64", body, URL_, KEY)).toBe(false)
    expect(verifySquareSignature(signature, body, URL_, "")).toBe(false)
  })
})

describe("Square webhook payloads", () => {
  const count = { catalog_object_id: "VAR1", state: "IN_STOCK", location_id: "LOC1", quantity: "4", calculated_at: "2026-12-01T10:00:00Z" }
  const payment = { id: "PAY1", order_id: "ORD1", amount_money: { amount: 1250, currency: "USD" }, status: "COMPLETED", updated_at: "2026-12-01T10:00:00Z" }

  it("reads each supported event kind", () => {
    const read = (type: string, object: Record<string, unknown>) => readSyncEvent(parseSquareWebhook(JSON.stringify(envelope(type, object)))!)
    expect(read("inventory.count.updated", { inventory_counts: [count] })).toEqual({ kind: "inventory_counts", counts: [count] })
    expect(read("order.updated", { order_updated: { order_id: "ORD1", version: 3, state: "OPEN" } }).kind).toBe("order")
    expect(read("payment.updated", { payment }).kind).toBe("payment")
    expect(read("refund.created", { refund: { id: "R1", payment_id: "PAY1", amount_money: { amount: 100, currency: "USD" }, status: "PENDING", updated_at: "2026-12-01T10:00:00Z" } }).kind).toBe("refund")
    expect(read("customer.deleted", { customer: { id: "C1" } })).toEqual({ kind: "customer", customer: { id: "C1" }, deleted: true })
    expect(read("catalog.version.updated", {}).kind).toBe("catalog_changed")
    expect(read("labor.shift.created", {}).kind).toBe("unsupported")
  })

  it("rejects malformed bodies and malformed supported events before they are stored", () => {
    expect(parseSquareWebhook("{")).toBeNull()
    expect(parseSquareWebhook(JSON.stringify({ type: "order.created" }))).toBeNull()
    expect(parseSquareWebhook(JSON.stringify(envelope("payment.created", { payment: { ...payment, amount_money: { amount: -1, currency: "USD" } } })))).toBeNull()
    expect(parseSquareWebhook(JSON.stringify(envelope("payment.created", { payment: { ...payment, amount_money: { amount: 1.5, currency: "USD" } } })))).toBeNull()
    expect(parseSquareWebhook(JSON.stringify(envelope("inventory.count.updated", { inventory_counts: [{ ...count, quantity: "lots" }] })))).toBeNull()
    expect(parseSquareWebhook(JSON.stringify(envelope("inventory.count.updated", { inventory_counts: [] })))).toBeNull()
    expect(parseSquareWebhook(JSON.stringify({ ...envelope("order.created", {}), created_at: "yesterday" }))).toBeNull()
  })
})

describe("inventory and reconciliation rules", () => {
  it("applies only whole, non-negative Square quantities", () => {
    expect(stockQuantity("0")).toBe(0)
    expect(stockQuantity("12")).toBe(12)
    expect(stockQuantity("1.5")).toBeNull()
    expect(stockQuantity("-2")).toBeNull()
    expect(stockQuantity("99999999999999999999")).toBeNull()
  })

  it("classifies an order from its completed payments and refunds", () => {
    expect(classifyOrder(1000, 1000, 0)).toBe("balanced")
    expect(classifyOrder(1000, 0, 0)).toBe("unpaid")
    expect(classifyOrder(0, 0, 0)).toBe("balanced")
    expect(classifyOrder(1000, 600, 0)).toBe("partially_paid")
    expect(classifyOrder(1000, 2000, 0)).toBe("overpaid")
    expect(classifyOrder(1000, 1000, 400)).toBe("partially_refunded")
    expect(classifyOrder(1000, 1000, 1000)).toBe("refunded")
    expect(classifyOrder(1000, 1000, 1200)).toBe("over_refunded")
    expect(classifyOrder(null, 500, 0)).toBe("total_unknown")
  })

  it("hashes customer emails case- and space-insensitively", () => {
    expect(emailHash(" Ada@Example.test ")).toBe(emailHash("ada@example.test"))
    expect(emailHash("ada@example.test")).toMatch(/^[0-9a-f]{64}$/)
  })
})

describe("SQL parameters on knex", () => {
  it("rewrites $n in order, including a repeated parameter", () => {
    expect(toKnexBindings("select $2, $1, $2", ["a", "b"])).toEqual({ sql: "select ?, ?, ?", bindings: ["b", "a", "b"] })
  })
  it("refuses a literal question mark and a missing parameter", () => {
    expect(() => toKnexBindings("select '?'", [])).toThrow()
    expect(() => toKnexBindings("select $2", ["a"])).toThrow()
  })
})

describe("Square API client", () => {
  type Call = { url: string; method: string; headers: Record<string, string>; body?: string }
  const recorder = (status = 200, json: unknown = {}) => {
    const calls: Call[] = []
    const fetch: FetchLike = async (url, init) => {
      calls.push({ url, method: init.method, headers: init.headers, body: init.body })
      return { ok: status < 300, status, json: async () => json }
    }
    return { calls, fetch }
  }

  it("only talks to the Sandbox", () => {
    expect(() => createSquareApi({ baseUrl: "https://connect.squareup.com", getAccessToken: async () => "t" })).toThrow(/Sandbox/)
  })

  it("sends the merchant's token, the pinned API version and Square's idempotency key", async () => {
    const { calls, fetch } = recorder()
    const tokens: string[] = []
    const api = createSquareApi({ getAccessToken: async (merchant) => (tokens.push(merchant), "sandbox-token"), fetch })
    await api.batchChangeInventory("MERCHANT_A", "key-1", [
      { catalog_object_id: "VAR1", location_id: "LOC1", quantity: "2", occurred_at: "2026-12-01T10:00:00.000Z", from_state: "IN_STOCK", to_state: "SOLD" },
    ])
    expect(tokens).toEqual(["MERCHANT_A"])
    expect(calls[0]!.url).toBe("https://connect.squareupsandbox.com/v2/inventory/changes/batch-create")
    expect(calls[0]!.headers.authorization).toBe("Bearer sandbox-token")
    expect(calls[0]!.headers["square-version"]).toBe(SQUARE_API_VERSION)
    const body = JSON.parse(calls[0]!.body!)
    expect(body.idempotency_key).toBe("key-1")
    expect(body.changes[0]).toMatchObject({ type: "ADJUSTMENT", adjustment: { catalog_object_id: "VAR1", from_state: "IN_STOCK", to_state: "SOLD", from_location_id: "LOC1", to_location_id: "LOC1" } })
    // Retired at API version 2026-07-15: sending it fails with API_VERSION_INCOMPATIBLE.
    expect(body.changes[0].adjustment).not.toHaveProperty("location_id")
  })

  it("pages the catalog with Square's cursor", async () => {
    const { calls, fetch } = recorder(200, { objects: [{ id: "V", version: 1 }], cursor: "next page" })
    const api = createSquareApi({ getAccessToken: async () => "t", fetch })
    const page = await api.listCatalogVariations("M", "abc/=")
    expect(page).toEqual({ objects: [{ id: "V", version: 1 }], cursor: "next page" })
    expect(calls[0]!.url).toBe("https://connect.squareupsandbox.com/v2/catalog/list?types=ITEM_VARIATION&cursor=abc%2F%3D")
  })

  it("reports a provider error by status and code, never its body", async () => {
    const { fetch } = recorder(401, { errors: [{ code: "UNAUTHORIZED", detail: "merchant secret detail" }] })
    const api = createSquareApi({ getAccessToken: async () => "t", fetch })
    const error = await api.listCustomers("M").catch((e: unknown) => e)
    expect(error).toBeInstanceOf(SquareApiError)
    expect((error as Error).message).toBe("Square API request failed (401 UNAUTHORIZED)")
    expect((error as Error).message).not.toContain("secret")
  })
})

describe("sync webhook settings", () => {
  it("is closed when unset and refuses half or insecure settings", () => {
    expect(squareSyncWebhookConfig({})).toBeNull()
    expect(() => squareSyncWebhookConfig({ SQUARE_SYNC_WEBHOOK_URL: URL_ })).toThrow()
    expect(() => squareSyncWebhookConfig({ SQUARE_SYNC_WEBHOOK_URL: "http://x.test/hooks", SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY: KEY })).toThrow()
    expect(squareSyncWebhookConfig({ SQUARE_SYNC_WEBHOOK_URL: URL_, SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY: KEY })).toEqual({ notificationUrl: URL_, signatureKey: KEY })
  })
})

describe("Square scopes the merchant grant needs", () => {
  const root = join(__dirname, "..", "..", "..", "..")
  it("covers every scope a Square call asks for, once", () => {
    const asked = new Set(Object.values(SCOPES).flat())
    const listed = [...SQUARE_SYNC_SCOPES, ...SQUARE_POS_SCOPES]
    expect(new Set(listed).size).toBe(listed.length)
    expect([...asked].sort()).toEqual([...listed].sort())
  })
  it("is the list .env.example and the Sandbox runbook give the Square host", () => {
    const env = readFileSync(join(root, ".env.example"), "utf8")
    const runbook = readFileSync(join(root, "docs/evidence/MEDUSA-COMPLETE-SQUARE-POS-SYNC/SANDBOX-RUNBOOK.md"), "utf8")
    for (const text of [env, runbook]) {
      expect(text).toContain(SQUARE_SYNC_SCOPES.join(","))
      expect(text).toContain(SQUARE_POS_SCOPES.join(","))
    }
  })
})


it("reads a live merchant catalog while refusing Square writes before token access", async () => {
  const getAccessToken = jest.fn(async () => "fixture")
  const fetch = jest.fn(async () => ({ ok: true, status: 200, json: async () => ({ objects: [] }) }))
  const api = createSquareApi({ liveCatalog: true, getAccessToken, fetch })
  await api.listCatalogObjects("merchant", ["ITEM"])
  expect(fetch).toHaveBeenCalledWith("https://connect.squareup.com/v2/catalog/list?types=ITEM", expect.objectContaining({ method: "GET" }))
  await expect(api.batchUpsertCatalog("merchant", "key", [])).rejects.toThrow()
  await expect(api.listCustomers("merchant")).rejects.toThrow()
  expect(getAccessToken).toHaveBeenCalledTimes(1)
})
