import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { reconcile } from "../../../../../../modules/square-sync/engine"
import { squareSyncDb } from "../../../../../../square-sync"

/** GET /admin/square-sync/bindings/:id/reconciliation: each imported POS order against its recorded payments and refunds. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  res.json(await reconcile(squareSyncDb(req.scope), req.params.id as string))
}
