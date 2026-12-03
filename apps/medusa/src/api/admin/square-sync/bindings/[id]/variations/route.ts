import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"

import { registerVariation } from "../../../../../../modules/square-sync/engine"
import { squareSyncDb } from "../../../../../../square-sync"
import { sendSyncError } from "../../../errors"

const body = z.object({
  square_item_id: z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/),
  square_variation_id: z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/),
  square_version: z.string().regex(/^\d{1,20}$/),
  variant_id: z.string().trim().min(1).max(64),
})

/** POST /admin/square-sync/bindings/:id/variations: registers a Square variation to a Medusa variant by hand. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const parsed = body.safeParse(req.body)
  if (!parsed.success) return void res.status(400).json({ message: "Give the Square item, variation, version and the Medusa variant." })
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "sku", "inventory_items.inventory_item_id"],
    filters: { id: parsed.data.variant_id },
  })
  const variant = data[0] as { id: string; sku: string | null; inventory_items?: { inventory_item_id: string }[] | null } | undefined
  if (!variant) return void res.status(400).json({ message: "That variant does not exist." })
  try {
    const ok = await registerVariation(squareSyncDb(req.scope), req.params.id as string, {
      squareItemId: parsed.data.square_item_id,
      squareVariationId: parsed.data.square_variation_id,
      squareVersion: parsed.data.square_version,
      sku: variant.sku,
      variantId: variant.id,
      inventoryItemId: variant.inventory_items?.[0]?.inventory_item_id ?? null,
      source: "manual",
    })
    if (!ok) return void res.status(409).json({ code: "variant_taken", message: "That variant already follows another Square variation." })
    res.json({ registered: true })
  } catch (error) {
    sendSyncError(res, error)
  }
}
