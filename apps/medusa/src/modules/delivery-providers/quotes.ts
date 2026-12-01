export type DeliveryAddress = {
  street_address: string[]
  city: string
  state: string
  zip_code: string
  country: string
}

export type DeliveryQuote = {
  provider: string
  id: string
  amountMinor: number
  currency: string
  expiresAt: string
  etaMinutes?: number
}

/** Never compare different currencies, expired offers, or unknown ETA against an ETA limit. */
export function selectDeliveryQuote(
  quotes: readonly DeliveryQuote[],
  options: { currency: string; now: Date; maxEtaMinutes?: number; allowedProviders: readonly string[] },
): DeliveryQuote | undefined {
  const allowed = new Set(options.allowedProviders)
  return quotes.filter((q) =>
    allowed.has(q.provider) &&
    q.currency.toUpperCase() === options.currency.toUpperCase() &&
    Number.isSafeInteger(q.amountMinor) && q.amountMinor >= 0 &&
    Number.isFinite(Date.parse(q.expiresAt)) && Date.parse(q.expiresAt) > options.now.getTime() &&
    (q.etaMinutes === undefined || (Number.isFinite(q.etaMinutes) && q.etaMinutes >= 0)) &&
    (options.maxEtaMinutes === undefined || (q.etaMinutes !== undefined && q.etaMinutes <= options.maxEtaMinutes))
  ).sort((a, b) =>
    a.amountMinor - b.amountMinor ||
    (a.etaMinutes ?? Number.MAX_SAFE_INTEGER) - (b.etaMinutes ?? Number.MAX_SAFE_INTEGER) ||
    a.provider.localeCompare(b.provider) || a.id.localeCompare(b.id)
  )[0]
}
