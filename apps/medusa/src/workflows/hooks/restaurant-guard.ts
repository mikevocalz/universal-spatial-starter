import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { updateLineItemInCartWorkflow } from "@medusajs/medusa/core-flows"

import {
  assertMenuLines,
  checkedContext,
  readRestaurantContext,
  restaurant,
  restaurantEnabled,
} from "../../restaurant"
import { assertPickupSchedule, leadMinutes } from "../../modules/restaurant/prep-window"

// Restaurant checks on Medusa's cart workflows (#130). A workflow hook takes
// one handler (@medusajs/workflows-sdk dist/utils/composer/create-hook.js),
// so the add-to-cart, create-cart and complete-cart checks are called from
// the handlers that already exist (sales-channel-guard.ts and
// checkout-guards.ts); the line-item update hook is registered here.

type CartRow = {
  id: string
  currency_code?: string | null
  region_id?: string | null
  metadata?: Record<string, unknown> | null
  items?: ({ id: string; variant_id?: string | null; product_id?: string | null; quantity: unknown; unit_price?: unknown; metadata?: unknown; title?: string | null } | null)[] | null
}

/** The kitchen stock a restaurant checkout must claim (holdKitchenStock, src/restaurant-stock.ts). */
export type KitchenClaim = { cart_id: string; stock_location_id: string; lines: { variant_id?: string | null; quantity: unknown }[] }

/**
 * Before a bag becomes an order: a bag with menu items names a kitchen that
 * is open and offers the chosen mode, at a time it can make, and every menu
 * line still has valid choices at exactly the price it was added at. Reads
 * only; answers the stock the caller then claims, or null for a bag without
 * menu items.
 */
export async function assertRestaurantCheckout(container: MedusaContainer, cartId: string): Promise<KitchenClaim | null> {
  if (!restaurantEnabled()) return null
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "currency_code", "region_id", "metadata", "items.id", "items.variant_id", "items.product_id", "items.quantity", "items.unit_price", "items.metadata", "items.title"],
    filters: { id: cartId },
  })
  const cart = data[0] as CartRow | undefined
  if (!cart) return null
  const items = (cart.items ?? []).filter((i): i is NonNullable<typeof i> => Boolean(i))
  const context = readRestaurantContext(cart.metadata)
  const rules = await restaurant(container).menuRules(items.map((i) => i.product_id ?? ""))
  if (!context && !rules.items.length) return null
  if (!context) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Choose a location and how you'll get your order.")
  const { location } = await checkedContext(container, context)
  // Recheck against all current items before checkout holds or payments.
  assertPickupSchedule(context.scheduled_for, context.fulfillment_mode, leadMinutes(location.default_prep_minutes, rules.items))
  await assertMenuLines(container, cart, items)
  return { cart_id: cart.id, stock_location_id: location.stock_location_id, lines: items }
}

// Choices are part of what was priced: a menu line's metadata cannot be
// changed afterwards (Store API POST /store/carts/:id/line-items/:line_id
// accepts metadata). Quantity changes keep the custom unit price.
// Hook: @medusajs/core-flows dist/cart/workflows/update-line-item-in-cart.js, createHook("validate", { input, cart }).
updateLineItemInCartWorkflow.hooks.validate(async ({ input }, { container }) => {
  const update = (input as { update?: { metadata?: unknown } }).update
  if (!restaurantEnabled() || update?.metadata === undefined) return
  const itemId = (input as { item_id?: string }).item_id
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart", fields: ["items.id", "items.product_id"], filters: { id: input.cart_id } })
  const item = ((data[0] as CartRow | undefined)?.items ?? []).find((i) => i?.id === itemId)
  if (!item?.product_id) return
  if ((await restaurant(container).menuRules([item.product_id])).items.length) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "To change the choices, remove the item and add it again from the menu.")
  }
})
