// A courier quote handed to one cart, signed so the storefront can carry it
// into the shipping method (`data.quote_token`) without being able to change
// the price, currency, expiry or cart. The fulfillment provider verifies it
// in validateFulfillmentData and calculatePrice; it needs no database there.
import { createHmac, timingSafeEqual } from "node:crypto"

export type QuoteClaims = {
  /** Our delivery_quote row. */
  id: string
  provider: "uber-direct"
  quoteId: string
  cartId: string
  amountMinor: number
  currency: string
  expiresAt: string
  /** Stock location the courier collects from. */
  locationId: string
  etaMinutes?: number
}

const b64 = (value: Buffer | string) => Buffer.from(value).toString("base64url")

function mac(secret: string, payload: string): Buffer {
  return createHmac("sha256", secret).update("delivery-quote.v1." + payload).digest()
}

export function signQuote(claims: QuoteClaims, secret: string): string {
  const payload = b64(JSON.stringify(claims))
  return `${payload}.${b64(mac(secret, payload))}`
}

export type QuoteCheck =
  | { ok: true; claims: QuoteClaims }
  | { ok: false; reason: "malformed" | "signature" | "expired" | "cart" | "currency" }

/** Verifies the signature first, then expiry (UTC instants), cart and currency. */
export function verifyQuote(
  token: unknown,
  secret: string,
  expect: { cartId?: string | null; currency?: string | null; now: Date },
): QuoteCheck {
  if (typeof token !== "string" || token.length > 4096) return { ok: false, reason: "malformed" }
  const [payload, signature, extra] = token.split(".")
  if (!payload || !signature || extra !== undefined) return { ok: false, reason: "malformed" }
  const given = Buffer.from(signature, "base64url")
  const wanted = mac(secret, payload)
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return { ok: false, reason: "signature" }
  let claims: QuoteClaims
  try {
    claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as QuoteClaims
  } catch {
    return { ok: false, reason: "malformed" }
  }
  if (!Number.isSafeInteger(claims.amountMinor) || claims.amountMinor < 0 || typeof claims.currency !== "string") {
    return { ok: false, reason: "malformed" }
  }
  const expires = Date.parse(claims.expiresAt)
  if (!Number.isFinite(expires) || expires <= expect.now.getTime()) return { ok: false, reason: "expired" }
  if (expect.cartId !== undefined && claims.cartId !== expect.cartId) return { ok: false, reason: "cart" }
  if (expect.currency != null && claims.currency.toUpperCase() !== expect.currency.toUpperCase()) return { ok: false, reason: "currency" }
  return { ok: true, claims }
}

const QUOTE_MESSAGES: Record<Exclude<QuoteCheck, { ok: true }>["reason"], string> = {
  malformed: "This courier quote is not valid. Get a new delivery quote.",
  signature: "This courier quote is not valid. Get a new delivery quote.",
  expired: "This courier quote has expired. Get a new delivery quote.",
  cart: "This courier quote belongs to another bag. Get a new delivery quote.",
  currency: "This courier quote is in a different currency from your bag. Get a new delivery quote.",
}

export function quoteProblem(reason: Exclude<QuoteCheck, { ok: true }>["reason"]): string {
  return QUOTE_MESSAGES[reason]
}

/** Digits after the decimal point for a currency (USD 2, JPY 0), as Intl knows them. */
export function currencyExponent(currency: string): number {
  return new Intl.NumberFormat("en", { style: "currency", currency: currency.toUpperCase() }).resolvedOptions().maximumFractionDigits ?? 2
}

/** Medusa v2 amounts are in the currency's main unit; providers quote minor units. */
export function minorToMajor(amountMinor: number, currency: string): number {
  const exponent = currencyExponent(currency)
  return Number((amountMinor / 10 ** exponent).toFixed(exponent))
}

export function majorToMinor(amount: number, currency: string): number {
  return Math.round(amount * 10 ** currencyExponent(currency))
}
