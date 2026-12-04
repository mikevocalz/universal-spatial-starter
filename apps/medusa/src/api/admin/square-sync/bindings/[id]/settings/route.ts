import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { getSettings, setSettings } from "../../../../../../modules/square-sync/engine"
import { audit } from "../../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle, parse, requireManager } from "../../../../../../api/admin/square-pos/http"

const body = z
  .object({ catalog_source: z.enum(["medusa", "square", "none"]), customers: z.enum(["link_by_email", "none"]), orders: z.enum(["import", "none"]) })
  .strict()

/** GET /admin/square-sync/bindings/:id/settings */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const db = squareSyncDb(req.scope)
    await requireManager(db, actorId(req), req.params.id as string)
    return getSettings(db, req.params.id as string)
  })

/** POST /admin/square-sync/bindings/:id/settings: which side owns the catalog, and whether customers and orders are imported. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(body, req.body)
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    await requireManager(db, userId, req.params.id as string)
    const saved = await setSettings(db, req.params.id as string, input)
    await audit(db, req.params.id as string, userId, "sync.settings.saved", null, saved)
    return saved
  })
