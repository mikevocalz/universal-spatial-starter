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

function validPayment(p: ExternalPayment): boolean {
  return [p.merchantId, p.paymentId, p.orderId, p.currency].every((v) => typeof v === "string" && v.trim() !== "") &&
    /^[A-Za-z]{3}$/.test(p.currency) && Number.isSafeInteger(p.amountMinor) && p.amountMinor >= 0
}

/** Malformed records (empty ids, bad currency, non-integer or negative minor units) are quarantined as conflicts. */
export function matchExternalPayment(a: ExternalPayment, b: ExternalPayment): PaymentMatch {
  if (!validPayment(a) || !validPayment(b)) return "conflict"
  if (a.merchantId !== b.merchantId || a.provider !== b.provider || a.paymentId !== b.paymentId) return "different"
  return a.orderId === b.orderId && a.currency.toUpperCase() === b.currency.toUpperCase() && a.amountMinor === b.amountMinor
    ? "duplicate" : "conflict"
}
