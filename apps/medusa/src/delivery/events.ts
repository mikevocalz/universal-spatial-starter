// Timeline steps: recorded once each, applied only when they move the
// dispatch forward (src/modules/delivery-dispatch/states.ts), and mirrored
// onto Medusa's fulfillment (./fulfillment-sync.ts).
//
// Duplicates: one delivery_event row per event id; a repeat is answered
// without doing anything. Out of order: "collected" after "delivered" is
// recorded on the timeline as stale and changes nothing.
import type { MedusaContainer } from "@medusajs/framework/types"

import type { Dispatch } from "../modules/delivery-dispatch/service"
import { decideTransition, type DispatchState } from "../modules/delivery-dispatch/states"
import { syncFulfillment } from "./fulfillment-sync"
import { dispatches } from "./runtime"

export type EventOutcome = "applied" | "duplicate" | "stale" | "unchanged"

export type DispatchStep = {
  /** Stable per step, so the same step sent twice is one event. */
  eventId: string
  state: DispatchState
  occurredAt: Date
  actorId?: string | null
  /** Extra fields written with the state when the step applies. */
  patch?: { driver_id?: string | null; proof?: Record<string, unknown> | null; cancelled_by?: string | null }
}

/**
 * Applies one step to its dispatch. The caller holds the dispatch lock.
 * Medusa's fulfillment is moved before the event is saved, so a failure there
 * leaves no row and pressing the button again applies it.
 */
export async function applyStep(container: MedusaContainer, dispatch: Dispatch, step: DispatchStep): Promise<EventOutcome> {
  const service = dispatches(container)
  if (await service.event(step.eventId)) return "duplicate"
  const decision = decideTransition(dispatch.state, step.state)
  if (decision === "apply") {
    await syncFulfillment(container, dispatch, step.state)
    await service.updateDeliveryDispatches({ id: dispatch.id, state: step.state, last_event_at: step.occurredAt, last_error: null, ...step.patch })
  }
  await service.createDeliveryEvents({
    dispatch_id: dispatch.id,
    event_id: step.eventId,
    status: step.state,
    occurred_at: step.occurredAt,
    applied: decision === "apply",
    note: decision === "apply" ? null : decision,
    actor_id: step.actorId ?? null,
  })
  return decision === "apply" ? "applied" : decision
}
