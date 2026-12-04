// Dispatching an order's delivery, once.
//
// 1. A dispatch row is reserved per (order, delivery shipping method) under a
//    Locking Module lock. Its idempotency key goes to the provider, so the
//    same request sent twice books one courier (Uber keeps the key 6 hours).
// 2. The courier is booked. A clear refusal marks the dispatch failed; a lost
//    answer marks it ambiguous. An ambiguous dispatch is never retried
//    automatically and never handed to another provider: staff resend the
//    same request (same key, inside the provider's window) or mark it failed
//    after checking the provider's dashboard.
// 3. Only a booked courier becomes a Medusa fulfillment, through Medusa's own
//    createOrderFulfillmentWorkflow, with the booking as additional_data
//    (checked by src/modules/uber-direct-fulfillment).
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, generateEntityId, MedusaError } from "@medusajs/framework/utils"
import { createOrderFulfillmentWorkflow } from "@medusajs/medusa/core-flows"

import type { Dispatch } from "../modules/delivery-dispatch/service"
import { deliveryQuoteSecret } from "../modules/delivery-providers/config"
import { DeliveryProviderError, isDeliveryProviderError } from "../modules/delivery-providers/errors"
import { courierFit } from "../modules/delivery-providers/manifest"
import { majorToMinor, verifyQuote } from "../modules/delivery-providers/quote-token"
import { cancelDisclosure, type CancelDisclosure } from "../modules/delivery-providers/tracking"
import { replayUnmatchedEvents } from "./events"
import { cancelMedusaFulfillment } from "./fulfillment-sync"
import { personName, uberAddress } from "./quote"
import { dispatches, OWN_DRIVER_PROVIDER_ID, uberClient, UBER_DIRECT_PROVIDER_ID, withDispatchLock } from "./runtime"

/** How long Uber honours an idempotency key, less a margin for clock skew. */
export const IDEMPOTENCY_WINDOW_MS = 6 * 60 * 60_000 - 10 * 60_000

type Address = Parameters<typeof uberAddress>[0] & { phone?: string | null }

type OrderRow = {
  id: string
  display_id?: number | null
  customer_id?: string | null
  currency_code: string
  item_subtotal?: number | null
  shipping_address?: Address | null
  items?: ({ id: string; title?: string | null; quantity: number; variant?: { width?: number | null; length?: number | null; height?: number | null; product?: { width?: number | null; length?: number | null; height?: number | null } | null } | null } | null)[] | null
  shipping_methods?: ({ id: string; shipping_option_id?: string | null; data?: Record<string, unknown> | null } | null)[] | null
}

type Method = { id: string; shipping_option_id: string; data: Record<string, unknown> }
type Provider = Dispatch["provider"]

async function loadOrder(container: MedusaContainer, orderId: string): Promise<OrderRow> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "customer_id",
      "currency_code",
      "item_subtotal",
      "shipping_address.*",
      "items.id",
      "items.title",
      "items.quantity",
      "items.variant.width",
      "items.variant.length",
      "items.variant.height",
      "items.variant.product.width",
      "items.variant.product.length",
      "items.variant.product.height",
      "shipping_methods.id",
      "shipping_methods.shipping_option_id",
      "shipping_methods.data",
    ],
    filters: { id: orderId },
  })
  const order = data[0] as OrderRow | undefined
  if (!order) throw new MedusaError(MedusaError.Types.NOT_FOUND, `Order ${orderId} was not found.`)
  return order
}

/** The order's shipping methods that go by courier or own driver. */
async function deliveryMethods(container: MedusaContainer, order: OrderRow): Promise<(Method & { provider: Provider })[]> {
  const methods = (order.shipping_methods ?? []).filter((m): m is NonNullable<typeof m> & { shipping_option_id: string } => Boolean(m?.shipping_option_id))
  if (!methods.length) return []
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "shipping_option", fields: ["id", "provider_id"], filters: { id: methods.map((m) => m.shipping_option_id) } })
  const providerOf = new Map((data as { id: string; provider_id?: string | null }[]).map((o) => [o.id, o.provider_id]))
  return methods.flatMap((m) => {
    const providerId = providerOf.get(m.shipping_option_id)
    const provider: Provider | undefined = providerId === UBER_DIRECT_PROVIDER_ID ? "uber-direct" : providerId === OWN_DRIVER_PROVIDER_ID ? "own-driver" : undefined
    return provider ? [{ id: m.id, shipping_option_id: m.shipping_option_id, data: m.data ?? {}, provider }] : []
  })
}

async function locationAddress(container: MedusaContainer, locationId: string): Promise<{ name: string; address: Address } | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "stock_location", fields: ["id", "name", "address.*"], filters: { id: locationId } })
  const row = data[0] as { name: string; address?: Address | null } | undefined
  return row?.address ? { name: row.name, address: row.address } : undefined
}

