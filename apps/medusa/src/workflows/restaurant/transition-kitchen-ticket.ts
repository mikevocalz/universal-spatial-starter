import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import {
  beginOrderEditOrderWorkflow,
  cancelBeginOrderEditWorkflow,
  cancelOrderWorkflow,
  confirmOrderEditRequestWorkflow,
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
  orderEditUpdateItemQuantityWorkflow,
  refundPaymentWorkflow,
  requestOrderEditRequestWorkflow,
} from "@medusajs/medusa/core-flows"

import { notFound, restaurant, withTicketLock } from "../../restaurant"
import { canRejectItems, isTicketAction, nextStatus, notificationFor, STATUS_TIMESTAMP, type TicketAction, type TicketStatus } from "../../modules/restaurant/kitchen-state"
import { waitingToStart } from "../../modules/restaurant/prep-window"
import { cleanNote, fromMinor, toMinor } from "../../modules/restaurant/menu"
import type { Location, Ticket, TicketEvent, TicketItem } from "../../modules/restaurant/service"
import { flushKitchenNotifications } from "./kitchen-notifications"

export type KitchenAction = TicketAction | "reject_items"

export type TransitionKitchenTicketInput = {
  ticket_id: string
  action: KitchenAction
  /** The ticket version the staff screen showed. A stale version is refused with 409. */
  expected_version: number
  /** Client-made id of this request; a retry with the same id returns the first result. */
  request_id?: string
  actor_id?: string
  reason?: string
  /** For reject_items: kitchen ticket item ids. */
  item_ids?: string[]
  now?: Date
}

export type TransitionResult = { ticket: Ticket; replayed: boolean }

const REQUEST_ID = /^[A-Za-z0-9_-]{8,80}$/

function checkInput(input: TransitionKitchenTicketInput): void {
  if (input.action !== "reject_items" && !isTicketAction(input.action)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "action must be accept, start, ready, handoff, reject, cancel or reject_items.")
  }
  if (!Number.isInteger(input.expected_version) || input.expected_version < 0) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "expected_version is required.")
  }
  if (input.request_id !== undefined && !REQUEST_ID.test(input.request_id)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "request_id must be 8 to 80 letters, digits, dashes or underscores.")
  }
  if (input.action === "reject_items" && (!Array.isArray(input.item_ids) || !input.item_ids.length)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "item_ids is required to reject items.")
  }
}

type OrderFacts = {
  id: string
  status: string
  currency_code: string
  total: unknown
  items?: ({ id: string; quantity: unknown } | null)[] | null
  fulfillments?: ({ id: string; canceled_at?: string | null; delivered_at?: string | null; shipped_at?: string | null; metadata?: Record<string, unknown> | null } | null)[] | null
  payment_collections?: ({
    payments?: ({ id: string; captures?: ({ amount: unknown } | null)[] | null; refunds?: ({ amount: unknown } | null)[] | null } | null)[] | null
  } | null)[] | null
}

async function orderFacts(container: MedusaContainer, orderId: string): Promise<OrderFacts> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "status",
      "currency_code",
      "total",
      "items.id",
      "items.quantity",
      "fulfillments.id",
      "fulfillments.canceled_at",
      "fulfillments.delivered_at",
      "fulfillments.shipped_at",
      "fulfillments.metadata",
      "payment_collections.payments.id",
      "payment_collections.payments.captures.amount",
      "payment_collections.payments.refunds.amount",
    ],
    filters: { id: orderId },
  })
  const order = data[0] as OrderFacts | undefined
  if (!order) throw notFound("Order not found")
  return order
}

/** Cancels the Medusa order: releases its stock, cancels uncaptured payments and refunds captured ones (cancelOrderWorkflow). */
async function cancelOrder(container: MedusaContainer, ticket: Ticket, actor?: string): Promise<void> {
  const order = await orderFacts(container, ticket.order_id)
  if (order.status === "canceled") return
  await cancelOrderWorkflow(container).run({ input: { order_id: ticket.order_id, ...(actor ? { canceled_by: actor } : {}) } })
}

