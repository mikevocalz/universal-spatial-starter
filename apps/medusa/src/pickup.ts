// Showroom and curbside pickup on Medusa core: the showroom is a stock
// location with a "pickup" fulfillment set (src/scripts/seed.ts), the order
// reserves its stock there, and handing it over is a core fulfilment at that
// location. src/modules/pickup keeps the handover state.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import {
  createOrderFulfillmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
  updateReservationsWorkflow,
} from "@medusajs/medusa/core-flows"

import { PICKUP_MODULE } from "./modules/pickup"
import { nextPickupStatus, overReservedPieces, pickupModeFor, sharedLineDemands, stockNeeds, type PickupAction, type PickupMode, type StockNeed } from "./modules/pickup/rules"
import type PickupModuleService from "./modules/pickup/service"
import type { Pickup } from "./modules/pickup/service"

export function pickups(container: MedusaContainer): PickupModuleService {
  return container.resolve<PickupModuleService>(PICKUP_MODULE)
}

export type PickupOption = { id: string; mode: PickupMode; location_id: string; location_name: string | null }

/** The pickup options among these shipping option ids, with the stock location each one collects from. */
export async function pickupOptions(container: MedusaContainer, optionIds: (string | null | undefined)[]): Promise<Map<string, PickupOption>> {
  const ids = [...new Set(optionIds.filter((id): id is string => Boolean(id)))]
  const found = new Map<string, PickupOption>()
  if (!ids.length) return found
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "type.code", "service_zone.fulfillment_set.type", "service_zone.fulfillment_set.location.id", "service_zone.fulfillment_set.location.name"],
    filters: { id: ids },
  })
  for (const option of data as {
    id: string
    type?: { code?: string } | null
    service_zone?: { fulfillment_set?: { type?: string; location?: { id: string; name?: string } | null } | null } | null
  }[]) {
    const mode = pickupModeFor(option.type?.code)
    const location = option.service_zone?.fulfillment_set?.location
    if (!mode || !location) continue
    found.set(option.id, { id: option.id, mode, location_id: location.id, location_name: location.name ?? null })
  }
  return found
}

type Line = { quantity: number; variant_id?: string | null }

/** What these lines need from stock, per inventory item, read from Medusa's variant to inventory links (bundles need every component). */
/** Each line with the variant fields stock maths needs (inventory kit links, backorder). */
async function variantLines(container: MedusaContainer, lines: Line[]): Promise<Parameters<typeof stockNeeds>[0]> {
  const variantIds = [...new Set(lines.map((l) => l.variant_id).filter((id): id is string => Boolean(id)))]
  if (!variantIds.length) return []
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "manage_inventory", "allow_backorder", "inventory_items.inventory_item_id", "inventory_items.required_quantity"],
    filters: { id: variantIds },
  })
  const byId = new Map((data as { id: string }[]).map((v) => [v.id, v]))
  return lines.map((l) => ({ quantity: Number(l.quantity), variant: (l.variant_id ? byId.get(l.variant_id) : null) as never }))
}

export async function needsFor(container: MedusaContainer, lines: Line[]): Promise<StockNeed[]> {
  return stockNeeds(await variantLines(container, lines))
}

/**
 * Refuses a bag whose lines, each fine on its own, could together be reserved
 * past what a location holds of a piece they share (see overReservedPieces).
 */
export async function assertSharedStock(container: MedusaContainer, salesChannelId: string | null | undefined, lines: Line[]): Promise<void> {
  if (!salesChannelId) return
  const perLine = sharedLineDemands(await variantLines(container, lines))
  const demands = perLine.flat()
  if (!demands.length) return
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "sales_channel", fields: ["stock_locations.id"], filters: { id: salesChannelId } })
  const locations = ((data[0] as { stock_locations?: ({ id: string } | null)[] } | undefined)?.stock_locations ?? []).flatMap((l) => (l ? [l.id] : []))
  const inventory = container.resolve(Modules.INVENTORY)
  const spare = new Map<string, number>()
  for (const item of new Set(demands.map((d) => d.inventory_item_id))) {
    const levels = await inventory.listInventoryLevels({ inventory_item_id: item, location_id: locations })
    for (const level of levels) {
      spare.set(`${level.location_id}:${item}`, Number(await inventory.retrieveAvailableQuantity(item, [level.location_id])))
    }
  }
  if (overReservedPieces(perLine, locations, (location, item) => spare.get(`${location}:${item}`)).length) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "We don't have enough stock to send every piece in this bag together. Lower a quantity, or remove a set or one of its pieces.",
    )
  }
}

