// Opening an order's local delivery, once, and the staff actions on it.
//
// 1. When the order is placed, a dispatch row is reserved per (order,
//    own-driver shipping method) under a Locking Module lock, so a replayed
//    order.placed event opens nothing new.
// 2. The Medusa fulfillment is created at once, through Medusa's own
//    createOrderFulfillmentWorkflow, with the dispatch as additional_data
//    (checked by src/modules/own-driver-fulfillment). If that fails, the
//    dispatch keeps last_error "fulfillment_failed" and staff retry it.
// 3. Staff assign a driver and record collection and delivery
//    (./own-driver.ts), or cancel before collection.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, generateEntityId, MedusaError } from "@medusajs/framework/utils"
import { createOrderFulfillmentWorkflow } from "@medusajs/medusa/core-flows"

import type { Dispatch } from "../modules/delivery-dispatch/service"
import { cancelRule } from "../modules/delivery-dispatch/states"
import { deliverySlots, localDeliveryNotOffered } from "../white-glove"
import { applyStep } from "./events"
import { dispatches, OWN_DRIVER_PROVIDER_ID, withDispatchLock } from "./runtime"

type OrderRow = {
  id: string
  shipping_address?: { postal_code?: string | null } | null
  items?: ({ id: string; quantity: number; variant?: { product?: { shipping_profile?: { id?: string } | null } | null } | null } | null)[] | null
  shipping_methods?: ({ id: string; shipping_option_id?: string | null } | null)[] | null
  fulfillments?: ({ id: string; canceled_at?: string | Date | null; data?: Record<string, unknown> | null } | null)[] | null
}

type Method = { id: string; shipping_option_id: string }

async function loadOrder(container: MedusaContainer, orderId: string): Promise<OrderRow> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "shipping_address.postal_code",
      "items.id",
      "items.quantity",
      "items.variant.product.shipping_profile.id",
      "shipping_methods.id",
      "shipping_methods.shipping_option_id",
      "fulfillments.id",
      "fulfillments.canceled_at",
      "fulfillments.data",
    ],
    filters: { id: orderId },
  })
  const order: OrderRow | undefined = data[0]
  if (!order) throw new MedusaError(MedusaError.Types.NOT_FOUND, `Order ${orderId} was not found.`)
  return order
}

/**
 * The items this method delivers. With one shipping method that is every
 * item; with several, the items whose product is in the option's shipping
 * profile, so two methods never try to fulfill the same items.
 */
async function itemsFor(container: MedusaContainer, order: OrderRow, shippingOptionId: string): Promise<{ id: string; quantity: number }[]> {
  const items = (order.items ?? []).flatMap((i) => (i ? [i] : []))
  const methods = (order.shipping_methods ?? []).filter(Boolean)
  if (methods.length <= 1) return items.map((i) => ({ id: i.id, quantity: i.quantity }))
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "shipping_option", fields: ["id", "shipping_profile_id"], filters: { id: shippingOptionId } })
  const option: { shipping_profile_id?: string | null } | undefined = data[0]
  return items.filter((i) => option?.shipping_profile_id && i.variant?.product?.shipping_profile?.id === option.shipping_profile_id).map((i) => ({ id: i.id, quantity: i.quantity }))
}

/** Which of these shipping option ids are delivered by the store's own drivers. */
export async function ownDriverOptionIds(container: MedusaContainer, optionIds: (string | null | undefined)[]): Promise<Set<string>> {
  const ids = [...new Set(optionIds.filter((id): id is string => Boolean(id)))]
  if (!ids.length) return new Set()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "shipping_option", fields: ["id", "provider_id"], filters: { id: ids } })
  const rows: { id: string; provider_id?: string | null }[] = data
  return new Set(rows.filter((o) => o.provider_id === OWN_DRIVER_PROVIDER_ID).map((o) => o.id))
}

function postcodeOf(cart: unknown): string | null | undefined {
  if (typeof cart !== "object" || cart === null || !("shipping_address" in cart)) return undefined
  const address = cart.shipping_address
  if (typeof address !== "object" || address === null || !("postal_code" in address)) return undefined
  return typeof address.postal_code === "string" ? address.postal_code : null
}

/**
 * Local delivery is offered only where a delivery zone (the white-glove zones
 * in src/modules/delivery-slot) covers the cart's address. Checked when the
 * method is added and again when the cart completes, since the address can
 * change in between (src/workflows/hooks/checkout-guards.ts).
 */
export async function assertLocalDeliveryOffered(container: MedusaContainer, optionIds: (string | null | undefined)[], cart: unknown): Promise<void> {
  if (!(await ownDriverOptionIds(container, optionIds)).size) return
  if (!(await deliverySlots(container).zoneForPostcode(postcodeOf(cart)))) throw localDeliveryNotOffered()
}

/** The order's shipping methods its own drivers deliver. */
async function ownDriverMethods(container: MedusaContainer, order: OrderRow): Promise<Method[]> {
  const methods = (order.shipping_methods ?? []).flatMap((m) => (m?.shipping_option_id ? [{ id: m.id, shipping_option_id: m.shipping_option_id }] : []))
  const own = await ownDriverOptionIds(container, methods.map((m) => m.shipping_option_id))
  return methods.filter((m) => own.has(m.shipping_option_id))
}

