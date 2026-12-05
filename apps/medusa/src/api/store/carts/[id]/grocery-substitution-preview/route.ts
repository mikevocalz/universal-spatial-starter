import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { quoteGrocerySubstitution, requireGrocerySubstitutions, type GrocerySelectionInput } from "../../../../../grocery-substitutions"
import { writableRestaurantCart } from "../../restaurant-cart-access"

export async function POST(req: MedusaRequest<GrocerySelectionInput>, res: MedusaResponse) {
  requireGrocerySubstitutions()
  const cart = await writableRestaurantCart(req, req.params.id)
  const preview = await quoteGrocerySubstitution(req, cart, req.body ?? {})
  res.set("Cache-Control", "private, no-store")
  res.json({ preview })
}
