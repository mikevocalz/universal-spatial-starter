// GET /admin/gift-cards: issued gift cards with their balances.
// POST /admin/gift-cards { amount, currency_code?, note? }: issues one. The
// code is in this response only; Medusa keeps its hash and last four.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import type { Account } from "../../../modules/store-credit/service"
import { describeAccounts, issueGiftCard, storeCredit } from "../../../store-credit"

const LIMIT = 50

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const offset = Math.max(0, Number.parseInt(String(req.query.offset ?? "0"), 10) || 0)
  const [accounts, count] = (await storeCredit(req.scope).listAndCountCreditAccounts(
    { kind: "gift_card" },
    { take: LIMIT, skip: offset, order: { created_at: "DESC" } },
  )) as unknown as [Account[], number]
  res.json({ gift_cards: await describeAccounts(req.scope, accounts, 5), count, offset, limit: LIMIT })
}

export async function POST(req: MedusaRequest<{ amount?: unknown; currency_code?: unknown; note?: unknown }>, res: MedusaResponse) {
  const body = (req.body ?? {}) as { amount?: unknown; currency_code?: unknown; note?: unknown }
  const { account, code } = await issueGiftCard(req.scope, body)
  const [gift_card] = await describeAccounts(req.scope, [account])
  res.status(201).json({ gift_card, code })
}