async function update(container: MedusaContainer, id: string, patch: Partial<Pick<Dispatch, "fulfillment_id" | "last_error">>): Promise<Dispatch> {
  return dispatches(container).updateDeliveryDispatches({ id, ...patch })
}

/**
 * Creates the Medusa fulfillment for a dispatch, or adopts the one an earlier
 * attempt created but did not record (the provider stores the dispatch id in
 * the fulfillment's data). A failure is recorded on the dispatch, not thrown.
 */
async function attachFulfillment(container: MedusaContainer, dispatch: Dispatch, order: OrderRow): Promise<Dispatch> {
  if (dispatch.fulfillment_id) return dispatch
  const existing = (order.fulfillments ?? []).find((f) => f && !f.canceled_at && f.data?.dispatch_id === dispatch.id)
  if (existing) return update(container, dispatch.id, { fulfillment_id: existing.id, last_error: null })
  const method = (order.shipping_methods ?? []).find((m) => m?.id === dispatch.shipping_method_id)
  if (!method?.shipping_option_id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The order no longer has this delivery method.")
  let fulfillmentId: string
  try {
    const { result } = await createOrderFulfillmentWorkflow(container).run({
      input: {
        order_id: order.id,
        shipping_option_id: method.shipping_option_id,
        ...(dispatch.location_id ? { location_id: dispatch.location_id } : {}),
        items: await itemsFor(container, order, method.shipping_option_id),
        additional_data: { delivery_dispatch: { dispatch_id: dispatch.id } },
      },
    })
    fulfillmentId = result.id
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    container.resolve(ContainerRegistrationKeys.LOGGER).warn(`[delivery] fulfillment for ${dispatch.id} failed: ${message}`)
    return update(container, dispatch.id, { last_error: "fulfillment_failed" })
  }
  return update(container, dispatch.id, { fulfillment_id: fulfillmentId, last_error: null })
}

/**
 * Opens a local delivery for every own-driver method on an order, once. Safe
 * to call again for the same order (a replayed order.placed event): an
 * existing dispatch is returned as it is.
 */
export async function dispatchOrder(container: MedusaContainer, orderId: string): Promise<Dispatch[]> {
  const order = await loadOrder(container, orderId)
  const methods = await ownDriverMethods(container, order)
  if (!methods.length) return []
  // Times on the queue are shown in the delivery zone's own time zone.
  const zone = await deliverySlots(container).zoneForPostcode(order.shipping_address?.postal_code)
  const results: Dispatch[] = []
  for (const method of methods) {
    results.push(
      await withDispatchLock(container, `${order.id}:${method.id}`, async () => {
        const service = dispatches(container)
        const [existing] = await service.listDeliveryDispatches({ order_id: order.id, shipping_method_id: method.id })
        if (existing) return existing
        const row = await service.createDeliveryDispatches({
          id: generateEntityId(undefined, "ddsp"),
          order_id: order.id,
          shipping_method_id: method.id,
          provider: "own-driver",
          state: "awaiting_assignment",
          time_zone: zone?.time_zone ?? null,
        })
        return attachFulfillment(container, row, order)
      }),
    )
  }
  return results
}

export async function lockedDispatch<T>(container: MedusaContainer, dispatchId: string, job: (dispatch: Dispatch) => Promise<T>): Promise<T> {
  const service = dispatches(container)
  const first = await service.dispatch(dispatchId)
  if (!first) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That delivery does not exist.")
  return withDispatchLock(container, `${first.order_id}:${first.shipping_method_id}`, async () => {
    const current = await service.dispatch(dispatchId)
    if (!current) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That delivery does not exist.")
    return job(current)
  })
}

/** Staff recovery: creates the Medusa fulfillment that failed when the order was placed. */
export async function retryDispatch(container: MedusaContainer, dispatchId: string): Promise<Dispatch> {
  return lockedDispatch(container, dispatchId, async (dispatch) => {
    if (dispatch.fulfillment_id || dispatch.state === "cancelled") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "There is nothing to retry for this delivery.")
    }
    return attachFulfillment(container, dispatch, await loadOrder(container, dispatch.order_id))
  })
}

/** Cancels a delivery that has not been collected. The Medusa fulfillment is cancelled with it. */
export async function cancelDispatch(container: MedusaContainer, dispatchId: string, input: { actorId: string }, now = new Date()): Promise<Dispatch> {
  return lockedDispatch(container, dispatchId, async (dispatch) => {
    const rule = cancelRule(dispatch.state)
    if (!rule.cancellable) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, rule.reason)
    await applyStep(container, dispatch, {
      eventId: `${dispatch.id}:cancelled`,
      state: "cancelled",
      occurredAt: now,
      actorId: input.actorId,
      patch: { cancelled_by: input.actorId },
    })
    const cancelled = await dispatches(container).dispatch(dispatch.id)
    if (!cancelled) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That delivery does not exist.")
    return cancelled
  })
}
