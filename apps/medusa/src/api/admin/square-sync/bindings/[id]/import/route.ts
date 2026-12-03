import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { importCatalog, importCustomers, importOrders } from "../../../../../../modules/square-sync/engine"
import { medusaPorts, squareSyncApi, squareSyncDb } from "../../../../../../square-sync"
import { sendSyncError } from "../../../errors"

const body = z.object({ catalog: z.boolean().default(true), customers: z.boolean().default(false), orders: z.boolean().default(false) })

/**
 * POST /admin/square-sync/bindings/:id/import: pulls the Sandbox catalog
 * (registering variations by SKU), customers (linked to existing customers by
 * email, never created) and POS orders (records only, never charged). 503
 * while no Square API client is registered (src/square-sync.ts).
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const parsed = body.safeParse(req.body ?? {})
  if (!parsed.success) return void res.status(400).json({ message: "Choose what to import." })
  const api = squareSyncApi(req.scope)
  if (!api) return void res.status(503).json({ code: "square_api_unavailable", message: "Square credentials are not available to Medusa yet." })
  const db = squareSyncDb(req.scope)
  const ports = medusaPorts(req.scope)
  const id = req.params.id as string
  try {
    res.json({
      catalog: parsed.data.catalog ? await importCatalog(db, api, ports, id) : null,
      customers: parsed.data.customers ? await importCustomers(db, api, ports, id) : null,
      orders: parsed.data.orders ? await importOrders(db, api, id) : null,
    })
  } catch (error) {
    sendSyncError(res, error)
  }
}
