import { selectDeliveryQuote, type DeliveryQuote } from "../modules/delivery-providers/quotes"
import { createUberDirectQuoteAdapter } from "../modules/delivery-providers/uber-direct"

const now = new Date("2026-11-30T12:00:00Z")
const quote: DeliveryQuote = { provider: "uber-direct", id: "q1", amountMinor: 1000, currency: "USD", expiresAt: "2026-11-30T12:10:00Z", etaMinutes: 20 }
describe("delivery quote policy", () => {
  it("excludes expired, disabled, foreign-currency and unknown-ETA offers", () => {
    expect(selectDeliveryQuote([
      { ...quote, id: "expired", expiresAt: now.toISOString(), amountMinor: 1 },
      { ...quote, provider: "disabled", amountMinor: 1 },
      { ...quote, currency: "EUR", amountMinor: 1 },
      { ...quote, etaMinutes: undefined, amountMinor: 1 },
      quote,
    ], { currency: "USD", now, maxEtaMinutes: 30, allowedProviders: ["uber-direct"] })).toEqual(quote)
  })
  it("returns no quote when none qualify", () => {
    expect(selectDeliveryQuote([quote], { currency: "USD", now, allowedProviders: [] })).toBeUndefined()
  })
})
describe("Uber Direct quotes", () => {
  it("sends structured addresses as JSON strings and maps minor-unit fee", async () => {
    const address = { street_address: ["1 Test St"], city: "New York", state: "NY", zip_code: "10001", country: "US" }
    const request: typeof fetch = async (url, init) => {
      expect(String(url)).toBe("https://api.uber.com/v1/customers/test-customer/delivery_quotes")
      expect(JSON.parse(JSON.parse(String(init?.body)).pickup_address)).toEqual(address)
      return Response.json({ id: "q1", fee: 1000, currency: "usd", expires: quote.expiresAt, duration: 20 })
    }
    const adapter = createUberDirectQuoteAdapter({ customerId: "test-customer", getAccessToken: async () => "test", request })
    expect(await adapter({ pickup: address, dropoff: address })).toEqual(quote)
  })
  it("rejects non-integer fees and loose expiry formats", async () => {
    const respond = (body: object): typeof fetch => async () => Response.json(body)
    const ok = { id: "q1", fee: 1000, currency: "usd", expires: quote.expiresAt, duration: 20 }
    const address = { street_address: ["1 Test St"], city: "New York", state: "NY", zip_code: "10001", country: "US" }
    for (const body of [{ ...ok, fee: 10.5 }, { ...ok, fee: -1 }, { ...ok, expires: "2026" }, { ...ok, currency: "dollars" }]) {
      const adapter = createUberDirectQuoteAdapter({ customerId: "c", getAccessToken: async () => "t", request: respond(body) })
      await expect(adapter({ pickup: address, dropoff: address })).rejects.toThrow("Invalid Uber Direct quote")
    }
  })
})