async function update(container: MedusaContainer, id: string, patch: Partial<Dispatch>): Promise<Dispatch> {
  return (await dispatches(container).updateDeliveryDispatches({ id, ...patch } as never)) as unknown as Dispatch
}

function methodOf(order: OrderRow, dispatch: Dispatch): Method {
  const m = (order.shipping_methods ?? []).find((s) => s?.id === dispatch.shipping_method_id)
  if (!m?.shipping_option_id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The order no longer has this delivery method.")
  return { id: m.id, shipping_option_id: m.shipping_option_id, data: m.data ?? {} }
}

/** Creates the Medusa fulfillment for a booked courier or a new own-driver job. Failure leaves the booking in place. */
async function attachFulfillment(container: MedusaContainer, dispatch: Dispatch, order: OrderRow): Promise<Dispatch> {
  if (dispatch.fulfillment_id) return dispatch
  const method = methodOf(order, dispatch)
  try {
    const { result } = await createOrderFulfillmentWorkflow(container).run({
      input: {
        order_id: order.id,
        shipping_option_id: method.shipping_option_id,
        ...(dispatch.location_id ? { location_id: dispatch.location_id } : {}),
        items: (order.items ?? []).filter((i): i is NonNullable<typeof i> => Boolean(i)).map((i) => ({ id: i.id, quantity: i.quantity })),
        additional_data: {
          delivery_dispatch: {
            dispatch_id: dispatch.id,
            provider_delivery_id: dispatch.provider_delivery_id,
            quote_id: dispatch.quote_id,
            tracking_url: dispatch.tracking_url,
          },
        },
      },
    })
    return update(container, dispatch.id, { fulfillment_id: result.id, last_error: null })
  } catch (error) {
    container.resolve(ContainerRegistrationKeys.LOGGER).warn(`[delivery] fulfillment for ${dispatch.id} failed: ${(error as Error).message}`)
    return update(container, dispatch.id, { last_error: "fulfillment_failed" })
  }
}

/** Sends the courier request for a reserved dispatch. The caller holds the dispatch lock. */
async function sendCourierRequest(container: MedusaContainer, dispatch: Dispatch, order: OrderRow, now: Date): Promise<Dispatch> {
  const uber = uberClient()
  if (!uber) return update(container, dispatch.id, { state: "failed", last_error: "provider_off" })
  const pickup = dispatch.location_id ? await locationAddress(container, dispatch.location_id) : undefined
  const pickupAddress = pickup ? uberAddress(pickup.address) : undefined
  const dropoffAddress = order.shipping_address ? uberAddress(order.shipping_address) : undefined
  const fit = courierFit(
    (order.items ?? []).filter((i): i is NonNullable<typeof i> => Boolean(i)).map((i) => ({
      title: i.title ?? "Item",
      quantity: i.quantity,
      width: i.variant?.width ?? i.variant?.product?.width,
      length: i.variant?.length ?? i.variant?.product?.length,
      height: i.variant?.height ?? i.variant?.product?.height,
    })),
  )
  if (!pickup || !pickupAddress || !dropoffAddress || !pickup.address.phone || !order.shipping_address?.phone || !fit.ok || !dispatch.quote_id) {
    return update(container, dispatch.id, { state: "failed", last_error: "incomplete_order" })
  }

  await update(container, dispatch.id, {
    state: "dispatching",
    attempts: dispatch.attempts + 1,
    first_attempt_at: dispatch.first_attempt_at ?? now,
  })
  let delivery: Awaited<ReturnType<typeof uber.client.createDelivery>>
  try {
    delivery = await uber.client.createDelivery({
      quoteId: dispatch.quote_id,
      idempotencyKey: dispatch.idempotency_key,
      pickup: { name: pickup.name.slice(0, 100), address: pickupAddress, phone: pickup.address.phone },
      dropoff: { name: personName(order.shipping_address, "Customer"), address: dropoffAddress, phone: order.shipping_address.phone },
      manifestItems: fit.items,
      manifestTotalValueMinor: majorToMinor(Number(order.item_subtotal ?? 0), order.currency_code),
      externalStoreId: dispatch.location_id ?? undefined,
    })
  } catch (error) {
    if (!isDeliveryProviderError(error)) {
      // Our own failure while the request may have gone out: treat as unknown.
      return update(container, dispatch.id, { state: "ambiguous", last_error: "internal" })
    }
    // A live-mode answer means a real delivery may exist: a person must look.
    const ambiguous = error.kind === "ambiguous" || error.kind === "live_mode_refused"
    return update(container, dispatch.id, { state: ambiguous ? "ambiguous" : "failed", last_error: error.code })
  }
  // Booked. Nothing after this point may move the dispatch back to
  // ambiguous: a failure below is ours, and staff retry only attaches what is missing.
  const currencyMismatch = Boolean(delivery.currency && delivery.currency !== dispatch.currency_code.toUpperCase())
  if (currencyMismatch) {
    // Booked, but not in the order's currency: keep the booking, flag it.
    container.resolve(ContainerRegistrationKeys.LOGGER).warn(`[delivery] ${dispatch.id} was booked in ${delivery.currency}, order is ${dispatch.currency_code}`)
  }
  let booked = await update(container, dispatch.id, {
    state: "dispatched",
    provider_delivery_id: delivery.id,
    provider_status: delivery.status,
    courier_assigned: delivery.courierAssigned,
    tracking_url: delivery.trackingUrl ?? null,
    fee_minor: delivery.feeMinor ?? dispatch.fee_minor,
    last_error: currencyMismatch ? "currency_mismatch" : null,
  })
  booked = await attachFulfillment(container, booked, order)
  try {
    await replayUnmatchedEvents(container, booked)
  } catch (error) {
    // The early events stay recorded as unmatched; Uber's next status event moves the dispatch on.
    container.resolve(ContainerRegistrationKeys.LOGGER).warn(`[delivery] replaying early events for ${booked.id} failed: ${(error as Error).message}`)
  }
  return (await dispatches(container).dispatch(booked.id))!
}

/**
 * Dispatches every courier or own-driver delivery on an order, once. Safe to
 * call again for the same order (a replayed order.placed event): an existing
 * dispatch is returned as it is, whatever state it is in.
 */
export async function dispatchOrder(container: MedusaContainer, orderId: string, now = new Date()): Promise<Dispatch[]> {
  const order = await loadOrder(container, orderId)
  const methods = await deliveryMethods(container, order)
  const results: Dispatch[] = []
  for (const method of methods) {
    results.push(
      await withDispatchLock(container, `${order.id}:${method.id}`, async () => {
        const service = dispatches(container)
        const [existing] = (await service.listDeliveryDispatches({ order_id: order.id, shipping_method_id: method.id })) as unknown as Dispatch[]
        if (method.provider === "own-driver") {
          const row =
            existing ??
            ((await service.createDeliveryDispatches({
              id: generateEntityId(undefined, "ddsp"),
              order_id: order.id,
              shipping_method_id: method.id,
              provider: "own-driver",
              state: "awaiting_assignment",
              currency_code: order.currency_code,
              idempotency_key: "own-driver",
            } as never)) as unknown as Dispatch)
          return attachFulfillment(container, row, order)
        }
        if (existing && existing.state !== "pending") return existing
        const check = verifyQuote(method.data.quote_token, deliveryQuoteSecret(), { currency: order.currency_code, now: new Date(0) })
        const id = existing?.id ?? generateEntityId(undefined, "ddsp")
        const row =
          existing ??
          ((await service.createDeliveryDispatches({
            id,
            order_id: order.id,
            shipping_method_id: method.id,
            provider: "uber-direct",
            state: check.ok ? "pending" : "failed",
            last_error: check.ok ? null : `quote_${check.reason}`,
            quote_id: check.ok ? check.claims.quoteId : null,
            fee_minor: check.ok ? check.claims.amountMinor : null,
            location_id: check.ok ? check.claims.locationId : null,
            currency_code: order.currency_code,
            idempotency_key: id,
          } as never)) as unknown as Dispatch)
        if (row.state !== "pending") return row
        return sendCourierRequest(container, row, order, now)
      }),
    )
  }
  return results
}

export async function lockedDispatch<T>(container: MedusaContainer, dispatchId: string, job: (dispatch: Dispatch) => Promise<T>): Promise<T> {
  const first = await dispatches(container).dispatch(dispatchId)
  if (!first) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That dispatch does not exist.")
  return withDispatchLock(container, `${first.order_id}:${first.shipping_method_id}`, async () => job((await dispatches(container).dispatch(dispatchId))!))
}

/**
 * Staff recovery from the dispatch queue.
 * - booked but no Medusa fulfillment: create it.
 * - ambiguous: resend the same request with the same idempotency key, only
 *   while the provider still honours it; otherwise refuse and ask staff to check.
 * - failed: the provider created nothing, so book again with a new key.
 */
export async function retryDispatch(container: MedusaContainer, dispatchId: string, now = new Date()): Promise<Dispatch> {
  return lockedDispatch(container, dispatchId, async (dispatch) => {
    const order = await loadOrder(container, dispatch.order_id)
    if ((dispatch.state === "dispatched" || dispatch.state === "awaiting_assignment") && !dispatch.fulfillment_id) {
      return attachFulfillment(container, dispatch, order)
    }
    if (dispatch.provider !== "uber-direct") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "There is nothing to retry for this delivery.")
    if (dispatch.state === "ambiguous" || dispatch.state === "dispatching") {
      const first = dispatch.first_attempt_at ? new Date(dispatch.first_attempt_at).getTime() : now.getTime()
      if (now.getTime() - first > IDEMPOTENCY_WINDOW_MS) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "Uber Direct no longer recognises this request, so resending it could book a second courier. Check the Uber Direct dashboard for this order, then mark the dispatch failed if no delivery exists.",
        )
      }
      return sendCourierRequest(container, dispatch, order, now)
    }
    if (dispatch.state === "failed") {
      const requoted = await requote(container, dispatch, order)
      const key = `${dispatch.id}_${dispatch.attempts + 1}`
      const ready = await update(container, dispatch.id, { ...requoted, idempotency_key: key, first_attempt_at: null, state: "pending" })
      return sendCourierRequest(container, ready, order, now)
    }
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `A ${dispatch.state} delivery cannot be retried.`)
  })
}

