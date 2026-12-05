// A kitchen's stock at checkout. Medusa reserves an order's stock at any stock
// location of the sales channel that has it (@medusajs/core-flows
// dist/cart/steps/reserve-inventory.js takes location_ids[0]), and the kitchen
// ticket moves the reservations to the chosen kitchen once the order is placed
// (src/workflows/restaurant/create-kitchen-ticket.ts). A read-only check
// before completion would let two shoppers buy the kitchen's last unit at
// once: both pass, Medusa reserves the second elsewhere, and the move puts
// both at the kitchen. So checkout claims the stock instead: under a
// transaction-scoped Postgres advisory lock per kitchen and inventory item
// (the Locking Module, src/modules/locking-postgres), it counts what is free
// at the kitchen less what other checkouts have claimed and not yet moved
// there, refuses a bag that does not fit, and writes its own claim (a
// kitchen_stock_hold) before the lock is released. The move takes the same
// lock and deletes the claim once the reservations are at the kitchen.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { availableAt, restaurant, soldOut, stockNeeds } from "./restaurant"

/** A checkout that dies without compensating stops counting after this. */
export const KITCHEN_HOLD_MINUTES = 30
const LOCK_TIMEOUT_SECONDS = 10

export const kitchenStockKey = (stockLocationId: string, inventoryItemId: string) => `kitchen-stock:${stockLocationId}:${inventoryItemId}`

type Hold = { id: string; cart_id: string; inventory_item_id: string; quantity: number }
type Reservation = { id: string; line_item_id?: string | null; inventory_item_id: string; location_id: string; quantity: unknown }

const lockKeys = (stockLocationId: string, inventoryItemIds: Iterable<string>) => [...new Set(inventoryItemIds)].map((id) => kitchenStockKey(stockLocationId, id))

/**
 * Units of each inventory item that other carts have claimed at this kitchen
 * and that are not yet reserved there. A claim stops counting as its order's
 * reservations arrive, so nothing is counted twice once they are. Reads the
 * claims before the caller reads the kitchen's level: a reservation that
 * lands in between is then counted twice for a moment, never missed.
 */
async function claimedElsewhere(container: MedusaContainer, stockLocationId: string, inventoryItemIds: string[], cartId: string): Promise<Map<string, number>> {
  const holds = ((await restaurant(container).listKitchenStockHolds({
    stock_location_id: stockLocationId,
    inventory_item_id: inventoryItemIds,
    expires_at: { $gt: new Date() },
  })) as unknown as Hold[]).filter((hold) => hold.cart_id !== cartId)
  const claimed = new Map<string, number>()
  if (!holds.length) return claimed

  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: links } = await query.graph({ entity: "order_cart", fields: ["cart_id", "order_id"], filters: { cart_id: [...new Set(holds.map((h) => h.cart_id))] } })
  const cartOfOrder = new Map((links as { cart_id: string; order_id: string }[]).map((l) => [l.order_id, l.cart_id]))
  const cartOfLine = new Map<string, string>()
  if (cartOfOrder.size) {
    const { data: orders } = await query.graph({ entity: "order", fields: ["id", "items.id"], filters: { id: [...cartOfOrder.keys()] } })
    for (const order of orders as { id: string; items?: ({ id: string } | null)[] | null }[]) {
      for (const item of order.items ?? []) if (item) cartOfLine.set(item.id, cartOfOrder.get(order.id)!)
    }
  }
  const arrived = new Map<string, number>()
  if (cartOfLine.size) {
    const reservations = (await container.resolve(Modules.INVENTORY).listReservationItems({
      line_item_id: [...cartOfLine.keys()],
      location_id: stockLocationId,
    })) as unknown as Reservation[]
    for (const r of reservations) {
      const key = `${cartOfLine.get(r.line_item_id ?? "")}:${r.inventory_item_id}`
      arrived.set(key, (arrived.get(key) ?? 0) + Number(r.quantity))
    }
  }
  for (const hold of holds) {
    const key = `${hold.cart_id}:${hold.inventory_item_id}`
    const here = arrived.get(key) ?? 0
    arrived.set(key, Math.max(0, here - hold.quantity))
    claimed.set(hold.inventory_item_id, (claimed.get(hold.inventory_item_id) ?? 0) + Math.max(0, hold.quantity - here))
  }
  return claimed
}

/** A non-binding availability preview, with the same existing checkout claims accounted for. */
export async function kitchenStockPreview(container: MedusaContainer, cartId: string, stockLocationId: string, demand: ReadonlyMap<string, number>): Promise<boolean> {
  const claimed = await claimedElsewhere(container, stockLocationId, [...demand.keys()], cartId)
  for (const [itemId, needed] of demand) {
    const free = (await availableAt(container, stockLocationId, itemId)) - (claimed.get(itemId) ?? 0)
    if (!Number.isFinite(free) || free < needed) return false
  }
  return true
}

