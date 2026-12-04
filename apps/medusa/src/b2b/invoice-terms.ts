import type { PaymentTerms } from "../modules/b2b/service"

// Pure rules behind B2B invoices (unit-tested in src/__tests__/b2b-invoice.unit.spec.ts).

const TERM_DAYS: Record<PaymentTerms, number> = { prepaid: 0, net_15: 15, net_30: 30, net_60: 60 }

/** When an invoice issued at `issuedAt` on these terms falls due. Prepaid is due on issue. */
export function dueDate(issuedAt: Date, terms: PaymentTerms): Date {
  return new Date(issuedAt.getTime() + TERM_DAYS[terms] * 24 * 60 * 60_000)
}

/** The invoice number for the `sequence`th invoice: INV-000001. */
export function invoiceNumber(sequence: number): string {
  if (!Number.isInteger(sequence) || sequence < 1) throw new Error("An invoice sequence starts at 1.")
  return `INV-${String(sequence).padStart(6, "0")}`
}

export type InvoiceStatus = "paid" | "open" | "overdue"

/**
 * Where an invoice stands, in minor units so cents do not drift: what was
 * captured less what was refunded is what was paid, and the rest is owed.
 */
export function invoiceStanding(input: { amountMinor: number; capturedMinor: number; refundedMinor: number; dueAt: Date; now: Date }) {
  const paidMinor = input.capturedMinor - input.refundedMinor
  const balanceMinor = input.amountMinor - paidMinor
  const status: InvoiceStatus = balanceMinor <= 0 ? "paid" : input.now.getTime() > input.dueAt.getTime() ? "overdue" : "open"
  return { paidMinor, balanceMinor, status }
}
