import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { addToCartWorkflow } from "@medusajs/medusa/core-flows"

import { readCart } from "../../../../../identity/cart"

// POST /store/carts/:id/room-lines { items: [{ variant_id, quantity }] }:
// "Add this room to bag" (Prompt 3, M6). Every piece placed in a saved room
// goes onto the cart in one add-to-cart workflow, so the room lands whole or
// not at all, with Medusa's reason (stock, a variant off sale, the sales
// channel guard in src/workflows/hooks/sales-channel-guard.ts). The body
// carries variant ids and quantities only; Medusa prices every line.
//
// The cart id is the bearer of access, as on Medusa's own store cart routes
// and /delivery-slot. A cart that belongs to a customer account also needs
// that customer's token (middlewares.ts runs `authenticate` with
// `allowUnauthenticated`), so a leaked id alone cannot fill a signed-in bag.

/** The room editor caps pieces at 60 (W7 `MAX_PLACEMENTS`); the bag caps one line at 8. */
const MAX_LINES = 60
const MAX_QUANTITY = 8
const VARIANT_ID = /^variant_[0-9A-Za-z]{10,40}$/
const CART_ID = /^cart_[0-9A-Za-z]{10,40}$/

type Item = { variant_id: string; quantity: number }

function readItems(body: unknown): Item[] {
  const items = typeof body === "object" && body !== null ? (body as { items?: unknown }).items : undefined
  if (!Array.isArray(items) || items.length === 0) throw new MedusaError(MedusaError.Types.INVALID_DATA, "items must list at least one line.")
  if (items.length > MAX_LINES) throw new MedusaError(MedusaError.Types.INVALID_DATA, `A room adds at most ${MAX_LINES} lines.`)
  const seen = new Set<string>()
  return items.map((item: unknown) => {
    const { variant_id, quantity } = (typeof item === "object" && item !== null ? item : {}) as { variant_id?: unknown; quantity?: unknown }
    if (typeof variant_id !== "string" || !VARIANT_ID.test(variant_id)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Each line needs a variant_id.")
    if (typeof quantity !== "number" || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Each quantity must be a whole number from 1 to ${MAX_QUANTITY}.`)
    }
    if (seen.has(variant_id)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Each variant may appear once; add up its quantity instead.")
    seen.add(variant_id)
    return { variant_id, quantity }
  })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const cartId = req.params.id
  if (typeof cartId !== "string" || !CART_ID.test(cartId)) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found.")
  const items = readItems(req.body)

  const cart = await req.scope
    .resolve(Modules.CART)
    .retrieveCart(cartId, { select: ["id", "customer_id", "completed_at"], relations: ["items"] })
    .catch(() => null)
  if (!cart || cart.completed_at) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found.")
  if (cart.customer_id) {
    const actor = (req as MedusaRequest & { auth_context?: { actor_id?: string } }).auth_context?.actor_id
    if (actor !== cart.customer_id) {
      // Fail closed: only a guest record (has_account false) opens without
      // its token. A lookup that fails, or an account, answers as if the
      // cart did not exist.
      const owner = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(cart.customer_id).catch(() => null)
      if (!owner || owner.has_account !== false) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found.")
    }
  }

  // addToCartWorkflow merges into lines already on the cart; keep the merged
  // quantity inside the bag's per-line cap too.
  const held = new Map<string, number>()
  for (const item of (cart.items ?? []) as { variant_id?: string | null; quantity?: unknown }[]) {
    if (item.variant_id) held.set(item.variant_id, (held.get(item.variant_id) ?? 0) + Number(item.quantity))
  }
  if (items.some((item) => (held.get(item.variant_id) ?? 0) + item.quantity > MAX_QUANTITY)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `The bag holds at most ${MAX_QUANTITY} of one piece in one material. Some of this room is already in your bag.`)
  }

  await addToCartWorkflow(req.scope).run({ input: { cart_id: cartId, items } })
  res.set("Cache-Control", "no-store")
  res.json({ cart: await readCart(req.scope, cartId) })
}