/** The needs that this location cannot cover from what is neither reserved nor gone. */
export async function shortAt(container: MedusaContainer, locationId: string, needs: StockNeed[]): Promise<StockNeed[]> {
  const inventory = container.resolve(Modules.INVENTORY)
  const short: StockNeed[] = []
  for (const need of needs) {
    const levels = await inventory.listInventoryLevels({ inventory_item_id: need.inventory_item_id, location_id: locationId })
    const available = levels.length ? Number(await inventory.retrieveAvailableQuantity(need.inventory_item_id, [locationId])) : 0
    if (available < need.quantity) short.push({ inventory_item_id: need.inventory_item_id, quantity: need.quantity - available })
  }
  return short
}

export const notInShowroom = (locationName: string | null) =>
  new MedusaError(
    MedusaError.Types.NOT_ALLOWED,
    `Some of these pieces are not in stock at ${locationName ?? "the showroom"} for pickup. Choose delivery, or remove them from the bag.`,
  )

/** The lock every read-then-write on one location's pickup stock, or one pickup record, takes (Locking Module). */
export function withPickupLock<T>(container: MedusaContainer, keys: string | string[], job: () => Promise<T>): Promise<T> {
  return container.resolve(Modules.LOCKING).execute(keys, job, { timeout: 10 })
}

type PlacedOrder = {
  id: string
  items?: ({ id: string; quantity: number; variant_id?: string | null } | null)[] | null
  shipping_methods?: ({ shipping_option_id?: string | null; data?: Record<string, unknown> | null } | null)[] | null
}

/**
 * Moves an order's reservations to the pickup location when it has the stock
 * free. Reservations Medusa made elsewhere (cart completion reserves at any
 * location of the sales channel, @medusajs/core-flows
 * dist/cart/utils/prepare-confirm-inventory-input.js) are moved; when the
 * location cannot cover one, it stays where it is and the record says the
 * stock must be transferred first. Returns whether a transfer is still needed.
 */
export async function assignPickupStock(container: MedusaContainer, orderId: string, locationId: string): Promise<boolean> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const inventory = container.resolve(Modules.INVENTORY)
  const { data } = await query.graph({ entity: "order", fields: ["id", "items.id"], filters: { id: orderId } })
  const lineIds = ((data[0] as PlacedOrder | undefined)?.items ?? []).flatMap((i) => (i ? [i.id] : []))
  if (!lineIds.length) return false
  const reservations = await inventory.listReservationItems({ line_item_id: lineIds })
  const elsewhere = reservations.filter((r) => r.location_id !== locationId)
  if (!elsewhere.length) return false
  return withPickupLock(container, `pickup-stock:${locationId}`, async () => {
    const movable = []
    let needsTransfer = false
    for (const reservation of elsewhere) {
      const short = await shortAt(container, locationId, [{ inventory_item_id: reservation.inventory_item_id, quantity: Number(reservation.quantity) }])
      if (short.length) needsTransfer = true
      else movable.push({ id: reservation.id, location_id: locationId })
    }
    // One at a time: each move changes what the next check reads.
    for (const update of movable) await updateReservationsWorkflow(container).run({ input: { updates: [update] } })
    return needsTransfer
  })
}

/** Records a pickup order once, when it is placed (subscriber on order.placed). */
export async function registerPickupOrder(container: MedusaContainer, orderId: string): Promise<Pickup | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "shipping_methods.shipping_option_id", "shipping_methods.data"],
    filters: { id: orderId },
  })
  const order = data[0] as PlacedOrder | undefined
  if (!order) return null
  const methods = (order.shipping_methods ?? []).filter((m): m is NonNullable<typeof m> => Boolean(m))
  const options = await pickupOptions(container, methods.map((m) => m.shipping_option_id))
  const method = methods.find((m) => m.shipping_option_id && options.has(m.shipping_option_id))
  if (!method) return null
  const option = options.get(method.shipping_option_id!)!
  const service = pickups(container)
  return withPickupLock(container, `pickup-order:${orderId}`, async () => {
    const [existing] = (await service.listPickupOrders({ order_id: orderId })) as unknown as Pickup[]
    if (existing) return existing
    const needsTransfer = await assignPickupStock(container, orderId, option.location_id)
    // Checked at checkout already; normalised here the same way for the desk.
    const vehicle = option.mode === "curbside" && typeof method.data?.vehicle === "string" ? method.data.vehicle.replace(/\s+/g, " ").trim() : null
    return (await service.createPickupOrders({
      order_id: orderId,
      location_id: option.location_id,
      mode: option.mode,
      vehicle,
      needs_transfer: needsTransfer,
    })) as unknown as Pickup
  })
}

