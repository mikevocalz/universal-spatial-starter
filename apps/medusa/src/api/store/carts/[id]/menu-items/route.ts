import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import { writableRestaurantCart } from "../../restaurant-cart-access"

import { addMenuItemToCartWorkflow } from "../../../../../workflows/restaurant/add-menu-item-to-cart"

type Body = { variant_id?: unknown; quantity?: unknown; modifiers?: unknown; note?: unknown }

// POST /store/carts/:id/menu-items { variant_id, quantity, modifiers: [id], note? }:
// add a menu item with its choices. The price is computed here from Medusa's
// price for the variant and the modifier prices; the client sends none.
export async function POST(req: MedusaRequest<Body>, res: MedusaResponse) {
  const cart = await writableRestaurantCart(req, req.params.id)
  const body = req.body ?? {}
  if (typeof body.variant_id !== "string" || !body.variant_id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "variant_id is required.")
  const modifiers = body.modifiers ?? []
  if (!Array.isArray(modifiers)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "modifiers must be a list of modifier ids.")
  await addMenuItemToCartWorkflow(req.scope).run({
    input: { cart_id: cart.id, variant_id: body.variant_id, quantity: body.quantity === undefined ? 1 : Number(body.quantity), modifiers, note: body.note },
  })
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "currency_code", "total", "subtotal", "item_total", "items.id", "items.variant_id", "items.title", "items.quantity", "items.unit_price", "items.subtotal", "items.metadata"],
    filters: { id: cart.id },
  })
  res.set("Cache-Control", "private, no-store")
  res.json({ cart: data[0] })
}
