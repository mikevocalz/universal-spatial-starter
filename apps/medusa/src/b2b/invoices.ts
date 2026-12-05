import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"

import { fromMinor, toMinor, type Amount } from "../marketplace/commission"
import type { Invoice, Quote } from "../modules/b2b/service"
import { b2b } from "./accounts"
import { dueDate, invoiceNumber, invoiceStanding, type InvoiceStatus } from "./invoice-terms"

// Invoices for orders placed by accepting a quote (src/b2b/quotes.ts). Issued
// once per quote, numbered in sequence under one lock, due by the quote's
// payment terms. Reconciling reads the order's total and its payment
// collections: the invoice is paid when captured less refunded covers it, and
// any difference between the invoice and the order is reported.

type OrderMoney = {
  id: string
  total: Amount
  payment_collections?: ({ captured_amount?: Amount | null; refunded_amount?: Amount | null } | null)[] | null
}

async function ordersMoney(container: MedusaContainer, orderIds: string[]): Promise<Map<string, OrderMoney>> {
  if (orderIds.length === 0) return new Map()
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["id", "total", "payment_collections.captured_amount", "payment_collections.refunded_amount"],
    filters: { id: orderIds },
  })
  return new Map((data as OrderMoney[]).map((order) => [order.id, order]))
}

export function asInvoice(row: { id: string; number: string; account_id: string; quote_id: string; order_id: string; currency_code: string; amount: Amount; payment_terms: Invoice["payment_terms"]; po_number: string | null; issued_at: Date | string; due_at: Date | string }): Invoice {
  return { ...row, amount: fromMinor(toMinor(row.amount)) }
}

export async function invoicesFor(container: MedusaContainer, filters: { account_id?: string; quote_id?: string; id?: string }): Promise<Invoice[]> {
  const rows = await b2b(container).listB2BInvoices(filters, { order: { issued_at: "DESC" }, take: 200 })
  return rows.map(asInvoice)
}

/** The invoice for a converted quote, issued now if it has none. */
export async function issueInvoice(container: MedusaContainer, quote: Quote, orderId: string): Promise<Invoice> {
  const [existing] = await invoicesFor(container, { quote_id: quote.id })
  if (existing) return existing
  return container.resolve(Modules.LOCKING).execute(
    "b2b-invoice-number",
    async () => {
      const [again] = await invoicesFor(container, { quote_id: quote.id })
      if (again) return again
      const order = (await ordersMoney(container, [orderId])).get(orderId)
      if (!order) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The quote's order is gone.")
      const [, count] = await b2b(container).listAndCountB2BInvoices({}, { select: ["id"], withDeleted: true })
      const issuedAt = new Date()
      const created = await b2b(container).createB2BInvoices({
        number: invoiceNumber(count + 1),
        account_id: quote.account_id,
        quote_id: quote.id,
        order_id: orderId,
        currency_code: quote.currency_code,
        amount: fromMinor(toMinor(order.total)),
        payment_terms: quote.payment_terms,
        po_number: quote.po_number,
        issued_at: issuedAt,
        due_at: dueDate(issuedAt, quote.payment_terms),
      })
      return asInvoice(created)
    },
    { timeout: 10 },
  )
}

export type InvoiceReconciliation = {
  invoice: Invoice
  status: InvoiceStatus
  paid: number
  balance: number
  order_total: number | null
  discrepancies: string[]
}

/** Where each invoice stands against its order's payments, and how it disagrees with the order. */
export async function reconcileInvoices(container: MedusaContainer, invoices: Invoice[], now = new Date()): Promise<InvoiceReconciliation[]> {
  const orders = await ordersMoney(container, [...new Set(invoices.map((invoice) => invoice.order_id))])
  const out: InvoiceReconciliation[] = []
  for (const invoice of invoices) {
    const order = orders.get(invoice.order_id)
    const discrepancies: string[] = []
    const sum = (key: "captured_amount" | "refunded_amount") =>
      (order?.payment_collections ?? []).reduce((total, pc) => total + toMinor(pc?.[key] ?? 0), 0)
    const amountMinor = toMinor(invoice.amount)
    if (!order) discrepancies.push(`invoice ${invoice.number} names an order that does not exist`)
    else if (toMinor(order.total) !== amountMinor) discrepancies.push(`invoice ${invoice.number} is for ${invoice.amount}, its order totals ${fromMinor(toMinor(order.total))}`)
    const standing = invoiceStanding({ amountMinor, capturedMinor: sum("captured_amount"), refundedMinor: sum("refunded_amount"), dueAt: new Date(invoice.due_at), now })
    if (standing.balanceMinor < 0) discrepancies.push(`invoice ${invoice.number} is overpaid by ${fromMinor(-standing.balanceMinor)}`)
    out.push({
      invoice,
      status: standing.status,
      paid: fromMinor(standing.paidMinor),
      balance: fromMinor(Math.max(standing.balanceMinor, 0)),
      order_total: order ? fromMinor(toMinor(order.total)) : null,
      discrepancies,
    })
  }
  return out
}
