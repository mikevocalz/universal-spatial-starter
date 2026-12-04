// The merchant's own drivers: assignment, collection and proof of delivery,
// recorded by staff from the dispatch queue. Every action is an event on the
// same timeline as courier events and goes through the same forward-only
// rules, so pressing "Delivered" twice, or "Collected" after "Delivered",
// changes nothing.
import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"

import type { Dispatch, Driver } from "../modules/delivery-dispatch/service"
import { lockedDispatch } from "./dispatch"
import { applyEvent, type EventOutcome } from "./events"
import { dispatches } from "./runtime"

export type DeliveryProof = { recipient_name: string; delivered_at: string; note?: string }

const MAX_CLOCK_SKEW_MS = 5 * 60_000

/** Proof of delivery: who took it and when (an instant, stored in UTC). No photos or contact details. */
export function readProof(input: unknown, now: Date): DeliveryProof {
  const p = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>
  const name = typeof p.recipient_name === "string" ? p.recipient_name.trim() : ""
  if (!name || name.length > 80) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter who received the delivery (up to 80 characters).")
  // An offset is required: "2026-12-04T14:00" means different instants in different zones.
  const at = typeof p.delivered_at === "string" && /(Z|[+-]\d{2}:\d{2})$/.test(p.delivered_at) ? Date.parse(p.delivered_at) : NaN
  if (!Number.isFinite(at)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter when it was delivered, with its time zone.")
  if (at > now.getTime() + MAX_CLOCK_SKEW_MS) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The delivery time is in the future.")
  const note = typeof p.note === "string" && p.note.trim() ? p.note.trim().slice(0, 200) : undefined
  return { recipient_name: name, delivered_at: new Date(at).toISOString(), ...(note ? { note } : {}) }
}

function ownDriverOnly(dispatch: Dispatch): void {
  if (dispatch.provider !== "own-driver") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only local deliveries take a driver.")
}

export async function assignDriver(container: MedusaContainer, dispatchId: string, driverId: string, now = new Date()): Promise<Dispatch> {
  return lockedDispatch(container, dispatchId, async (dispatch) => {
    ownDriverOnly(dispatch)
    if (dispatch.state !== "awaiting_assignment" && dispatch.state !== "dispatched") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A driver can only be assigned before the order is collected.")
    }
    const service = dispatches(container)
    const [driver] = (await service.listDeliveryDrivers({ id: driverId })) as unknown as Driver[]
    if (!driver?.active) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose an active driver.")
    if (dispatch.driver_id === driver.id) return dispatch
    const attempt = dispatch.attempts + 1
    const updated = (await service.updateDeliveryDispatches({
      id: dispatch.id,
      driver_id: driver.id,
      attempts: attempt,
      state: "dispatched",
      last_event_at: now,
    } as never)) as unknown as Dispatch
    await service.createDeliveryEvents({
      provider: "own-driver",
      provider_event_id: `${dispatch.id}:assigned:${attempt}`,
      dispatch_id: dispatch.id,
      status: "assigned",
      occurred_at: now,
      applied: true,
    })
    return updated
  })
}

export async function recordDriverProgress(
  container: MedusaContainer,
  dispatchId: string,
  input: { status: "picked_up" | "delivered"; proof?: unknown },
  now = new Date(),
): Promise<{ dispatch: Dispatch; outcome: EventOutcome }> {
  return lockedDispatch(container, dispatchId, async (dispatch) => {
    ownDriverOnly(dispatch)
    if (!dispatch.driver_id) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Assign a driver first.")
    const proof = input.status === "delivered" ? readProof(input.proof, now) : undefined
    const occurredAt = proof ? new Date(proof.delivered_at) : now
    const outcome = await applyEvent(container, dispatch, {
      provider: "own-driver",
      // One event per stage: a second "delivered" for the same dispatch is a duplicate.
      eventId: `${dispatch.id}:${input.status}`,
      deliveryId: null,
      status: input.status,
      state: input.status,
      occurredAt,
    })
    if (proof && outcome === "applied") await dispatches(container).updateDeliveryDispatches({ id: dispatch.id, proof } as never)
    return { dispatch: (await dispatches(container).dispatch(dispatch.id))!, outcome }
  })
}
