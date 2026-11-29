// GET  /store/identity/cart: the signed-in customer's bag, or { cart: null }.
// POST /store/identity/cart { cart_id? }: hand over the guest cart after
// sign-in and get the customer's bag back (src/identity/cart.ts).
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { mergeGuestCart } from "../../../../identity/cart"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.set("Cache-Control", "no-store")
  res.json({ cart: await mergeGuestCart(req.scope, req.auth_context.actor_id, undefined) })
}

export const POST = async (req: AuthenticatedMedusaRequest<{ cart_id?: unknown }>, res: MedusaResponse) => {
  const cartId = req.body?.cart_id
  if (cartId !== undefined && (typeof cartId !== "string" || !/^cart_[0-9A-Za-z]{10,40}$/.test(cartId))) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "cart_id must be a cart id")
  }
  res.set("Cache-Control", "no-store")
  res.json({ cart: await mergeGuestCart(req.scope, req.auth_context.actor_id, cartId) })
}