async function requote(container: MedusaContainer, dispatch: Dispatch, order: OrderRow): Promise<Partial<Dispatch>> {
  const uber = uberClient()
  const pickup = dispatch.location_id ? await locationAddress(container, dispatch.location_id) : undefined
  const dropoff = order.shipping_address ? uberAddress(order.shipping_address) : undefined
  if (!uber || !pickup || !dropoff) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Courier delivery cannot be quoted for this order.")
  try {
    const quote = await uber.client.quote({
      pickup: uberAddress(pickup.address)!,
      dropoff,
      pickupPhone: pickup.address.phone ?? undefined,
      dropoffPhone: order.shipping_address?.phone ?? undefined,
    })
    if (quote.currency !== order.currency_code.toUpperCase()) throw new DeliveryProviderError("rejected", "currency", "Quote currency differs from the order")
    return { quote_id: quote.id, fee_minor: quote.amountMinor }
  } catch (error) {
    if (isDeliveryProviderError(error)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `A new courier quote could not be obtained (${error.code}).`)
    throw error
  }
}

/** After staff confirmed in the provider's dashboard that no delivery exists. */
export async function markDispatchFailed(container: MedusaContainer, dispatchId: string): Promise<Dispatch> {
  return lockedDispatch(container, dispatchId, async (dispatch) => {
    if (dispatch.state !== "ambiguous" && dispatch.state !== "dispatching") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only an unconfirmed dispatch can be marked failed.")
    }
    return update(container, dispatch.id, { state: "failed", last_error: "staff_marked_failed" })
  })
}

