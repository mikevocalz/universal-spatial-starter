import { squarePosProof, verifySquarePosProof } from "../modules/square-pos-payment"
import { createSquareApi, SquareAccessError, SquareApiError, type FetchLike } from "../modules/square-sync/api"
import { toMinorUnits } from "../modules/square-sync/engine"
import { expectedCash, issueMobileCredential, planTenders, POS_PERMISSIONS, PosError, squareKey, squareOrderFor, type PosCartSnapshot } from "../modules/square-sync/pos"
import { squarePosProofKeyFrom } from "../square-pos-proof"
import { createTokenBroker, squareCapabilities, squareSyncApi, squareTokenBroker, squareTokenRouteConfig } from "../square-sync"
import type { SyncDb } from "../modules/square-sync/sql"

// Mocked: no database, no Square. These pin the rules the point of sale and
// the token seam keep before any request leaves Medusa.

const cart = (over: Partial<PosCartSnapshot> = {}): PosCartSnapshot => ({
  id: "cart_1",
  region_id: "reg_1",
  sales_channel_id: "sc_1",
  currency: "USD",
  completed_at: null,
  total: 5000,
  subtotal: 5000,
  tax_total: 0,
  discount_total: 0,
  shipping_total: 0,
  email: null,
  customer_id: null,
  promo_codes: [],
  lines: [{ id: "line_1", variant_id: "var_1", product_title: "Candle", variant_title: "One", sku: "C1", quantity: 2, unit_price: 2500, subtotal: 5000, total: 5000 }],
  ...over,
})

const code = (fn: () => unknown) => {
  try {
    fn()
  } catch (error) {
    return error instanceof PosError ? error.code : "other"
  }
  return "none"
}

describe("tender plans", () => {
  it("takes the whole total with one tender and splits exactly with several", () => {
    expect(planTenders(5000, [{ type: "card", source_id: "s" }]).map((p) => p.amount)).toEqual([5000])
    const split = planTenders(5000, [
      { type: "card", source_id: "s", amount_minor: 3000 },
      { type: "cash", amount_minor: 2000, amount_tendered_minor: 2000 },
    ])
    expect(split.map((p) => [p.type, p.amount])).toEqual([
      ["card", 3000],
      ["cash", 2000],
    ])
  })
  it("refuses amounts that do not add up, missing amounts in a split, short cash and lone-only tenders mixed in", () => {
    expect(code(() => planTenders(5000, [{ type: "card", source_id: "a", amount_minor: 100 }, { type: "card", source_id: "b", amount_minor: 100 }]))).toBe("amount_mismatch")
    expect(code(() => planTenders(5000, [{ type: "card", source_id: "a" }, { type: "card", source_id: "b", amount_minor: 100 }]))).toBe("invalid_input")
    expect(code(() => planTenders(5000, [{ type: "cash", amount_tendered_minor: 4999 }]))).toBe("invalid_input")
    expect(code(() => planTenders(5000, [{ type: "terminal", device_id: "d" }, { type: "card", source_id: "a", amount_minor: 1 }]))).toBe("invalid_input")
    expect(code(() => planTenders(5000, []))).toBe("invalid_input")
    expect(code(() => planTenders(5000, Array.from({ length: 5 }, () => ({ type: "card" as const, source_id: "a", amount_minor: 1000 }))))).toBe("invalid_input")
    expect(code(() => planTenders(5000, [{ type: "card", source_id: "a", amount_minor: 0 }]))).toBe("invalid_input")
  })
})

describe("the Square order for a Medusa cart", () => {
  const sum = (o: ReturnType<typeof squareOrderFor>) =>
    o.line_items.reduce((s, l) => s + Number(l.quantity) * (l.base_price_money?.amount ?? 0), 0) -
    (o.discounts ?? []).reduce((s, d) => s + d.amount_money.amount, 0) +
    (o.service_charges ?? []).reduce((s, c) => s + c.amount_money.amount, 0)

  it("adds up to Medusa's total with discounts, tax and shipping", () => {
    const c = cart({ total: 5000 - 500 + 412 + 1000, discount_total: 500, tax_total: 412, shipping_total: 1000 })
    const order = squareOrderFor(c, "LOC", "chk_1")
    expect(sum(order)).toBe(c.total)
    expect(order.discounts).toEqual([{ uid: "medusa-discount", name: "Discount", type: "FIXED_AMOUNT", amount_money: { amount: 500, currency: "USD" }, scope: "ORDER" }])
    expect(order.service_charges?.map((s) => [s.uid, s.amount_money.amount, s.calculation_phase])).toEqual([
      ["medusa-tax", 412, "SUBTOTAL_PHASE"],
      ["medusa-shipping", 1000, "SUBTOTAL_PHASE"],
    ])
    expect(order.reference_id).toBe("chk_1")
    expect(order.metadata).toEqual({ medusa_cart_id: "cart_1", pos_checkout_id: "chk_1" })
  })
  it("refuses totals that do not add up instead of charging a different amount", () => {
    expect(code(() => squareOrderFor(cart({ total: 4000 }), "LOC", "chk_1"))).toBe("amount_mismatch")
  })
})

