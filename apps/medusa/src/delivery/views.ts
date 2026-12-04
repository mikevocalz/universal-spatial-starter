// What staff and customers see of a dispatch. Customer views carry no driver
// name, staff identity or note; staff views add what the queue needs to act.
import type { MedusaContainer } from "@medusajs/framework/types"

import type { Dispatch, TimelineEvent } from "../modules/delivery-dispatch/service"
import { cancelRule, isDispatchState, type DispatchState } from "../modules/delivery-dispatch/states"
import { dispatches } from "./runtime"

/** Customer-facing words for each state. */
const CUSTOMER_STATUS: Record<DispatchState, string> = {
  awaiting_assignment: "Preparing your delivery",
  assigned: "Driver assigned",
  picked_up: "On the way to you",
  delivered: "Delivered",
  cancelled: "Delivery cancelled",
}

const customerStatus = (status: string) => (isDispatchState(status) ? CUSTOMER_STATUS[status] : "In progress")

const iso = (value: Date | string | null | undefined) => (value ? new Date(value).toISOString() : null)

export async function trackingView(container: MedusaContainer, orderId: string) {
  const service = dispatches(container)
  const rows = await service.listDeliveryDispatches({ order_id: orderId }, { order: { created_at: "ASC" } })
  const result = []
  for (const d of rows) {
    const events = (await service.timeline(d.id)).filter((e) => e.applied && e.note !== "reassigned")
    result.push({
      id: d.id,
      method: "Local delivery",
      status: customerStatus(d.state),
      // Instants in UTC; the storefront formats them in the shopper's time zone.
      timeline: events.map((e) => ({ status: customerStatus(e.status), at: iso(e.occurred_at) })),
    })
  }
  return result
}

export function staffView(d: Dispatch, timeline?: TimelineEvent[]) {
  const rule = cancelRule(d.state)
  return {
    id: d.id,
    order_id: d.order_id,
    provider: d.provider,
    state: d.state,
    driver_id: d.driver_id,
    fulfillment_id: d.fulfillment_id,
    time_zone: d.time_zone,
    last_error: d.last_error,
    proof: d.proof,
    created_at: iso(d.created_at),
    last_event_at: iso(d.last_event_at),
    needs_attention: d.last_error === "fulfillment_failed" || (d.state === "awaiting_assignment" && !d.fulfillment_id),
    cancel: rule.cancellable ? { cancellable: true, reason: null } : { cancellable: false, reason: rule.reason },
    ...(timeline
      ? { timeline: timeline.map((e) => ({ status: e.status, at: iso(e.occurred_at), applied: e.applied, note: e.note, actor_id: e.actor_id })) }
      : {}),
  }
}
