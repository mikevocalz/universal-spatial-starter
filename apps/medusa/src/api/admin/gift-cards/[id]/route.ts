// POST /admin/gift-cards/:id { disabled: boolean }: stops (or restarts) a
// gift card, for example one reported lost. Its balance stays in the ledger.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import type { Account } from "../../../../modules/store-credit/service"
import { describeAccounts, storeCredit, withAccountLock } from "../../../../store-credit"

export async function POST(req: MedusaRequest<{ disabled?: unknown }>, res: MedusaResponse) {
  const disabled = (req.body as { disabled?: unknown } | undefined)?.disabled
  if (typeof disabled !== "boolean") throw new MedusaError(MedusaError.Types.INVALID_DATA, "disabled must be true or false.")
  const service = storeCredit(req.scope)
  const account = await withAccountLock(req.scope, [req.params.id!], async () => {
    const [row] = (await service.listCreditAccounts({ id: req.params.id, kind: "gift_card" })) as unknown as Account[]
    if (!row) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Gift card not found")
    return (await service.updateCreditAccounts({ id: row.id, disabled_at: disabled ? new Date() : null })) as unknown as Account
  })
  const [gift_card] = await describeAccounts(req.scope, [account])
  res.json({ gift_card })
}
