// What staff and customers see of a dispatch. Customer views carry no driver,
// fee or error detail; staff views add what the queue needs to act.
import type { MedusaContainer } from "@medusajs/framework/types"

import type { Dispatch, TimelineEvent } from "../modules/delivery-dispatch/service"
import { minorToMajor } from "../modules/delivery-providers/quote-token"
import { disclosureFor } from "./dispatch"
import { dispatches } from "./runtime"

const PROVIDER_LABEL: Record<Dispatch["provider"], string> = { "uber-direct": "Courier", "own-driver": "Our driver" }

/** Customer-facing words for each state, in the order the timeline shows them. */
const CUSTOMER_STATUS: Record<string, string> = {
  pending: "Booking a courier",
  dispatching: "Booking a courier",
  ambiguous: "Booking a courier",
  failed: "Delivery being rearranged",
  awaiting_assignment: "Preparing your delivery",
  dispatched: "Courier booked",
  assigned: "Driver assigned",
  pickup: "Courier on the way to the store",
  pickup_complete: "Collected from the store",
  picked_up: "Collected from the store",
  dropoff: "On the way to you",
  delivered: "Delivered",
  canceled: "Delivery cancelled",
  cancelled: "Delivery cancelled",
  returned: "Returned to the store",
}

const iso = (value: Date | string | null | undefined) => (value ? new Date(value).toISOString() : null)

export async function trackingView(container: MedusaContainer, orderId: string) {
  const service = dispatches(container)
  const rows = (await service.listDeliveryDispatches({ order_id: orderId }, { order: { created_at: "ASC" } })) as unknown as Dispatch[]
  const result = []
  for (const d of rows) {
    const events = (await service.timeline(d.id)).filter((e) => e.applied)
    result.push({
      id: d.id,
      method: PROVIDER_LABEL[d.provider],
      status: CUSTOMER_STATUS[d.state] ?? "In progress",
      tracking_url: d.tracking_url,
      // Instants in UTC; the storefront formats them in the shopper's time zone.
      timeline: events.map((e) => ({ status: CUSTOMER_STATUS[e.status] ?? e.status, at: iso(e.occurred_at) })),
    })
  }
  return result
}

export function staffView(d: Dispatch, timeline?: TimelineEvent[]) {
  const disclosure = disclosureFor(d)
  const stuck = d.state === "dispatching" && d.updated_at && Date.now() - new Date(d.updated_at).getTime() > 2 * 60_000
  return {
    ...d,
    first_attempt_at: iso(d.first_attempt_at),
    last_event_at: iso(d.last_event_at),
    fee: d.fee_minor == null ? null : minorToMajor(d.fee_minor, d.currency_code),
    needs_attention: d.state === "ambiguous" || d.state === "failed" || Boolean(stuck) || d.last_error === "fulfillment_failed",
    cancel: disclosure.cancellable
      ? { cancellable: true, fee_minor: disclosure.feeMinor, fee: minorToMajor(disclosure.feeMinor, d.currency_code), requires_acknowledgement: disclosure.requiresAcknowledgement, reason: disclosure.reason }
      : { cancellable: false, reason: disclosure.reason },
    ...(timeline
      ? { timeline: timeline.map((e) => ({ status: e.status, at: iso(e.occurred_at), applied: e.applied, note: e.note, provider_event_id: e.provider_event_id })) }
      : {}),
  }
}
