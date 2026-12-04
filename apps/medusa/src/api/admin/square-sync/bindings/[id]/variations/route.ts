import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { registerVariation } from "../../../../../../modules/square-sync/engine"
import { audit, PosError } from "../../../../../../modules/square-sync/pos"
import { squareSyncDb } from "../../../../../../square-sync"
import { actorId, handle, ids, parse, requireManager } from "../../../../../../api/admin/square-pos/http"

const body = z.object({
  square_item_id: ids.location,
  square_variation_id: ids.location,
  square_version: z.string().regex(/^\d{1,20}$/),
  variant_id: ids.medusa,
})

/** POST /admin/square-sync/bindings/:id/variations: registers a Square variation to a Medusa variant by hand. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(body, req.body)
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    await requireManager(db, userId, req.params.id as string)
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "product_variant", fields: ["id", "sku", "inventory_items.inventory_item_id"], filters: { id: input.variant_id } })
    const variant = data[0] as { id: string; sku: string | null; inventory_items?: { inventory_item_id: string }[] | null } | undefined
    if (!variant) throw new PosError("invalid_input", "That variant does not exist.")
    const ok = await registerVariation(db, req.params.id as string, {
      squareItemId: input.square_item_id,
      squareVariationId: input.square_variation_id,
      squareVersion: input.square_version,
      sku: variant.sku,
      variantId: variant.id,
      inventoryItemId: variant.inventory_items?.[0]?.inventory_item_id ?? null,
      source: "manual",
    })
    if (!ok) throw new PosError("conflict", "That variant already follows another Square variation.")
    await audit(db, req.params.id as string, userId, "sync.variation.mapped", input.square_variation_id, { variant_id: variant.id })
    return { registered: true }
  })