/**
 * Checks that the kitchen can make the bag and claims the stock, as one step
 * under the kitchen's stock lock. Refuses with "… is sold out at this
 * location." Replaces the cart's earlier claim, so a retried checkout counts
 * once. Returns the claim's ids, for releaseKitchenStock when checkout fails.
 */
export async function holdKitchenStock(container: MedusaContainer, cartId: string, stockLocationId: string, lines: { variant_id?: string | null; quantity: unknown }[]): Promise<string[]> {
  const needs = await stockNeeds(container, lines)
  if (!needs.length) return []
  const service = restaurant(container)
  const itemIds = needs.map((n) => n.inventory_item_id)
  return container.resolve(Modules.LOCKING).execute(
    lockKeys(stockLocationId, itemIds),
    async () => {
      const claimed = await claimedElsewhere(container, stockLocationId, itemIds, cartId)
      for (const need of needs) {
        if ((await availableAt(container, stockLocationId, need.inventory_item_id)) - (claimed.get(need.inventory_item_id) ?? 0) < need.quantity) throw soldOut(need.title)
      }
      const earlier = (await service.listKitchenStockHolds({ cart_id: cartId })) as unknown as Hold[]
      if (earlier.length) await service.deleteKitchenStockHolds(earlier.map((h) => h.id))
      const expires_at = new Date(Date.now() + KITCHEN_HOLD_MINUTES * 60_000)
      const created = (await service.createKitchenStockHolds(
        needs.map((n) => ({ cart_id: cartId, stock_location_id: stockLocationId, inventory_item_id: n.inventory_item_id, quantity: n.quantity, expires_at })),
      )) as unknown as Hold[]
      return created.map((h) => h.id)
    },
    { timeout: LOCK_TIMEOUT_SECONDS },
  )
}

/** Drops a checkout's claim when the checkout fails. Dropping a claim only frees stock, so it needs no lock. */
export async function releaseKitchenStock(container: MedusaContainer, holdIds: string[]): Promise<void> {
  if (holdIds.length) await restaurant(container).deleteKitchenStockHolds(holdIds)
}

const cartsOfOrder = async (container: MedusaContainer, orderId: string): Promise<string[]> => {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "order_cart", fields: ["cart_id"], filters: { order_id: orderId } })
  return (data as { cart_id: string }[]).map((l) => l.cart_id)
}

/** Drops the claim of an order cancelled before its kitchen ticket moved its stock, so it stops holding the kitchen's stock. */
export async function dropOrderKitchenClaims(container: MedusaContainer, orderId: string): Promise<void> {
  const cartIds = await cartsOfOrder(container, orderId)
  if (!cartIds.length) return
  const service = restaurant(container)
  const holds = (await service.listKitchenStockHolds({ cart_id: cartIds })) as unknown as Hold[]
  await releaseKitchenStock(container, holds.map((h) => h.id))
}

/**
 * Moves an order's reservations to its kitchen and drops its cart's claim,
 * under the same lock as the claim, so a checkout never sees the stock in
 * neither place. Returns the reservations it moved and where they were.
 */
export async function settleKitchenStock(container: MedusaContainer, orderId: string, stockLocationId: string, lineItemIds: string[]): Promise<{ id: string; location_id: string }[]> {
  const inventory = container.resolve(Modules.INVENTORY)
  const service = restaurant(container)
  const cartIds = await cartsOfOrder(container, orderId)
  const list = async () => ({
    reservations: (await inventory.listReservationItems({ line_item_id: lineItemIds })) as unknown as Reservation[],
    holds: cartIds.length ? ((await service.listKitchenStockHolds({ cart_id: cartIds })) as unknown as Hold[]) : [],
  })
  const before = await list()
  const itemIds = [...before.reservations.map((r) => r.inventory_item_id), ...before.holds.map((h) => h.inventory_item_id)]
  if (!itemIds.length) return []
  return container.resolve(Modules.LOCKING).execute(
    lockKeys(stockLocationId, itemIds),
    async () => {
      const { reservations, holds } = await list()
      const away = reservations.filter((r) => r.location_id !== stockLocationId)
      if (away.length) await inventory.updateReservationItems(away.map((r) => ({ id: r.id, location_id: stockLocationId })))
      if (holds.length) await service.deleteKitchenStockHolds(holds.map((h) => h.id))
      return away.map((r) => ({ id: r.id, location_id: r.location_id }))
    },
    { timeout: LOCK_TIMEOUT_SECONDS },
  )
}