const STAMP: Partial<Record<PickupAction, "ready_at" | "arrived_at" | "collected_at">> = {
  ready: "ready_at",
  arrived: "arrived_at",
  collected: "collected_at",
}

/**
 * Moves a pickup on. "collected" hands the order over: a core fulfilment of
 * every unfulfilled line at the pickup location (stock leaves that location's
 * level and the reservation is released), marked delivered at once. Each step
 * is recorded before the next, so a retried request resumes and never
 * fulfils twice.
 */
export async function advancePickup(container: MedusaContainer, pickupId: string, action: PickupAction): Promise<Pickup> {
  const service = pickups(container)
  return withPickupLock(container, `pickup:${pickupId}`, async () => {
    const [pickup] = (await service.listPickupOrders({ id: pickupId })) as unknown as Pickup[]
    if (!pickup) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Pickup not found")
    const next = nextPickupStatus(pickup.status, action, pickup.mode)
    if (!next) return pickup
    if (next === "collected") {
      let current = pickup
      if (current.needs_transfer) {
        current = { ...current, needs_transfer: await assignPickupStock(container, current.order_id, current.location_id) }
        await service.updatePickupOrders({ id: current.id, needs_transfer: current.needs_transfer })
        if (current.needs_transfer) {
          throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Transfer this order's stock to the pickup location before handing it over.")
        }
      }
      let fulfillmentId = current.fulfillment_id
      if (!fulfillmentId) {
        const items = await unfulfilledItems(container, current.order_id)
        if (!items.length) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order has nothing left to hand over.")
        const { result } = await createOrderFulfillmentWorkflow(container).run({
          input: { order_id: current.order_id, location_id: current.location_id, items },
        })
        fulfillmentId = result.id
        await service.updatePickupOrders({ id: current.id, fulfillment_id: fulfillmentId })
      }
      await markOrderFulfillmentAsDeliveredWorkflow(container).run({ input: { orderId: current.order_id, fulfillmentId } })
    }
    const stamp = STAMP[action]
    return (await service.updatePickupOrders({ id: pickup.id, status: next, ...(stamp ? { [stamp]: new Date() } : {}) })) as unknown as Pickup
  })
}

async function unfulfilledItems(container: MedusaContainer, orderId: string): Promise<{ id: string; quantity: number }[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "items.id", "items.quantity", "items.detail.fulfilled_quantity"],
    filters: { id: orderId },
  })
  const items = ((data[0] as { items?: ({ id: string; quantity: number; detail?: { fulfilled_quantity?: number } | null } | null)[] } | undefined)?.items ?? [])
  return items.flatMap((item) => {
    if (!item) return []
    const left = Number(item.quantity) - Number(item.detail?.fulfilled_quantity ?? 0)
    return left > 0 ? [{ id: item.id, quantity: left }] : []
  })
}

/** A pickup with what the customer and the desk need beside it: the location and the order's number. */
export async function describePickups(container: MedusaContainer, rows: Pickup[]) {
  if (!rows.length) return []
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: locations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name", "address.address_1", "address.city", "address.province", "address.postal_code"],
    filters: { id: [...new Set(rows.map((r) => r.location_id))] },
  })
  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "display_id", "email", "status"],
    filters: { id: rows.map((r) => r.order_id) },
  })
  const locationById = new Map((locations as { id: string }[]).map((l) => [l.id, l]))
  const orderById = new Map((orders as { id: string }[]).map((o) => [o.id, o]))
  return rows.map((row) => ({ ...row, location: locationById.get(row.location_id) ?? null, order: orderById.get(row.order_id) ?? null }))
}
