import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { getCheckout } from "../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../square-sync"
import { actorId, handle } from "../../../../../api/admin/square-pos/http"

/** GET /admin/square-pos/checkouts/:id */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => ({ checkout: await getCheckout(squareSyncDb(req.scope), actorId(req), req.params.id as string) }))
