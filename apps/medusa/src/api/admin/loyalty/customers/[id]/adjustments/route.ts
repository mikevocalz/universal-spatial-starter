// POST { merchant_id, points, idempotency_key, note }: a staff correction or
// goodwill. Positive adds a lot under the program's expiry; negative may not
// take the balance below zero. The key makes a double-submit one adjustment.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { mapLoyaltyErrors, stringBody } from "../../../../../../loyalty/http"
import { loyalty } from "../../../../../../loyalty/medusa"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const body = stringBody(req)
  const result = await mapLoyaltyErrors(() => loyalty(req.scope).adjust({
    merchantId: body.merchant_id as string,
    customerId: req.params.id as string,
    points: body.points as number,
    key: body.idempotency_key as string,
    note: typeof body.note === "string" ? body.note : null,
    occurredAt: new Date(),
  }))
  res.json(result)
}
