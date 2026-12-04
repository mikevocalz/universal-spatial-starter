import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { Modules } from "@medusajs/framework/utils"

import { setLocations } from "../../../../../../modules/square-sync/engine"
import { audit, PosError } from "../../../../../../modules/square-sync/pos"
import { enablePosProviderOnRegion } from "../../../../../../square-pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle, ids, parse, requireManager } from "../../../../../../api/admin/square-pos/http"

const body = z.object({
  locations: z
    .array(
      z
        .object({
          square_location_id: ids.location,
          stock_location_id: ids.medusa,
          inventory_direction: z.enum(["square_to_medusa", "medusa_to_square", "none"]),
          region_id: ids.medusa.optional(),
          sales_channel_id: ids.medusa.optional(),
        })
        .strict()
    )
    .max(50),
})

/**
 * POST /admin/square-sync/bindings/:id/locations: selects stock locations,
 * which side owns each one's stock, and the region and sales channel the
 * point of sale sells from there.
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(body, req.body)
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    const id = req.params.id as string
    await requireManager(db, userId, id)
    const stockIds = input.locations.map((l) => l.stock_location_id)
    if (stockIds.length) {
      const known = await req.scope.resolve(Modules.STOCK_LOCATION).listStockLocations({ id: stockIds }, { select: ["id"] })
      if (known.length !== new Set(stockIds).size) throw new PosError("invalid_input", "A selected stock location does not exist.")
    }
    const channels = input.locations.flatMap((l) => (l.sales_channel_id ? [l.sales_channel_id] : []))
    if (channels.length) {
      const known = await req.scope.resolve(Modules.SALES_CHANNEL).listSalesChannels({ id: channels }, { select: ["id"] })
      if (known.length !== new Set(channels).size) throw new PosError("invalid_input", "A selected sales channel does not exist.")
    }
    await setLocations(
      db,
      id,
      input.locations.map((l) => ({
        squareLocationId: l.square_location_id,
        stockLocationId: l.stock_location_id,
        direction: l.inventory_direction,
        regionId: l.region_id ?? null,
        salesChannelId: l.sales_channel_id ?? null,
      }))
    )
    for (const regionId of new Set(input.locations.flatMap((l) => (l.region_id ? [l.region_id] : [])))) await enablePosProviderOnRegion(req.scope, regionId)
    await audit(db, id, userId, "sync.locations.saved", null, { locations: input.locations })
    return { locations: input.locations }
  })