describe("registers", () => {
  it("expects float + cash taken + paid in - change - refunds - paid out", () => {
    expect(expectedCash(10_000, { cash_sale: 5000, change_given: 3000, paid_out: 500 })).toBe(11_500)
    expect(expectedCash(0, { cash_sale: 2000, cash_refund: 2000, paid_in: 100 })).toBe(100)
    expect(expectedCash(500, {})).toBe(500)
  })
})

describe("roles", () => {
  it("gives managers everything, cashiers the till and viewers reports only", () => {
    expect(POS_PERMISSIONS.manager).toEqual(expect.arrayContaining(["sell", "refund", "void", "manual_discount", "manage_staff"]))
    expect(POS_PERMISSIONS.cashier).toEqual(["sell", "register_open_close", "cash_movement"])
    expect(POS_PERMISSIONS.viewer).toEqual(["view_reports"])
  })
})

describe("Square idempotency keys", () => {
  it("are stable per operation and within Square's 45-character limit", () => {
    expect(squareKey("chk", "payment", "0")).toBe(squareKey("chk", "payment", "0"))
    expect(squareKey("chk", "payment", "0")).not.toBe(squareKey("chk", "payment", "1"))
    expect(squareKey("x".repeat(500)).length).toBe(40)
  })
})

describe("minor units", () => {
  it("converts Medusa's major units by the currency's minor unit", () => {
    expect(toMinorUnits(34.95, "usd")).toBe(3495)
    expect(toMinorUnits(1200, "JPY")).toBe(1200)
    expect(toMinorUnits(1.234, "KWD")).toBe(1234)
    expect(toMinorUnits(0.1 + 0.2, "USD")).toBe(30)
  })
})

describe("the Square POS payment provider's proof", () => {
  const key = squarePosProofKeyFrom("a-jwt-secret-for-tests")
  const data = { checkout_id: "chk_1", square_payment_ids: ["P1", "P2"], amount_minor: 5000, currency: "USD" }
  it("is derived from JWT_SECRET but is not the JWT secret", () => {
    expect(key).toHaveLength(64)
    expect(key).not.toContain("a-jwt-secret")
    expect(squarePosProofKeyFrom("another")).not.toBe(key)
  })
  it("accepts only the server's own proof over the exact payment ids and amount", () => {
    const proof = squarePosProof(key, data)
    expect(verifySquarePosProof(key, { ...data, proof })).toBe(true)
    expect(verifySquarePosProof(key, { ...data, amount_minor: 1, proof })).toBe(false)
    expect(verifySquarePosProof(key, { ...data, square_payment_ids: ["P1"], proof })).toBe(false)
    expect(verifySquarePosProof(squarePosProofKeyFrom("other"), { ...data, proof })).toBe(false)
    expect(verifySquarePosProof(key, { ...data, proof: "00" })).toBe(false)
    expect(verifySquarePosProof(key, undefined)).toBe(false)
  })
})

describe("capabilities", () => {
  it("turns each capability on only with its scopes, a connection and the server settings", () => {
    const caps = squareCapabilities({ connected: true, granted: ["ORDERS_WRITE", "PAYMENTS_READ", "PAYMENTS_WRITE"], webhookConfigured: false, apiAvailable: true })
    const by = (n: string) => caps.find((c) => c.name === n)!
    expect(by("payments_card")).toMatchObject({ enabled: true, missing_scopes: [], reason: null })
    expect(by("payments_terminal")).toMatchObject({ enabled: false, missing_scopes: ["DEVICES_READ", "DEVICE_CREDENTIAL_MANAGEMENT"], reason: "missing_scopes" })
    expect(by("gift_cards")).toMatchObject({ enabled: false, reason: "missing_scopes" })
    expect(by("webhooks")).toMatchObject({ enabled: false, reason: "not_configured" })
    expect(by("register_sessions")).toMatchObject({ enabled: true })
    const off = squareCapabilities({ connected: false, granted: [], webhookConfigured: true, apiAvailable: true })
    expect(off.every((c) => !c.enabled && c.reason === "not_connected")).toBe(true)
  })
})

