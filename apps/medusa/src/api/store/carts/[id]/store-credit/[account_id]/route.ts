// DELETE /store/carts/:id/store-credit/:account_id: takes a gift card or the
// store credit off the bag. Nothing was spent yet, so nothing is given back.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { removeCreditFromCart } from "../../../../../../store-credit"
import { creditSummary } from "../route"

export const DELETE = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  await removeCreditFromCart(req.scope, req.params.id!, req.params.account_id!)
  res.json({ cart: await creditSummary(req.scope, req.params.id!) })
}
