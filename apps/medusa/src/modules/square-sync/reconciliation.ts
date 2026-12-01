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

export function matchExternalPayment(a: ExternalPayment, b: ExternalPayment): PaymentMatch {
  if (a.merchantId !== b.merchantId || a.provider !== b.provider || a.paymentId !== b.paymentId) return "different"
  return a.orderId === b.orderId && a.currency.toUpperCase() === b.currency.toUpperCase() &&
    Number.isSafeInteger(a.amountMinor) && a.amountMinor >= 0 && a.amountMinor === b.amountMinor
    ? "duplicate" : "conflict"
}
