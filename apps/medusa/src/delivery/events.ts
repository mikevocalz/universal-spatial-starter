// Provider tracking events: recorded once each, applied only when they move
// the dispatch forward (src/modules/delivery-providers/tracking.ts), and
// mirrored onto Medusa's fulfillment (./fulfillment-sync.ts).
//
// Duplicates: one delivery_event row per provider event id; a repeat is
// answered without doing anything. Out of order: a late "pickup" after
// "delivered" is recorded on the timeline as stale and changes nothing.
// Early: an event for a delivery we have not finished recording (the webhook
// beat the create-delivery response) is kept as unmatched and replayed when
// the booking is saved.
import type { MedusaContainer } from "@medusajs/framework/types"

import type { Dispatch, TimelineEvent } from "../modules/delivery-dispatch/service"
import { decideTransition, uberStatusToState, type DispatchState } from "../modules/delivery-providers/tracking"
import type { UberStatusEvent } from "../modules/delivery-providers/webhook"
import { syncFulfillment } from "./fulfillment-sync"
import { dispatches, withDispatchLock } from "./runtime"

export type EventOutcome = "applied" | "duplicate" | "stale" | "unchanged" | "unmatched" | "unknown_status"

export type ProviderEvent = {
  provider: Dispatch["provider"]
  eventId: string
  deliveryId: string | null
  status: string
  /** Our state for the provider's status, when it has one. */
  state: DispatchState | undefined
  occurredAt: Date
  courierAssigned?: boolean
}

export function fromUber(event: UberStatusEvent): ProviderEvent {
  return {
    provider: "uber-direct",
    eventId: event.eventId,
    deliveryId: event.deliveryId,
    status: event.status,
    state: uberStatusToState(event.status),
    occurredAt: event.occurredAt,
    // Uber assigns a courier from "pickup" on; "pending" has none.
    courierAssigned: event.status !== "pending",
  }
}

async function existingEvent(container: MedusaContainer, e: ProviderEvent): Promise<TimelineEvent | undefined> {
  const [row] = (await dispatches(container).listDeliveryEvents({ provider: e.provider, provider_event_id: e.eventId })) as unknown as TimelineEvent[]
  return row
}

async function saveEvent(
  container: MedusaContainer,
  e: ProviderEvent,
  fields: { dispatch_id: string | null; applied: boolean; note: string | null },
  existingId?: string,
): Promise<void> {
  const service = dispatches(container)
  if (existingId) {
    await service.updateDeliveryEvents({ id: existingId, ...fields })
    return
  }
  try {
    await service.createDeliveryEvents({
      provider: e.provider,
      provider_event_id: e.eventId,
      provider_delivery_id: e.deliveryId,
      status: e.status,
      occurred_at: e.occurredAt,
      ...fields,
    })
  } catch (error) {
    // Unique (provider, provider_event_id): a concurrent copy got here first.
    if (!(await existingEvent(container, e))) throw error
  }
}

/**
 * Applies one event to its dispatch. The caller holds the dispatch lock.
 * Medusa's fulfillment is moved before the event is marked applied, so a
 * failure there leaves no row and the provider's retry applies it again.
 */
export async function applyEvent(container: MedusaContainer, dispatch: Dispatch, e: ProviderEvent, existingId?: string): Promise<EventOutcome> {
  if (!existingId && (await existingEvent(container, e))) return "duplicate"
  if (!e.state) {
    await saveEvent(container, e, { dispatch_id: dispatch.id, applied: false, note: "unknown_status" }, existingId)
    return "unknown_status"
  }
  const decision = decideTransition(dispatch.state, e.state)
  const newer = !dispatch.last_event_at || e.occurredAt.getTime() >= new Date(dispatch.last_event_at).getTime()
  if (decision === "apply") {
    await syncFulfillment(container, dispatch, e.state)
    await dispatches(container).updateDeliveryDispatches({
      id: dispatch.id,
      state: e.state,
      provider_status: e.status,
      last_event_at: e.occurredAt,
      ...(e.courierAssigned !== undefined ? { courier_assigned: e.courierAssigned || dispatch.courier_assigned } : {}),
    } as never)
    await saveEvent(container, e, { dispatch_id: dispatch.id, applied: true, note: null }, existingId)
    return "applied"
  }
  if (decision === "unchanged" && newer && e.status !== dispatch.provider_status) {
    // Same stage, newer detail (Uber "pending" then "pickup": a courier is now assigned).
    await dispatches(container).updateDeliveryDispatches({
      id: dispatch.id,
      provider_status: e.status,
      last_event_at: e.occurredAt,
      ...(e.courierAssigned !== undefined ? { courier_assigned: e.courierAssigned || dispatch.courier_assigned } : {}),
    } as never)
    await saveEvent(container, e, { dispatch_id: dispatch.id, applied: true, note: null }, existingId)
    return "applied"
  }
  await saveEvent(container, e, { dispatch_id: dispatch.id, applied: false, note: decision }, existingId)
  return decision === "stale" ? "stale" : "unchanged"
}

/** Entry point for a verified provider event (webhook). */
export async function recordProviderEvent(container: MedusaContainer, e: ProviderEvent): Promise<EventOutcome> {
  if (await existingEvent(container, e)) return "duplicate"
  const service = dispatches(container)
  const dispatch = e.deliveryId ? await service.dispatchForDelivery(e.provider, e.deliveryId) : undefined
  if (!dispatch) {
    await saveEvent(container, e, { dispatch_id: null, applied: false, note: "unmatched" })
    return "unmatched"
  }
  return withDispatchLock(container, `${dispatch.order_id}:${dispatch.shipping_method_id}`, async () =>
    applyEvent(container, (await service.dispatch(dispatch.id))!, e),
  )
}

/** Applies events that arrived before the booking was saved, oldest first. The caller holds the dispatch lock. */
export async function replayUnmatchedEvents(container: MedusaContainer, dispatch: Dispatch): Promise<void> {
  if (!dispatch.provider_delivery_id) return
  const service = dispatches(container)
  const waiting = (await service.listDeliveryEvents(
    { provider: dispatch.provider, provider_delivery_id: dispatch.provider_delivery_id, dispatch_id: null },
    { order: { occurred_at: "ASC" } },
  )) as unknown as TimelineEvent[]
  for (const row of waiting) {
    const current = (await service.dispatch(dispatch.id))!
    const state = dispatch.provider === "uber-direct" ? uberStatusToState(row.status) : undefined
    await applyEvent(
      container,
      current,
      {
        provider: dispatch.provider,
        eventId: row.provider_event_id,
        deliveryId: row.provider_delivery_id,
        status: row.status,
        state,
        occurredAt: new Date(row.occurred_at),
        courierAssigned: row.status !== "pending",
      },
      row.id,
    )
  }
}
