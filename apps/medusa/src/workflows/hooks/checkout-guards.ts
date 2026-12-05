// Every guard on adding a shipping method and on placing an order, in one
// place: Medusa allows one handler per workflow hook
// (@medusajs/workflows-sdk dist/utils/composer/create-hook.js, "Cannot define
// multiple hook handlers"), so white-glove, local delivery, pickup, store
// credit, digital goods, ticket holds and B2B price entitlement share these
// two.
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { addShippingMethodToCartWorkflow, completeCartWorkflow } from "@medusajs/medusa/core-flows"

import { assertEntitledPrices } from "../../b2b/price-guard"
import { assertLocalDeliveryOffered } from "../../delivery/dispatch"
import { assertDigitalBuyer } from "../../digital"
import { curbsideVehicle } from "../../modules/pickup/rules"
import { assertSharedStock, needsFor, notInShowroom, pickupOptions, shortAt } from "../../pickup"
import { holdKitchenStock, releaseKitchenStock } from "../../restaurant-stock"
import { redeemCartCredit, storeCredit } from "../../store-credit"
import { confirmCartTickets, undoCartTickets, type ConfirmedCartHold } from "../../ticketing-online"
import { assertWhiteGloveOffered, confirmWhiteGloveSlot, restoreWhiteGloveSlot, type ConfirmedSlot } from "../../white-glove"

import { assertRestaurantCheckout } from "./restaurant-guard"

type CartShape = {
  id: string
  customer_id?: string | null
  completed_at?: Date | string | null
  sales_channel_id?: string | null
  items?: ({ quantity: number; variant_id?: string | null } | null)[] | null
  shipping_methods?: ({ shipping_option_id?: string | null; data?: Record<string, unknown> | null } | null)[] | null
}

// Hook: @medusajs/core-flows dist/cart/workflows/add-shipping-method-to-cart.js,
// createHook("validate", { input, cart }).
addShippingMethodToCartWorkflow.hooks.validate(async ({ input, cart }, { container }) => {
  const options = input.options ?? []
  await assertWhiteGloveOffered(container, options.map((o) => o.id), cart)
  await assertLocalDeliveryOffered(container, options.map((o) => o.id), cart)
  // Curbside needs the car: it rides on the shipping method's `data`
  // (POST /store/carts/:id/shipping-methods { option_id, data: { vehicle } }),
  // which Medusa copies onto the order's shipping method at completion.
  const pickup = await pickupOptions(container, options.map((o) => o.id))
  for (const option of options) {
    if (pickup.get(option.id)?.mode === "curbside") curbsideVehicle(option.data)
  }
})

/**
 * A pickup order is collected from one location, so that location must hold
 * the stock when the order is placed; Medusa's own check counts stock at any
 * of the channel's locations. The order.placed subscriber then moves the
 * reservations there (src/pickup.ts, assignPickupStock). Any other bag must
 * fit each piece that several lines share (a set beside one of its pieces)
 * at one location, because Medusa checks every line on its own.
 */
async function assertStock(container: Parameters<typeof pickupOptions>[0], cart: CartShape): Promise<void> {
  // A retried completion of a placed order holds its own reservations, so
  // stock is not counted again (redeemCartCredit skips it the same way).
  if (cart.completed_at) return
  const lines = (cart.items ?? []).filter((i): i is NonNullable<typeof i> => Boolean(i))
  const methods = (cart.shipping_methods ?? []).filter((m): m is NonNullable<typeof m> => Boolean(m))
  const options = await pickupOptions(container, methods.map((m) => m.shipping_option_id))
  let pickup = false
  for (const method of methods) {
    const option = method.shipping_option_id ? options.get(method.shipping_option_id) : undefined
    if (!option) continue
    pickup = true
    if (option.mode === "curbside") curbsideVehicle(method.data)
    if ((await shortAt(container, option.location_id, await needsFor(container, lines))).length) throw notInShowroom(option.location_name)
  }
  // A pickup already sums every line at its one location above.
  if (!pickup) await assertSharedStock(container, cart.sales_channel_id, lines)
}

type Undo = { slot: ConfirmedSlot; credit: string[]; tickets: ConfirmedCartHold[]; kitchen: string[] }

// Runs inside completeCartWorkflow before the order is created and before
// payment is authorised (dist/cart/workflows/complete-cart.js), so the
// compensation runs when anything after it fails. A failure inside this
// handler undoes what the handler itself already did. Ticket holds
// (src/ticketing-online.ts) are confirmed here and sold by the order.placed
// subscriber (src/subscribers/ticketing-order.ts). A restaurant bag's claim
// on its kitchen's stock (src/restaurant-stock.ts) is taken here and dropped
// by the kitchen ticket once the reservations are at the kitchen.
completeCartWorkflow.hooks.validate(
  async ({ cart }, { container }) => {
    const c = cart as CartShape
    // Refuse stale business prices before any writes; no compensation needed.
    await assertEntitledPrices(container, c.id)
    // The address may have changed since local delivery was chosen.
    await assertLocalDeliveryOffered(container, (c.shipping_methods ?? []).map((m) => m?.shipping_option_id), cart)
    // The restaurant checks read; the stock they name is claimed below.
    const kitchenClaim = c.completed_at ? null : await assertRestaurantCheckout(container, c.id)
    await assertStock(container, c)
    if (!c.completed_at) await assertDigitalBuyer(container, c)
    const tickets = await confirmCartTickets(container, c.id)
    let slot: ConfirmedSlot = null
    let kitchen: string[] = []
    try {
      if (kitchenClaim) kitchen = await holdKitchenStock(container, kitchenClaim.cart_id, kitchenClaim.stock_location_id, kitchenClaim.lines)
      slot = await confirmWhiteGloveSlot(container, cart)
      const credit = await redeemCartCredit(container, cart as Parameters<typeof redeemCartCredit>[1])
      const undo: Undo = { slot, credit, tickets, kitchen }
      return new StepResponse(undefined, undo)
    } catch (error) {
      await restoreWhiteGloveSlot(container, slot)
      await undoCartTickets(container, tickets)
      await releaseKitchenStock(container, kitchen)
      throw error
    }
  },
  async (undo: Undo | undefined, { container }) => {
    if (!undo) return
    if (undo.credit.length) await storeCredit(container).deleteCreditEntries(undo.credit)
    await undoCartTickets(container, undo.tickets ?? [])
    await restoreWhiteGloveSlot(container, undo.slot)
    await releaseKitchenStock(container, undo.kitchen ?? [])
  },
)
