// The merchant's own drivers: assignment, collection and proof of delivery,
// recorded by staff from the delivery queue. Every action is an event on the
// timeline and goes through the same forward-only rules, so pressing
// "Delivered" twice, or "Collected" after "Delivered", changes nothing.
import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"

import type { Dispatch } from "../modules/delivery-dispatch/service"
import { lockedDispatch } from "./dispatch"
import { applyStep, type EventOutcome } from "./events"
import { dispatches, withDriverLock } from "./runtime"

export type DeliveryProof = { recipient_name: string; delivered_at: string; note?: string }

const MAX_CLOCK_SKEW_MS = 5 * 60_000

function field(input: unknown, name: string): unknown {
  return typeof input === "object" && input !== null && name in input ? Reflect.get(input, name) : undefined
}

/**
 * Proof of delivery: who took it and when (an instant, stored in UTC). No
 * photos or contact details. The time defaults to now on the server; a time
 * given by staff needs an offset, cannot be in the future and cannot be
 * before `notBefore` (the dispatch's last step), so the timeline stays in order.
 */
export function readProof(input: unknown, now: Date, notBefore?: Date | null): DeliveryProof {
  const rawName = field(input, "recipient_name")
  const name = typeof rawName === "string" ? rawName.trim() : ""
  if (!name || name.length > 80) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter who received the delivery (up to 80 characters).")
  const rawAt = field(input, "delivered_at")
  let at = now.getTime()
  if (rawAt !== undefined) {
    // An offset is required: "2026-12-04T14:00" means different instants in different zones.
    at = typeof rawAt === "string" && /(Z|[+-]\d{2}:\d{2})$/.test(rawAt) ? Date.parse(rawAt) : NaN
    if (!Number.isFinite(at)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter when it was delivered, with its time zone.")
    if (at > now.getTime() + MAX_CLOCK_SKEW_MS) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The delivery time is in the future.")
    if (notBefore && at < notBefore.getTime()) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The delivery time is before the driver's last recorded step.")
  }
  const rawNote = field(input, "note")
  const note = typeof rawNote === "string" && rawNote.trim() ? rawNote.trim().slice(0, 200) : undefined
  return { recipient_name: name, delivered_at: new Date(at).toISOString(), ...(note ? { note } : {}) }
}

/** Assigns (or, before collection, reassigns) a driver. A driver carries at most max_open_jobs deliveries at once. */
export async function assignDriver(container: MedusaContainer, dispatchId: string, driverId: string, actorId: string | null, now = new Date()): Promise<Dispatch> {
  return lockedDispatch(container, dispatchId, async (dispatch) => {
    if (dispatch.state !== "awaiting_assignment" && dispatch.state !== "assigned") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A driver can only be assigned before the order is collected.")
    }
    const service = dispatches(container)
    if (dispatch.driver_id === driverId) return dispatch
    await withDriverLock(container, driverId, async () => {
      const driver = await service.driver(driverId)
      if (!driver?.active) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose an active driver.")
      if ((await service.openJobs(driver.id)) >= driver.max_open_jobs) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `${driver.name} already has ${driver.max_open_jobs} deliveries. Choose another driver or wait until one is delivered.`)
      }
      if (dispatch.state === "assigned") {
        // Reassignment keeps the state; the timeline records who it went to.
        // The event id counts the timeline, read under the dispatch lock.
        const step = (await service.timeline(dispatch.id)).length
        await service.updateDeliveryDispatches({ id: dispatch.id, driver_id: driver.id, last_event_at: now })
        await service.createDeliveryEvents({ dispatch_id: dispatch.id, event_id: `${dispatch.id}:reassigned:${step}`, status: "assigned", occurred_at: now, applied: true, note: "reassigned", actor_id: actorId })
      } else {
        await applyStep(container, dispatch, { eventId: `${dispatch.id}:assigned`, state: "assigned", occurredAt: now, actorId, patch: { driver_id: driver.id } })
      }
    })
    const updated = await service.dispatch(dispatch.id)
    if (!updated) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That delivery does not exist.")
    return updated
  })
}

export async function recordDriverProgress(
  container: MedusaContainer,
  dispatchId: string,
  input: { status: "picked_up" | "delivered"; proof?: unknown; actorId: string | null },
  now = new Date(),
): Promise<{ dispatch: Dispatch; outcome: EventOutcome }> {
  return lockedDispatch(container, dispatchId, async (dispatch) => {
    if (!dispatch.driver_id) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Assign a driver first.")
    if (!dispatch.fulfillment_id) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This delivery has no Medusa fulfillment yet. Retry it first.")
    const proof = input.status === "delivered" ? readProof(input.proof, now, dispatch.last_event_at ? new Date(dispatch.last_event_at) : null) : undefined
    const outcome = await applyStep(container, dispatch, {
      // One event per stage: a second "delivered" for the same dispatch is a duplicate.
      eventId: `${dispatch.id}:${input.status}`,
      state: input.status,
      occurredAt: proof ? new Date(proof.delivered_at) : now,
      actorId: input.actorId,
      ...(proof ? { patch: { proof } } : {}),
    })
    const updated = await dispatches(container).dispatch(dispatch.id)
    if (!updated) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That delivery does not exist.")
    return { dispatch: updated, outcome }
  })
}