describe("the token seam to Payload's Square host", () => {
  const URL_ = "https://auth.example.test/payload-api/square/access-token"
  const SECRET = "s".repeat(40)
  it("is off when unset and refuses half, short or wrong-route settings", () => {
    expect(squareTokenRouteConfig({})).toBeNull()
    expect(() => squareTokenRouteConfig({ SQUARE_ACCESS_TOKEN_URL: URL_ })).toThrow()
    expect(() => squareTokenRouteConfig({ SQUARE_ACCESS_TOKEN_URL: URL_, SQUARE_SERVICE_SECRET: "short" })).toThrow()
    expect(() => squareTokenRouteConfig({ SQUARE_ACCESS_TOKEN_URL: "http://auth.example.test/payload-api/square/access-token", SQUARE_SERVICE_SECRET: SECRET })).toThrow()
    expect(() => squareTokenRouteConfig({ SQUARE_ACCESS_TOKEN_URL: "https://auth.example.test/other", SQUARE_SERVICE_SECRET: SECRET })).toThrow()
    expect(squareTokenRouteConfig({ SQUARE_ACCESS_TOKEN_URL: URL_, SQUARE_SERVICE_SECRET: SECRET })).toEqual({ url: URL_, secret: SECRET })
  })
  it("refuses a secret reused from the refresh scheduler or the sync webhook", () => {
    expect(() => squareTokenRouteConfig({ SQUARE_ACCESS_TOKEN_URL: URL_, SQUARE_SERVICE_SECRET: SECRET, SQUARE_REFRESH_SECRET: SECRET })).toThrow(/differ/)
    expect(() => squareTokenRouteConfig({ SQUARE_ACCESS_TOKEN_URL: URL_, SQUARE_SERVICE_SECRET: SECRET, SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY: ` ${SECRET} ` })).toThrow(/differ/)
    expect(squareTokenRouteConfig({ SQUARE_ACCESS_TOKEN_URL: URL_, SQUARE_SERVICE_SECRET: SECRET, SQUARE_REFRESH_SECRET: "r".repeat(40) })).toEqual({ url: URL_, secret: SECRET })
  })
  it("makes no Square client and no token call when the route is unconfigured", () => {
    const saved = { url: process.env.SQUARE_ACCESS_TOKEN_URL, secret: process.env.SQUARE_SERVICE_SECRET }
    delete process.env.SQUARE_ACCESS_TOKEN_URL
    delete process.env.SQUARE_SERVICE_SECRET
    try {
      const container = { hasRegistration: () => false, resolve: () => { throw new Error("nothing is resolved") } }
      expect(squareTokenBroker(container as never)).toBeNull()
      expect(squareSyncApi(container as never)).toBeNull()
    } finally {
      if (saved.url !== undefined) process.env.SQUARE_ACCESS_TOKEN_URL = saved.url
      if (saved.secret !== undefined) process.env.SQUARE_SERVICE_SECRET = saved.secret
    }
  })

  const db = (organization: string | null): SyncDb => ({
    query: async <R,>() => (organization ? [{ organization_id: organization }] : []) as R[],
    tx: async (fn) => fn(db(organization)),
  })
  const reply = (status: number, body: unknown) => {
    const seen: { url: string; body: unknown; auth: string }[] = []
    const fetch: FetchLike = async (url, init) => {
      seen.push({ url, body: JSON.parse(init.body!), auth: init.headers.authorization! })
      return { ok: status < 300, status, json: async () => body }
    }
    return { seen, fetch }
  }

  it("asks for the binding's organization, the expected merchant and the call's scopes, and caches briefly", async () => {
    const expiresAt = new Date(Date.now() + 86_400_000).toISOString()
    const { seen, fetch } = reply(200, { accessToken: "tok", merchantId: "M1", scopes: ["ITEMS_READ"], expiresAt })
    let now = 1_000_000
    const broker = createTokenBroker(db("org_a"), { url: URL_, secret: SECRET }, fetch, () => now)
    expect(await broker.token("M1", ["ITEMS_READ", "ITEMS_READ"])).toBe("tok")
    expect(await broker.token("M1", ["ITEMS_READ"])).toBe("tok")
    expect(seen).toHaveLength(1)
    expect(seen[0]).toEqual({ url: URL_, body: { organizationId: "org_a", merchantId: "M1", scopes: ["ITEMS_READ"] }, auth: `Bearer ${SECRET}` })
    now += 6 * 60_000
    await broker.token("M1", ["ITEMS_READ"])
    expect(seen).toHaveLength(2)
  })
  it("refuses a token for another merchant, a missing binding and a missing scope", async () => {
    const expiresAt = new Date(Date.now() + 86_400_000).toISOString()
    const other = createTokenBroker(db("org_a"), { url: URL_, secret: SECRET }, reply(200, { accessToken: "tok", merchantId: "M2", scopes: [], expiresAt }).fetch)
    await expect(other.token("M1", [])).rejects.toBeInstanceOf(SquareAccessError)
    const none = createTokenBroker(db(null), { url: URL_, secret: SECRET }, reply(200, {}).fetch)
    await expect(none.token("M1", [])).rejects.toMatchObject({ reason: "not_connected" })
    const denied = createTokenBroker(db("org_a"), { url: URL_, secret: SECRET }, reply(403, {}).fetch)
    await expect(denied.token("M1", ["PAYMENTS_WRITE"])).rejects.toMatchObject({ reason: "missing_permission" })
    // A 403 with no scopes asked means the merchant is not (or no longer) the organization's.
    await expect(denied.token("M1", [])).rejects.toMatchObject({ reason: "not_connected" })
  })
  it("treats a refused bearer or a malformed answer as unavailable and caches no failure", async () => {
    const expiresAt = new Date(Date.now() + 86_400_000).toISOString()
    let status = 401
    let body: unknown = {}
    const fetch: FetchLike = async () => ({ ok: status < 300, status, json: async () => body })
    const broker = createTokenBroker(db("org_a"), { url: URL_, secret: SECRET }, fetch)
    await expect(broker.token("M1", ["ITEMS_READ"])).rejects.toMatchObject({ reason: "unavailable" })
    status = 200
    body = { accessToken: 42, merchantId: "M1", scopes: [], expiresAt }
    await expect(broker.token("M1", ["ITEMS_READ"])).rejects.toMatchObject({ reason: "unavailable" })
    body = { accessToken: "tok", merchantId: "M1", scopes: ["ITEMS_READ"], expiresAt }
    expect(await broker.token("M1", ["ITEMS_READ"])).toBe("tok")
    expect(await broker.grantedScopes("M1")).toEqual(["ITEMS_READ"])
  })
})