/** Fulfils the order's remaining items from the kitchen's stock location: delivered for pickup modes, shipped for delivery. */
async function handOver(container: MedusaContainer, ticket: Ticket, items: TicketItem[], location: Location, actor?: string): Promise<void> {
  const order = await orderFacts(container, ticket.order_id)
  let fulfillment = (order.fulfillments ?? []).find((f) => f && !f.canceled_at && f.metadata?.kitchen_ticket_id === ticket.id) ?? undefined
  const lines = items.filter((i) => i.status === "active").map((i) => ({ id: i.line_item_id, quantity: i.quantity }))
  if (!fulfillment) {
    if (!lines.length) return
    const { result } = await createOrderFulfillmentWorkflow(container).run({
      input: {
        order_id: ticket.order_id,
        items: lines,
        location_id: location.stock_location_id,
        ...(actor ? { created_by: actor } : {}),
        metadata: { kitchen_ticket_id: ticket.id },
      },
    })
    fulfillment = result as unknown as NonNullable<typeof fulfillment>
  }
  if (ticket.fulfillment_mode === "delivery") {
    if (fulfillment!.shipped_at) return
    await createOrderShipmentWorkflow(container).run({
      input: { order_id: ticket.order_id, fulfillment_id: fulfillment!.id, items: lines, ...(actor ? { created_by: actor } : {}) },
    })
  } else {
    if (fulfillment!.delivered_at) return
    await markOrderFulfillmentAsDeliveredWorkflow(container).run({ input: { orderId: ticket.order_id, fulfillmentId: fulfillment!.id } })
  }
}

const sum = (values: unknown[], currency: string) => values.reduce<number>((total, v) => total + toMinor(Number(v ?? 0), currency), 0)

const KITCHEN_EDIT = "Kitchen rejected items"

/**
 * Removes rejected lines from the Medusa order with an order edit (so its
 * total, tax and stock reservations are Medusa's), then refunds whatever was
 * captured beyond the new total. An uncaptured authorisation needs no refund:
 * only the new total is left to capture.
 *
 * A retry after a failure must finish the job, so: lines already gone from
 * the order are not edited again (the refund may be all that is left); an
 * edit that fails part-way is cancelled rather than left open, because an
 * open order change blocks every later edit of the order; and a kitchen edit
 * left open by a process that died mid-way is cancelled before starting anew.
 */
async function removeLines(container: MedusaContainer, ticket: Ticket, rejected: TicketItem[], actor?: string): Promise<void> {
  const by = actor ?? undefined
  const before = await orderFacts(container, ticket.order_id)
  const quantity = new Map((before.items ?? []).flatMap((i) => (i ? [[i.id, Number(i.quantity)] as const] : [])))
  const lines = rejected.filter((i) => (quantity.get(i.line_item_id) ?? 0) > 0)
  if (lines.length) {
    // OrderChangeDTO does not type the stored description, so it is read as a plain field.
    const open = (await container.resolve(Modules.ORDER).listOrderChanges({ order_id: ticket.order_id, status: ["pending", "requested"] })) as { change_type?: string | null; description?: string | null }[]
    if (open.some((change) => change.change_type === "edit" && change.description === KITCHEN_EDIT)) {
      await cancelBeginOrderEditWorkflow(container).run({ input: { order_id: ticket.order_id } })
    }
    await beginOrderEditOrderWorkflow(container).run({ input: { order_id: ticket.order_id, ...(by ? { created_by: by } : {}), description: KITCHEN_EDIT } })
    try {
      await orderEditUpdateItemQuantityWorkflow(container).run({ input: { order_id: ticket.order_id, items: lines.map((i) => ({ id: i.line_item_id, quantity: 0 })) } })
      await requestOrderEditRequestWorkflow(container).run({ input: { order_id: ticket.order_id, ...(by ? { requested_by: by } : {}) } })
      await confirmOrderEditRequestWorkflow(container).run({ input: { order_id: ticket.order_id, ...(by ? { confirmed_by: by } : {}) } })
    } catch (error) {
      await cancelBeginOrderEditWorkflow(container).run({ input: { order_id: ticket.order_id } }).catch(() => undefined)
      throw error
    }
  }

  const order = await orderFacts(container, ticket.order_id)
  const currency = order.currency_code
  const payments = (order.payment_collections ?? []).flatMap((c) => c?.payments ?? []).filter((p): p is NonNullable<typeof p> => Boolean(p))
  const net = (p: (typeof payments)[number]) => sum((p.captures ?? []).map((c) => c?.amount), currency) - sum((p.refunds ?? []).map((r) => r?.amount), currency)
  let over = payments.reduce((total, p) => total + net(p), 0) - toMinor(Number(order.total), currency)
  for (const payment of payments) {
    if (over <= 0) break
    const amount = Math.min(over, net(payment))
    if (amount <= 0) continue
    await refundPaymentWorkflow(container).run({ input: { payment_id: payment.id, amount: fromMinor(amount, currency), ...(by ? { created_by: by } : {}) } })
    over -= amount
  }
}

