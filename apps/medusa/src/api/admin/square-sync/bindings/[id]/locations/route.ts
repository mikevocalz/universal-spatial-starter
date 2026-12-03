import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"

import { setLocations } from "../../../../../../modules/square-sync/engine"
import { squareSyncDb } from "../../../../../../square-sync"
import { sendSyncError } from "../../../errors"

const body = z.object({
  locations: z
    .array(
      z.object({
        square_location_id: z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/),
        stock_location_id: z.string().trim().min(1).max(64),
        inventory_direction: z.enum(["square_to_medusa", "medusa_to_square", "none"]),
      })
    )
    .max(50),
})

/** POST /admin/square-sync/bindings/:id/locations: selects stock locations and which side owns each one's stock. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const parsed = body.safeParse(req.body)
  if (!parsed.success) return void res.status(400).json({ message: "Each location needs a Square location, a stock location and a direction." })
  const stockIds = parsed.data.locations.map((l) => l.stock_location_id)
  if (stockIds.length) {
    const known = await req.scope.resolve(Modules.STOCK_LOCATION).listStockLocations({ id: stockIds }, { select: ["id"] })
    if (known.length !== new Set(stockIds).size) return void res.status(400).json({ message: "A selected stock location does not exist." })
  }
  try {
    await setLocations(
      squareSyncDb(req.scope),
      req.params.id as string,
      parsed.data.locations.map((l) => ({ squareLocationId: l.square_location_id, stockLocationId: l.stock_location_id, direction: l.inventory_direction }))
    )
    res.json({ locations: parsed.data.locations })
  } catch (error) {
    sendSyncError(res, error)
  }
}
