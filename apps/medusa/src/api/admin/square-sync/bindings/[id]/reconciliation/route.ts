import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { inventoryDrift, reconcile } from "../../../../../../modules/square-sync/engine"
import { medusaPorts, squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle, requireManager } from "../../../../../../api/admin/square-pos/http"

/**
 * GET /admin/square-sync/bindings/:id/reconciliation: imported POS orders
 * against their payments and refunds, point-of-sale sales against Square's
 * totals, tax and discounts, and Square-owned stock against Medusa's.
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const db = squareSyncDb(req.scope)
    await requireManager(db, actorId(req), req.params.id as string)
    const [orders, inventory] = await Promise.all([reconcile(db, req.params.id as string), inventoryDrift(db, medusaPorts(req.scope), req.params.id as string)])
    return { ...orders, inventory }
  })
