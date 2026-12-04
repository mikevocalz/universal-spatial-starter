import { createHmac } from "node:crypto"

import { deliveryFulfillmentProviders } from "../fulfillment-providers"
import { deliveryQuoteSecret, providerAvailability, uberDirectConfig } from "../modules/delivery-providers/config"
import { DeliveryProviderError } from "../modules/delivery-providers/errors"
import { courierFit } from "../modules/delivery-providers/manifest"
import { outboxDeliveryNotifier } from "../modules/delivery-providers/notifications"
import { majorToMinor, minorToMajor, signQuote, verifyQuote, type QuoteClaims } from "../modules/delivery-providers/quote-token"
import { cancelDisclosure, decideTransition, uberStatusToState } from "../modules/delivery-providers/tracking"
import { createUberDirectClient, uberAccessTokenSource } from "../modules/delivery-providers/uber-direct"
import { parseUberEvent, verifyUberSignature } from "../modules/delivery-providers/webhook"
import UberDirectFulfillmentService from "../modules/uber-direct-fulfillment/service"

const address = { street_address: ["1 Test St"], city: "New York", state: "NY", zip_code: "10001", country: "US" }
const uberEnv = {
  UBER_DIRECT_CLIENT_ID: "test-client",
  UBER_DIRECT_CLIENT_SECRET: "test-secret",
  UBER_DIRECT_CUSTOMER_ID: "test-customer",
  UBER_DIRECT_WEBHOOK_SIGNING_KEY: "test-signing-key",
  UBER_DIRECT_MODE: "test",
}

const delivery = { id: "del_1", status: "pending", fee: 1000, currency: "usd", tracking_url: "https://track.example/del_1", live_mode: false, courier: null }
const createInput = {
  quoteId: "dqt_1",
  idempotencyKey: "ddsp_1",
  pickup: { name: "Store", address, phone: "+12125550100" },
  dropoff: { name: "Ada Guest", address, phone: "+12125550101" },
  manifestItems: [{ name: "Lamp", quantity: 1, size: "small" as const }],
}

function client(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  return createUberDirectClient({ customerId: "test-customer", getAccessToken: async () => "token", request: async (url, init) => handler(String(url), init) })
}

describe("provider gating", () => {
  it("offers nothing without credentials and refuses a partial or non-test configuration", () => {
    expect(uberDirectConfig({})).toBeUndefined()
    expect(() => uberDirectConfig({ UBER_DIRECT_CLIENT_ID: "x" })).toThrow("partly configured")
    expect(() => uberDirectConfig({ ...uberEnv, UBER_DIRECT_MODE: "live" })).toThrow("UBER_DIRECT_MODE=test")
    expect(() => uberDirectConfig({ ...uberEnv, UBER_DIRECT_MODE: undefined })).toThrow("UBER_DIRECT_MODE=test")
    expect(uberDirectConfig(uberEnv)?.mode).toBe("test")
  })

  it("lets only the local test suite point the client at another host", () => {
    const override = { ...uberEnv, UBER_DIRECT_API_BASE_URL: "http://127.0.0.1:9" }
    expect(() => uberDirectConfig({ ...override, NODE_ENV: "production" })).toThrow("local test suite only")
    expect(() => uberDirectConfig({ ...override, NODE_ENV: "test", DATABASE_URL: "postgres://u@db.neon.tech/x" })).toThrow("local test suite only")
    expect(uberDirectConfig({ ...override, NODE_ENV: "test" })?.apiBaseUrl).toBe("http://127.0.0.1:9")
  })

  it("always keeps Medusa's manual provider and adds couriers only when configured", () => {
    expect(deliveryFulfillmentProviders({}).map((p) => p.id)).toEqual(["manual"])
    expect(deliveryFulfillmentProviders({ ...uberEnv, DELIVERY_OWN_DRIVER_ENABLED: "true" }).map((p) => p.id)).toEqual(["manual", "uber-direct", "own-driver"])
  })

  it("reports missing setting names and never their values", () => {
    const [uber] = providerAvailability({ UBER_DIRECT_CLIENT_ID: "secret-looking-value" })
    expect(uber).toEqual({ provider: "uber-direct", enabled: false, mode: "off", missing: ["UBER_DIRECT_CLIENT_SECRET", "UBER_DIRECT_CUSTOMER_ID", "UBER_DIRECT_WEBHOOK_SIGNING_KEY"] })
    expect(JSON.stringify(providerAvailability(uberEnv))).not.toContain("test-secret")
  })

  it("derives a quote key that is not the JWT secret", () => {
    expect(deliveryQuoteSecret({ JWT_SECRET: "jwt" })).not.toBe("jwt")
    expect(deliveryQuoteSecret({ JWT_SECRET: "jwt", DELIVERY_QUOTE_SECRET: "explicit" })).toBe("explicit")
  })
})

