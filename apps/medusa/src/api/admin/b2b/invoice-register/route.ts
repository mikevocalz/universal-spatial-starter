import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { b2b } from "../../../../b2b/accounts"
import { actor, id, invalid } from "../../../../b2b/http"
import { asInvoice, reconcileInvoices } from "../../../../b2b/invoices"

const PAGE_SIZE = 25

// Read-only projection for the staff dashboard. This does not create invoices,
// capture payments, or resolve discrepancies; Medusa already owns those records.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  actor(req, "user")
  const value = req.query.offset ?? "0"
  if (typeof value !== "string" || !/^(0|[1-9][0-9]{0,3})$/.test(value) || Number(value) % PAGE_SIZE !== 0) {
    throw invalid("offset must be between 0 and 9975 in increments of 25.")
  }
  const offset = Number(value)
  const accountId = req.query.account_id === undefined ? undefined : id(req.query.account_id, "account_id")
  const service = b2b(req.scope)
  const [invoices, count] = await service.listAndCountB2BInvoices(
    accountId ? { account_id: accountId } : {},
    { order: { issued_at: "DESC", id: "DESC" }, skip: offset, take: PAGE_SIZE },
  )
  const ids = [...new Set(invoices.map(({ account_id }) => account_id))]
  const [standing, accounts] = await Promise.all([
    reconcileInvoices(req.scope, invoices.map(asInvoice)),
    ids.length ? service.listBusinessAccounts({ id: ids }, { select: ["id", "name"] }) : [],
  ])
  const names = new Map(accounts.map(({ id, name }) => [id, name]))
  res.json({
    invoices: standing.map(({ invoice, status, paid, balance, order_total, discrepancies }) => ({
      id: invoice.id,
      number: invoice.number,
      account_name: names.get(invoice.account_id) ?? null,
      order_id: order_total === null ? null : invoice.order_id,
      currency_code: invoice.currency_code,
      amount: invoice.amount,
      paid: order_total === null ? null : paid,
      balance: order_total === null ? null : balance,
      status: order_total === null ? "unavailable" : status,
      due_at: invoice.due_at,
      discrepancy_count: discrepancies.length,
    })),
    count,
    offset,
    limit: PAGE_SIZE,
  })
}
