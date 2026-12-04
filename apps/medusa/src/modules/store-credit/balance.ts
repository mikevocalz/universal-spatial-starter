import { MathBN } from "@medusajs/framework/utils"

type Amount = { amount?: unknown; raw_amount?: { value?: unknown } | null }

/** The sum of entries, exact in decimal (Medusa's big numbers), as a number in the currency's main unit. */
export function sumEntries(entries: Amount[]): number {
  let total = MathBN.convert(0)
  for (const entry of entries) total = MathBN.add(total, MathBN.convert((entry.raw_amount?.value ?? entry.amount ?? 0) as number))
  return total.toNumber()
}

/** What a credit line may take: the lesser of the balance and what is left to pay, never below zero. */
export function creditToApply(balance: number, outstanding: number): number {
  const amount = MathBN.min(MathBN.convert(balance), MathBN.convert(outstanding))
  return MathBN.lte(amount, 0) ? 0 : amount.toNumber()
}