describe("Uber Direct client", () => {
  it("books with the idempotency key and a Robo Courier test specification", async () => {
    let body: Record<string, unknown> = {}
    const c = client((url, init) => {
      expect(url).toBe("https://api.uber.com/v1/customers/test-customer/deliveries")
      body = JSON.parse(String(init?.body))
      return Response.json(delivery)
    })
    expect(await c.createDelivery(createInput)).toMatchObject({ id: "del_1", status: "pending", feeMinor: 1000, currency: "USD", courierAssigned: false })
    expect(body).toMatchObject({ quote_id: "dqt_1", idempotency_key: "ddsp_1", test_specifications: { robo_courier_specification: { mode: "auto" } } })
    expect(JSON.parse(String(body.dropoff_address))).toEqual(address)
  })

  it("classifies a lost answer as ambiguous and a clear refusal as rejected", async () => {
    const cases: [() => Response | Promise<Response>, string][] = [
      [() => Promise.reject(new TypeError("fetch failed")), "ambiguous"],
      [() => new Response("upstream", { status: 502 }), "ambiguous"],
      [() => Response.json({ code: "request_timeout" }, { status: 408 }), "ambiguous"],
      [() => new Response("not json", { status: 200 }), "ambiguous"],
      [() => Response.json({ code: "invalid_params" }, { status: 400 }), "rejected"],
      [() => Response.json({ code: "rate_limited" }, { status: 429 }), "rejected"],
    ]
    for (const [respond, kind] of cases) {
      await expect(client(respond).createDelivery(createInput)).rejects.toMatchObject({ kind })
    }
  })

  it("refuses any live-mode delivery", async () => {
    await expect(client(() => Response.json({ ...delivery, live_mode: true })).createDelivery(createInput)).rejects.toMatchObject({ kind: "live_mode_refused" })
    await expect(client(() => Response.json({ ...delivery, live_mode: undefined })).getDelivery("del_1")).rejects.toMatchObject({ kind: "live_mode_refused" })
    await expect(
      client(() => Response.json({ id: "q", fee: 1, currency: "usd", expires: "2026-12-04T12:00:00Z", live_mode: true })).quote({ pickup: address, dropoff: address }),
    ).rejects.toMatchObject({ kind: "live_mode_refused" })
  })

  it("reports a cancel Uber will not do as not_cancellable", async () => {
    const c = client((url) => {
      expect(url).toBe("https://api.uber.com/v1/customers/test-customer/deliveries/del_1/cancel")
      return Response.json({ code: "noncancelable_delivery" }, { status: 400 })
    })
    await expect(c.cancelDelivery("del_1")).rejects.toMatchObject({ kind: "not_cancellable" })
  })

  it("never treats an unanswered quote as ambiguous: quoting creates nothing", async () => {
    await expect(client(() => new Response("", { status: 503 })).quote({ pickup: address, dropoff: address })).rejects.toMatchObject({ kind: "rejected" })
  })

  it("fetches one client-credentials token and reuses it until it nears expiry", async () => {
    let calls = 0
    let now = 0
    const source = uberAccessTokenSource({
      clientId: "id",
      clientSecret: "secret",
      now: () => now,
      request: async (url, init) => {
        calls += 1
        expect(String(url)).toBe("https://auth.uber.com/oauth/v2/token")
        expect(String(init?.body)).toContain("scope=eats.deliveries")
        return Response.json({ access_token: `t${calls}`, expires_in: 3600 })
      },
    })
    expect(await Promise.all([source(), source()])).toEqual(["t1", "t1"])
    now = 3540 * 1000 + 1
    expect(await source()).toBe("t2")
    expect(calls).toBe(2)
  })
})

