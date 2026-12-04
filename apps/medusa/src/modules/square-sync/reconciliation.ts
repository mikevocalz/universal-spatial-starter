/** Payment references must be deduplicated per merchant and processor, not by amount. */
export type ExternalPayment = {
  merchantId: string
  provider: "square" | "stripe"
  paymentId: string
  orderId: string
  currency: string
  amountMinor: number
}
export type PaymentMatch = "different" | "duplicate" | "conflict"

function validPayment(value: unknown): value is ExternalPayment {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false
  const p = value as Partial<ExternalPayment>
  return (p.provider === "square" || p.provider === "stripe") &&
    [p.merchantId, p.paymentId, p.orderId].every((v) => typeof v === "string" && v !== "" && v === v.trim()) &&
    typeof p.currency === "string" && /^[A-Za-z]{3}$/.test(p.currency) &&
    typeof p.amountMinor === "number" && Number.isSafeInteger(p.amountMinor) && p.amountMinor >= 0
}

/** Malformed records (empty ids, bad currency, non-integer or negative minor units) are quarantined as conflicts. */
export function matchExternalPayment(a: unknown, b: unknown): PaymentMatch {
  if (!validPayment(a) || !validPayment(b)) return "conflict"
  if (a.merchantId !== b.merchantId || a.provider !== b.provider || a.paymentId !== b.paymentId) return "different"
  return a.orderId === b.orderId && a.currency.toUpperCase() === b.currency.toUpperCase() && a.amountMinor === b.amountMinor
    ? "duplicate" : "conflict"
}