describe("the Mobile Payments SDK credential", () => {
  const URL_ = "https://auth.example.test/payload-api/square/access-token"
  const SECRET = "s".repeat(40)
  const expiresAt = new Date(Date.now() + 86_400_000).toISOString()
  // Answers staffAt's lookup, the open-session lookup and the audit insert by their SQL.
  function posDb(role: string | null, location: boolean, sessionOpen: boolean) {
    const audits: unknown[][] = []
    const db: SyncDb = {
      query: async <R,>(sql: string, params: unknown[] = []) => {
        if (sql.includes("FROM square_location_map")) {
          return (location ? [{ binding_id: "b1", organization_id: "org_a", merchant_id: "M1", stock_location_id: "sl", region_id: null, sales_channel_id: null, role }] : []) as R[]
        }
        if (sql.includes("FROM square_register_session")) return (sessionOpen ? [{ id: "sqreg_1" }] : []) as R[]
        if (sql.includes("INSERT INTO square_audit_event")) audits.push(params)
        return [] as R[]
      },
      tx: async (fn) => fn(db),
    }
    return { db, audits }
  }
  const broker = () => {
    const asked: string[] = []
    return { asked, deviceToken: async (merchantId: string) => { asked.push(merchantId); return { accessToken: "device-tok", expiresAt } } }
  }
  const refusal = async (run: Promise<unknown>) => run.then(() => "none", (error) => (error instanceof PosError ? error.code : "other"))

  it("refuses viewers, staff of other organizations, unknown locations and a closed register before asking for a token", async () => {
    for (const [role, location, open, expected] of [["viewer", true, true, "forbidden"], [null, true, true, "not_found"], ["manager", false, true, "not_found"], ["cashier", true, false, "register_closed"], ["manager", true, false, "register_closed"]] as const) {
      const b = broker()
      expect(await refusal(issueMobileCredential(posDb(role, location, open).db, b, "u1", "L1"))).toBe(expected)
      expect(b.asked).toEqual([])
    }
  })
  it("passes the token through for a cashier or manager with a register open, and audits without it", async () => {
    for (const role of ["cashier", "manager"]) {
      const { db, audits } = posDb(role, true, true)
      const b = broker()
      expect(await issueMobileCredential(db, b, "u1", "L1")).toEqual({ access_token: "device-tok", location_id: "L1", expires_at: expiresAt })
      expect(b.asked).toEqual(["M1"])
      expect(audits).toHaveLength(1)
      expect(JSON.stringify(audits)).not.toContain("device-tok")
    }
  })
  it("asks Payload's device-token route for the binding's organization and merchant, never caches, and maps refusals", async () => {
    const seen: { url: string; body: unknown }[] = []
    let status = 200
    let body: unknown = { accessToken: "device-tok", merchantId: "M1", expiresAt }
    const fetch: FetchLike = async (url, init) => {
      seen.push({ url, body: JSON.parse(init.body!) })
      return { ok: status < 300, status, json: async () => body }
    }
    const db: SyncDb = { query: async <R,>() => [{ organization_id: "org_a" }] as R[], tx: async (fn) => fn(db) }
    const b = createTokenBroker(db, { url: URL_, secret: SECRET }, fetch)
    expect(await b.deviceToken("M1")).toEqual({ accessToken: "device-tok", expiresAt })
    expect(await b.deviceToken("M1")).toEqual({ accessToken: "device-tok", expiresAt })
    expect(seen).toEqual([0, 1].map(() => ({ url: "https://auth.example.test/payload-api/square/device-token", body: { organizationId: "org_a", merchantId: "M1" } })))
    status = 403
    await expect(b.deviceToken("M1")).rejects.toMatchObject({ reason: "missing_permission" })
    status = 200
    body = { accessToken: "device-tok", merchantId: "M2", expiresAt }
    await expect(b.deviceToken("M1")).rejects.toMatchObject({ reason: "unavailable" })
    body = { accessToken: "device-tok", merchantId: "M1", expiresAt: new Date(Date.now() - 1000).toISOString() }
    await expect(b.deviceToken("M1")).rejects.toMatchObject({ reason: "unavailable" })
  })
})