describe("signed quotes", () => {
  const now = new Date("2026-12-04T12:00:00Z")
  const claims: QuoteClaims = { id: "dquo_1", provider: "uber-direct", quoteId: "dqt_1", cartId: "cart_1", amountMinor: 1299, currency: "USD", expiresAt: "2026-12-04T12:15:00.000Z", locationId: "sloc_1" }
  const token = signQuote(claims, "k")

  it("round-trips and rejects tampering, another key, another cart, another currency and expiry", () => {
    expect(verifyQuote(token, "k", { cartId: "cart_1", currency: "usd", now })).toEqual({ ok: true, claims })
    const [payload, mac] = token.split(".")
    const forged = Buffer.from(JSON.stringify({ ...claims, amountMinor: 1 })).toString("base64url") + "." + mac
    expect(verifyQuote(forged, "k", { now })).toEqual({ ok: false, reason: "signature" })
    expect(verifyQuote(`${payload}.${mac}`, "other", { now })).toEqual({ ok: false, reason: "signature" })
    expect(verifyQuote(token, "k", { cartId: "cart_2", now })).toEqual({ ok: false, reason: "cart" })
    expect(verifyQuote(token, "k", { currency: "eur", now })).toEqual({ ok: false, reason: "currency" })
    expect(verifyQuote(token, "k", { now: new Date("2026-12-04T12:15:00Z") })).toEqual({ ok: false, reason: "expired" })
    expect(verifyQuote("x", "k", { now })).toEqual({ ok: false, reason: "malformed" })
  })

  it("compares expiry as instants whatever the offset", () => {
    const offset = signQuote({ ...claims, expiresAt: "2026-12-04T07:05:00-05:00" }, "k")
    expect(verifyQuote(offset, "k", { now }).ok).toBe(true)
    expect(verifyQuote(offset, "k", { now: new Date("2026-12-04T12:05:00Z") }).ok).toBe(false)
  })

  it("converts minor units by each currency's exponent", () => {
    expect(minorToMajor(1299, "USD")).toBe(12.99)
    expect(minorToMajor(1299, "JPY")).toBe(1299)
    expect(majorToMinor(12.99, "usd")).toBe(1299)
  })

  it("prices the courier option only from a valid quote for this cart", async () => {
    const provider = new UberDirectFulfillmentService({}, { uber: uberDirectConfig(uberEnv)!, quoteSecret: "k" })
    const live = signQuote({ ...claims, expiresAt: new Date(Date.now() + 600_000).toISOString() }, "k")
    const context = { id: "cart_1", currency_code: "usd" } as never
    await expect(provider.calculatePrice({}, { quote_token: live }, context)).resolves.toEqual({ calculated_amount: 12.99, is_calculated_price_tax_inclusive: false })
    await expect(provider.calculatePrice({}, { quote_token: live }, { id: "cart_2", currency_code: "usd" } as never)).rejects.toThrow("another bag")
    await expect(provider.calculatePrice({}, {}, context)).rejects.toThrow("not valid")
    await expect(provider.createFulfillment({}, [], undefined, {}, {})).rejects.toThrow("dispatch queue")
  })
})

describe("webhooks", () => {
  const body = JSON.stringify({ kind: "event.delivery_status", id: "evt_1", delivery_id: "del_1", status: "pickup", created: "2026-12-04T12:00:00Z", live_mode: false, data: { courier_imminent: true } })
  const sign = (raw: string, key = "key") => createHmac("sha256", key).update(raw).digest("hex")

  it("verifies the HMAC over the exact bytes received", () => {
    expect(verifyUberSignature(Buffer.from(body), sign(body), "key")).toBe(true)
    expect(verifyUberSignature(Buffer.from(body), sign(body).toUpperCase(), "key")).toBe(true)
    expect(verifyUberSignature(Buffer.from(body + " "), sign(body), "key")).toBe(false)
    expect(verifyUberSignature(Buffer.from(body), sign(body, "other"), "key")).toBe(false)
    expect(verifyUberSignature(Buffer.from(body), undefined, "key")).toBe(false)
    expect(verifyUberSignature(undefined, sign(body), "key")).toBe(false)
  })

  it("parses delivery status events and ignores others", () => {
    expect(parseUberEvent(JSON.parse(body))).toEqual({
      kind: "status",
      event: { eventId: "evt_1", deliveryId: "del_1", status: "pickup", occurredAt: new Date("2026-12-04T12:00:00Z"), liveMode: false, courierImminent: true },
    })
    expect(parseUberEvent({ kind: "event.courier_update" }).kind).toBe("ignored")
    expect(parseUberEvent({ ...JSON.parse(body), created: "yesterday" }).kind).toBe("ignored")
  })
})