export function disclosureFor(dispatch: Dispatch): CancelDisclosure {
  return cancelDisclosure({
    provider: dispatch.provider,
    state: dispatch.state,
    providerStatus: dispatch.provider_status,
    courierAssigned: dispatch.courier_assigned,
    feeMinor: dispatch.fee_minor,
    currency: dispatch.currency_code,
  })
}

/**
 * Cancels a delivery after staff saw the fee disclosure. When a fee may
 * apply, `acknowledgedFeeMinor` must equal the disclosed amount, so a stale
 * screen cannot confirm a different fee.
 */
export async function cancelDispatch(
  container: MedusaContainer,
  dispatchId: string,
  input: { acknowledgedFeeMinor?: number; actorId: string },
): Promise<Dispatch> {
  return lockedDispatch(container, dispatchId, async (dispatch) => {
    let current = dispatch
    // Refresh from Uber first: the disclosure must reflect where the courier is now.
    const uber = current.provider === "uber-direct" && current.provider_delivery_id ? uberClient() : undefined
    if (uber && current.provider_delivery_id) {
      try {
        const live = await uber.client.getDelivery(current.provider_delivery_id)
        current = await update(container, current.id, { provider_status: live.status, courier_assigned: live.courierAssigned })
      } catch (error) {
        if (!isDeliveryProviderError(error)) throw error
      }
    }
    const disclosure = disclosureFor(current)
    if (!disclosure.cancellable) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, disclosure.reason)
    if (disclosure.requiresAcknowledgement && input.acknowledgedFeeMinor !== disclosure.feeMinor) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Confirm the courier fee shown before cancelling.")
    }
    if (uber && current.provider_delivery_id) {
      try {
        await uber.client.cancelDelivery(current.provider_delivery_id)
      } catch (error) {
        if (isDeliveryProviderError(error)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, error.message)
        throw error
      }
    }
    const cancelled = await update(container, current.id, {
      state: "cancelled",
      provider_status: current.provider === "uber-direct" ? "canceled" : current.provider_status,
      cancel_fee_minor: disclosure.feeMinor,
      cancel_acknowledged_by: input.actorId,
    })
    await cancelMedusaFulfillment(container, cancelled)
    return cancelled
  })
}

export { loadOrder }
