import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { importCatalog, importCustomers, importOrders } from "../../../../../../modules/square-sync/engine"
import { audit, PosError } from "../../../../../../modules/square-sync/pos"
import { medusaPorts, squareCatalogApi, squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle, parse, requireManager } from "../../../../../../api/admin/square-pos/http"

const body = z.object({ catalog: z.boolean().default(true), customers: z.boolean().default(false), orders: z.boolean().default(false) })

/**
 * POST /admin/square-sync/bindings/:id/import: pulls a Square-owned catalog
 * (products on mapped sales channels, variations, categories and modifier lists),
 * customers (linked to existing customers by email, never created) and POS
 * orders (records only, never charged). Each part follows the binding's
 * settings and the scopes the merchant granted.
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(body, req.body ?? {})
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    const id = req.params.id as string
    await requireManager(db, userId, id)
    const api = squareCatalogApi(req.scope)
    if (!api) throw new PosError("square_unavailable", "Square credentials are not available to Medusa.")
    const ports = medusaPorts(req.scope)
    const result = {
      catalog: input.catalog ? await importCatalog(db, api, ports, id) : null,
      customers: input.customers ? await importCustomers(db, api, ports, id) : null,
      orders: input.orders ? await importOrders(db, api, id) : null,
    }
    await audit(db, id, userId, "sync.import", null, result)
    return result
  })