describe("tracking reconciliation", () => {
  it("only moves forward; terminal states are final", () => {
    expect(decideTransition("dispatched", "picked_up")).toBe("apply")
    expect(decideTransition("picked_up", "dispatched")).toBe("stale")
    expect(decideTransition("delivered", "picked_up")).toBe("stale")
    expect(decideTransition("delivered", "cancelled")).toBe("stale")
    expect(decideTransition("picked_up", "returned")).toBe("apply")
    expect(decideTransition("dispatched", "dispatched")).toBe("unchanged")
    expect(decideTransition("dispatched", "delivered")).toBe("apply")
  })

  it("maps Uber's statuses", () => {
    expect(["pending", "pickup", "pickup_complete", "dropoff", "delivered", "canceled", "returned", "x"].map(uberStatusToState)).toEqual([
      "dispatched", "dispatched", "picked_up", "picked_up", "delivered", "cancelled", "returned", undefined,
    ])
  })

  it("discloses a possible courier fee once a courier is assigned, and refuses after collection", () => {
    const base = { provider: "uber-direct" as const, currency: "USD", feeMinor: 1299 }
    expect(cancelDisclosure({ ...base, state: "dispatched", providerStatus: "pending" })).toMatchObject({ cancellable: true, feeMinor: 0, requiresAcknowledgement: false })
    expect(cancelDisclosure({ ...base, state: "dispatched", providerStatus: "pickup" })).toMatchObject({ cancellable: true, feeMinor: 1299, requiresAcknowledgement: true })
    expect(cancelDisclosure({ ...base, state: "picked_up" }).cancellable).toBe(false)
    expect(cancelDisclosure({ ...base, state: "ambiguous" }).cancellable).toBe(false)
    expect(cancelDisclosure({ ...base, provider: "own-driver", state: "dispatched" })).toMatchObject({ cancellable: true, feeMinor: 0 })
  })
})

describe("courier fit", () => {
  it("needs dimensions, refuses oversized items and maps size classes", () => {
    expect(courierFit([{ title: "Lamp", quantity: 1, width: 200, length: 200, height: 450 }])).toEqual({
      ok: true,
      items: [{ name: "Lamp", quantity: 1, size: "medium", dimensions: { length: 20, height: 45, depth: 20 } }],
    })
    expect(courierFit([{ title: "Sofa", quantity: 1, width: 2200, length: 900, height: 800 }])).toMatchObject({ ok: false, reason: "too_large" })
    expect(courierFit([{ title: "Mystery", quantity: 1 }])).toMatchObject({ ok: false, reason: "unknown_dimensions" })
    expect(courierFit([])).toMatchObject({ ok: false, reason: "no_items" })
  })
})

describe("notification port", () => {
  it("passes #126's producer contract: event, order subject, fulfillment occurrence, no contact details", async () => {
    const calls: unknown[] = []
    const notifier = outboxDeliveryNotifier(async (db, input) => void calls.push({ db, input }), "db")
    await notifier.notify({ event: "delivered", orderId: "order_1", occurrenceId: "ful_1", customerId: "cus_1", displayId: 7 })
    expect(calls).toEqual([{ db: "db", input: { event: "delivered", subjectId: "order_1", occurrenceId: "ful_1", customerId: "cus_1", context: { displayId: 7 } } }])
  })
})

it("keeps DeliveryProviderError codes free of response bodies", async () => {
  const c = client(() => Response.json({ code: "Ada Guest lives at 1 Test St", message: "x" }, { status: 400 }))
  const error = (await c.createDelivery(createInput).catch((e) => e)) as DeliveryProviderError
  expect(error.code).toBe("http_400")
})