/**
 * One staff action on one ticket, under the ticket's lock:
 * 1. a request_id already recorded returns the ticket as it is now (a retry);
 * 2. a stale expected_version is refused (another screen changed it);
 * 3. the action must be valid from the current status (kitchen-state.ts);
 * 4. Medusa is changed first (cancel, order edit and refund, fulfilment), each
 *    step skipping work already done, so a retry after a failure completes it;
 * 5. the ticket, its items and a timeline event are written last.
 */
export async function transitionKitchenTicket(container: MedusaContainer, input: TransitionKitchenTicketInput): Promise<TransitionResult> {
  checkInput(input)
  const service = restaurant(container)
  const result = await withTicketLock(container, input.ticket_id, async () => {
    const [ticket] = (await service.listKitchenTickets({ id: input.ticket_id })) as unknown as Ticket[]
    if (!ticket) throw notFound("Ticket not found")
    if (input.request_id) {
      const [done] = (await service.listKitchenTicketEvents({ ticket_id: ticket.id, request_id: input.request_id })) as unknown as TicketEvent[]
      if (done) return { ticket, replayed: true }
    }
    if (ticket.version !== input.expected_version) {
      throw new MedusaError(MedusaError.Types.CONFLICT, "This order changed on another screen. Refresh to see the latest.")
    }
    const [location] = (await service.listRestaurantLocations({ id: ticket.location_id })) as unknown as Location[]
    if (!location) throw notFound("Location not found")
    const items = await service.ticketItems([ticket.id])
    const reason = input.reason === undefined ? undefined : cleanNote(input.reason)
    const now = input.now ?? new Date()

    let to: TicketStatus = ticket.status
    let rejected: TicketItem[] = []
    if (input.action === "reject_items") {
      if (!canRejectItems(ticket.status)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Items can only be rejected before the order is ready.")
      const ids = new Set(input.item_ids)
      rejected = items.filter((i) => ids.has(i.id))
      if (rejected.length !== ids.size || rejected.some((i) => i.status !== "active")) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "Those items are not on this order, or were already rejected.")
      }
      if (rejected.length === items.filter((i) => i.status === "active").length) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, ticket.status === "received" ? "Reject the whole order instead." : "Cancel the whole order instead.")
      }
      await removeLines(container, ticket, rejected, input.actor_id)
    } else {
      to = nextStatus(ticket.status, input.action)
      if (input.action === "start" && waitingToStart(ticket.prep_not_before, now)) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This pickup is scheduled for later. Prep is not due yet.")
      }
      if (to === "rejected" || to === "cancelled") await cancelOrder(container, ticket, input.actor_id)
      if (to === "handed_off") await handOver(container, ticket, items, location, input.actor_id)
    }

    if (rejected.length) {
      await service.updateKitchenTicketItems(rejected.map((i) => ({ id: i.id, status: "rejected" as const, rejected_reason: reason ?? null })))
    }
    const changes: Record<string, unknown> = { id: ticket.id, version: ticket.version + 1 }
    if (to !== ticket.status) {
      changes.status = to
      changes[STATUS_TIMESTAMP[to]] = now
      if (to === "rejected" || to === "cancelled") changes.reason = reason ?? null
    }
    const updated = (await service.updateKitchenTickets(changes)) as unknown as Ticket
    const notify = to !== ticket.status ? notificationFor(to, ticket.fulfillment_mode) : undefined
    await service.createKitchenTicketEvents({
      ticket_id: ticket.id,
      action: input.action,
      from_status: ticket.status,
      to_status: to,
      actor_id: input.actor_id ?? null,
      request_id: input.request_id ?? null,
      notification_event: notify ?? null,
    })
    return { ticket: updated, replayed: false }
  })
  if (!result.replayed) await flushKitchenNotifications(container, { ticket_id: result.ticket.id }).catch(() => undefined)
  return result
}

export const transitionKitchenTicketStep = createStep("transition-kitchen-ticket", async (input: TransitionKitchenTicketInput, { container }) => {
  return new StepResponse(await transitionKitchenTicket(container, input))
})

// POST /admin/kitchen/tickets/:id/transitions. The Medusa workflows this
// calls (cancel, order edit, refund, fulfilment) each compensate themselves;
// the ticket is written only after they succeed.
export const transitionKitchenTicketWorkflow = createWorkflow("transition-kitchen-ticket", (input: TransitionKitchenTicketInput) => {
  return new WorkflowResponse(transitionKitchenTicketStep(input))
})
