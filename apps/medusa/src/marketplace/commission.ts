// Commission arithmetic, in minor units so a ledger always adds up to the
// cent (unit-tested in src/__tests__/marketplace-commission.unit.spec.ts).
// Two-decimal currencies only: the marketplace sells in USD (src/scripts/seed.ts).

/** A Medusa amount as a number: Query hands back computed totals as BigNumber objects. */
export type Amount = number | string | { numeric: number } | null | undefined
export function amount(value: Amount): number {
  if (value !== null && typeof value === "object") return Number(value.numeric)
  return Number(value ?? 0)
}

export const toMinor = (value: Amount) => Math.round(amount(value) * 100)
export const fromMinor = (minor: number) => minor / 100

export function assertRate(bps: unknown): number {
  if (typeof bps !== "number" || !Number.isInteger(bps) || bps < 0 || bps > 10_000) {
    throw new RangeError("commission_rate_bps is a whole number from 0 to 10000.")
  }
  return bps
}

/** The commission on a net amount, rounded half away from zero to the cent. */
export function commissionOn(grossMinor: number, bps: number): number {
  const exact = (Math.abs(grossMinor) * assertRate(bps)) / 10_000
  return Math.sign(grossMinor) * Math.round(exact)
}

/**
 * The share of an accrual to reverse for `quantity` of its `ofQuantity`
 * units, so that reversing every unit, in any number of returns, gives back
 * exactly the accrual: the last part takes what earlier parts left.
 */
export function reversalShare(
  accrual: { grossMinor: number; commissionMinor: number; quantity: number },
  already: { grossMinor: number; commissionMinor: number; quantity: number },
  quantity: number,
): { quantity: number; grossMinor: number; commissionMinor: number } {
  const remaining = accrual.quantity - already.quantity
  const take = Math.max(0, Math.min(quantity, remaining))
  if (take === 0) return { quantity: 0, grossMinor: 0, commissionMinor: 0 }
  if (take === remaining) {
    return {
      quantity: take,
      grossMinor: -(accrual.grossMinor - already.grossMinor),
      commissionMinor: -(accrual.commissionMinor - already.commissionMinor),
    }
  }
  return {
    quantity: take,
    grossMinor: -Math.round((accrual.grossMinor * take) / accrual.quantity),
    commissionMinor: -Math.round((accrual.commissionMinor * take) / accrual.quantity),
  }
}
