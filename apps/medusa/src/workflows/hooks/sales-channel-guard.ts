import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { addToCartWorkflow, createCartWorkflow } from "@medusajs/medusa/core-flows"

import { assertMenuLines } from "../../restaurant"
import { assertTicketLines } from "../../ticketing-online"

// Medusa 2.23.1 lets a cart take a
// variant whose product is not in the cart's sales channel, because
// add-to-cart checks stock locations for the channel
// (@medusajs/core-flows dist/cart/utils/prepare-confirm-inventory-input.js),
// not product membership. These `validate` hooks refuse it on both paths a
// line item enters a cart: add-to-cart (dist/cart/workflows/add-to-cart.js,
// createHook("validate", { input, cart })) and create-cart with items
// (dist/cart/workflows/create-carts.js, createHook("validate", { input, cart })).

export async function assertVariantsInChannel(
  container: MedusaContainer,
  salesChannelId: string | null | undefined,
  items: { variant_id?: string | null }[] | undefined,
): Promise<void> {
  const variantIds = [...new Set((items ?? []).map((i) => i.variant_id).filter((id): id is string => Boolean(id)))]
  if (!variantIds.length) return
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product.sales_channels.id"],
    filters: { id: variantIds },
  })
  for (const variant of data as { id: string; product?: { sales_channels?: ({ id: string } | null)[] | null } | null }[]) {
    const channels = (variant.product?.sales_channels ?? []).map((c) => c?.id)
    if (!salesChannelId || !channels.includes(salesChannelId)) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Variant ${variant.id} is not sold in this store.`)
    }
  }
}

// A workflow hook takes one handler, so the same hooks also refuse a ticket
// line that does not come with a live hold for the cart
// (src/ticketing-online.ts, recipe step 10), and let a menu item into a bag
// only with its choices at their exact price (src/restaurant.ts, assertMenuLines).
type PricedCart = { id?: string; sales_channel_id?: string | null; region_id?: string | null; currency_code?: string | null }

addToCartWorkflow.hooks.validate(async ({ input, cart }, { container }) => {
  await assertVariantsInChannel(container, (cart as PricedCart).sales_channel_id, input.items)
  await assertTicketLines(container, input.cart_id, input.items ?? [])
  await assertMenuLines(container, cart as PricedCart, input.items)
})

createCartWorkflow.hooks.validate(async ({ input, cart }, { container }) => {
  await assertVariantsInChannel(container, (cart as PricedCart).sales_channel_id, input.items)
  // A new cart has no hold yet, so any ticket line here is refused.
  await assertTicketLines(container, (cart as PricedCart).id ?? "", input.items ?? [])
  await assertMenuLines(container, cart as PricedCart, input.items)
})
