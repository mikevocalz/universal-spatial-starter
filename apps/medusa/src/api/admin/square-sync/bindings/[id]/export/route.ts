import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { exportCatalog } from "../../../../../../modules/square-sync/engine"
import { audit, PosError } from "../../../../../../modules/square-sync/pos"
import { medusaPorts, squareSyncApi, squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle, parse, requireManager } from "../../../../../../api/admin/square-pos/http"

/** POST /admin/square-sync/bindings/:id/export: pushes a Medusa-owned catalog to Square, priced in `currency`. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(z.object({ currency: z.string().regex(/^[A-Za-z]{3}$/) }).strict(), req.body)
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    await requireManager(db, userId, req.params.id as string)
    const api = squareSyncApi(req.scope)
    if (!api) throw new PosError("square_unavailable", "Square credentials are not available to Medusa.")
    const result = await exportCatalog(db, api, medusaPorts(req.scope), req.params.id as string, input.currency.toUpperCase())
    await audit(db, req.params.id as string, userId, "sync.catalog.exported", null, result)
    return result
  })
