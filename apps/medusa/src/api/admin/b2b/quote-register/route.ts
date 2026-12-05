import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { b2b } from "../../../../b2b/accounts"
import { actor, id, invalid } from "../../../../b2b/http"
import type { Quote } from "../../../../modules/b2b/service"

const PAGE_SIZE = 25

function statusFilter(value: unknown): Quote["status"] | undefined {
  if (value === undefined || value === "all") return undefined
  if (value === "issued" || value === "converted" || value === "withdrawn") return value
  throw invalid("status is one of all, issued, converted, or withdrawn.")
}

function pageOffset(value: unknown): number {
  if (value === undefined) return 0
  if (typeof value !== "string" || !/^(0|[1-9][0-9]{0,3})$/.test(value) || Number(value) % PAGE_SIZE !== 0) {
    throw invalid("offset must be between 0 and 9975 in increments of 25.")
  }
  return Number(value)
}

// Staff register is separate from the legacy raw list; return only fields
// displayed here, not customer IDs, PO values, creator IDs, or quote lines.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  actor(req, "user")
  const status = statusFilter(req.query.status)
  const offset = pageOffset(req.query.offset)
  const accountId = req.query.account_id === undefined ? undefined : id(req.query.account_id, "account_id")
  const service = b2b(req.scope)
  const [quotes, count] = await service.listAndCountB2BQuotes(
    { ...(status ? { status } : {}), ...(accountId ? { account_id: accountId } : {}) },
    { order: { created_at: "DESC", id: "DESC" }, skip: offset, take: PAGE_SIZE },
  )
  const ids = [...new Set(quotes.map((quote) => quote.account_id))]
  const accounts = ids.length ? await service.listBusinessAccounts({ id: ids }, { select: ["id", "name"] }) : []
  const names = new Map(accounts.map((account) => [account.id, account.name]))
  const now = Date.now()
  res.json({
    quotes: quotes.map((quote) => ({
      id: quote.id,
      draft_order_id: quote.draft_order_id,
      order_id: quote.order_id,
      account_name: names.get(quote.account_id) ?? null,
      status: quote.status === "issued" && new Date(quote.expires_at).getTime() <= now ? "expired" : quote.status,
      payment_terms: quote.payment_terms,
      agreed_subtotal: Number(quote.agreed_subtotal),
      currency_code: quote.currency_code,
      expires_at: quote.expires_at,
    })),
    count,
    offset,
    limit: PAGE_SIZE,
  })
}