describe("Square API client for the point of sale", () => {
  it("asks for the scopes each call needs and keeps a declined payment from the error", async () => {
    const scopes: string[][] = []
    const fetch: FetchLike = async () => ({
      ok: false,
      status: 400,
      json: async () => ({ errors: [{ code: "GENERIC_DECLINE", category: "PAYMENT_METHOD_ERROR", detail: "card detail" }], payment: { id: "P1", status: "FAILED" } }),
    })
    const api = createSquareApi({ getAccessToken: async (_m, s) => (scopes.push([...s]), "t"), fetch })
    const error = await api
      .createPayment("M", { idempotency_key: "k", source_id: "cnon:card-nonce-declined", amount_money: { amount: 1, currency: "USD" }, order_id: "O", location_id: "L", autocomplete: false })
      .catch((e: unknown) => e)
    expect(error).toBeInstanceOf(SquareApiError)
    expect(error).toMatchObject({ status: 400, code: "GENERIC_DECLINE", category: "PAYMENT_METHOD_ERROR", payment: { id: "P1", status: "FAILED" } })
    expect((error as Error).message).not.toContain("card detail")
    await api.payOrder("M", "O", "k", ["P1"]).catch(() => undefined)
    expect(scopes).toEqual([["PAYMENTS_WRITE"], ["ORDERS_WRITE", "PAYMENTS_WRITE"]])
  })
  it("asks for DEVICE_CREDENTIAL_MANAGEMENT to list Terminal device codes and DEVICES_READ to list devices", async () => {
    const scopes: string[][] = []
    const fetch: FetchLike = async () => ({ ok: true, status: 200, json: async () => ({}) })
    const api = createSquareApi({ getAccessToken: async (_m, s) => (scopes.push([...s]), "t"), fetch })
    await api.listDeviceCodes("M", "L")
    await api.listDevices("M", "L")
    expect(scopes).toEqual([["DEVICE_CREDENTIAL_MANAGEMENT"], ["DEVICES_READ"]])
  })
})
