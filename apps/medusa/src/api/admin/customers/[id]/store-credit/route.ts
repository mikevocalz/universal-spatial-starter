// GET /admin/customers/:id/store-credit: the customer's balance and movements.
// POST { amount, note?, idempotency_key? }: goodwill (positive) or a
// correction (negative, never below zero). The same idempotency key posts once.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import type { Account } from "../../../../../modules/store-credit/service"
import { adjustCustomerCredit, describeAccounts, storeCredit } from "../../../../../store-credit"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const accounts = (await storeCredit(req.scope).listCreditAccounts({ kind: "store_credit", customer_id: req.params.id })) as unknown as Account[]
  res.json({ accounts: await describeAccounts(req.scope, accounts) })
}

export async function POST(req: MedusaRequest<{ amount?: unknown; note?: unknown; idempotency_key?: unknown }>, res: MedusaResponse) {
  const body = (req.body ?? {}) as { amount?: unknown; note?: unknown; idempotency_key?: unknown }
  const { account } = await adjustCustomerCredit(req.scope, req.params.id!, body)
  const [described] = await describeAccounts(req.scope, [account])
  res.json({ account: described })
}
