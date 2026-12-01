import type { DeliveryAddress, DeliveryQuote } from "./quotes"

// Uber returns RFC 3339 timestamps; Date.parse alone would accept "2026" or "1".
const RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/

type QuoteRequest = { pickup: DeliveryAddress; dropoff: DeliveryAddress }
type UberOptions = {
  customerId: string
  getAccessToken: () => Promise<string>
  request?: typeof fetch
}

/**
 * Read-only quote adapter; does not dispatch or charge a courier. Uber reports
 * `fee` as an integer in the currency's minor units and `duration` in minutes.
 */
export function createUberDirectQuoteAdapter(options: UberOptions) {
  const request = options.request ?? fetch
  return async (input: QuoteRequest): Promise<DeliveryQuote> => {
    const token = await options.getAccessToken()
    const endpoint = new URL("/v1/customers/" + encodeURIComponent(options.customerId) + "/delivery_quotes", "https://api.uber.com")
    const response = await request(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ pickup_address: JSON.stringify(input.pickup), dropoff_address: JSON.stringify(input.dropoff) }),
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) throw new Error("Uber Direct quote failed")
    const q: unknown = await response.json()
    if (typeof q !== "object" || q === null) throw new Error("Invalid Uber Direct quote")
    const { id, fee, currency, expires, duration } = q as Record<string, unknown>
    if (typeof id !== "string" || !id || typeof fee !== "number" || !Number.isSafeInteger(fee) || fee < 0 ||
      typeof currency !== "string" || !/^[a-z]{3}$/i.test(currency) ||
      typeof expires !== "string" || !RFC3339.test(expires) || !Number.isFinite(Date.parse(expires))) {
      throw new Error("Invalid Uber Direct quote")
    }
    return { provider: "uber-direct", id, amountMinor: fee, currency: currency.toUpperCase(), expiresAt: expires,
      ...(typeof duration === "number" && Number.isFinite(duration) && duration >= 0 ? { etaMinutes: duration } : {}) }
  }
}
