import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { SquareApiError } from "../../../../modules/square-sync/api"
import { createSquareBusinessApi } from "../../../../modules/square-sync/business-api"
import { PosError, staffAt } from "../../../../modules/square-sync/pos"
import { squareSyncDb, squareTokenBroker } from "../../../../square-sync"
import { actorId, handle, ids, parse } from "../../square-pos/http"

const reschedule = z.object({
  location_id: ids.location,
  booking_id: ids.location,
  booking_version: z.number().int().min(0).max(2_147_483_647),
  start_at: z.string().datetime({ offset: true }),
}).strict()

/** Opt-in Square Sandbox mutation; no local appointment or calendar write. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "private, no-store")
  return handle(res, async () => {
    const userId = actorId(req)
    if (process.env.SQUARE_SANDBOX_APPOINTMENT_RESCHEDULE !== "1") {
      throw new PosError("not_found", "Square appointment rescheduling is not enabled.")
    }
    const input = parse(reschedule, req.body)
    const staff = await staffAt(squareSyncDb(req.scope), userId, input.location_id, "manage_staff")
    const broker = squareTokenBroker(req.scope)
    if (!broker) throw new PosError("square_unavailable", "Square credentials are not available.")
    const api = createSquareBusinessApi({ getAccessToken: (merchant, scopes) => broker.token(merchant, scopes) })
    try {
      return await api.rescheduleAppointment(staff.merchantId, {
        locationId: staff.squareLocationId,
        bookingId: input.booking_id,
        version: input.booking_version,
        startAt: input.start_at,
      })
    } catch (error) {
      if (error instanceof SquareApiError && error.code === "INVALID_RESCHEDULE") throw new PosError("invalid_input", "Choose a valid future appointment time.")
      if (error instanceof SquareApiError && error.status === 404) throw new PosError("not_found", "Appointment not found.")
      if (error instanceof SquareApiError && error.status === 409) throw new PosError("conflict", "Refresh the appointment and its available times before rescheduling.")
      throw error
    }
  })
}
