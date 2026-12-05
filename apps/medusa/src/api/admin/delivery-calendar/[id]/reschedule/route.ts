import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { DeliveryRescheduleError, listDeliveryRescheduleOptions, rescheduleDelivery } from "../../../../../modules/delivery-slot/reschedule"

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((day) => {
  const instant = new Date(day + "T12:00:00Z")
  return Number.isFinite(instant.getTime()) && instant.toISOString().slice(0, 10) === day
})
const change = z.object({
  date,
  window_id: z.string().regex(/^dwin_[A-Za-z0-9]{1,60}$/),
  expected_revision: z.number().int().min(0).max(2_147_483_646),
}).strict()

async function staffResponse(req: AuthenticatedMedusaRequest, res: MedusaResponse, run: () => Promise<unknown>) {
  res.setHeader("Cache-Control", "private, no-store")
  if (req.auth_context?.actor_type !== "user" || !req.auth_context.actor_id) {
    res.status(401).json({ message: "Sign in to the staff dashboard to change deliveries." })
    return
  }
  try {
    res.json(await run())
  } catch (error) {
    if (!(error instanceof DeliveryRescheduleError)) throw error
    res.status(error.status).json({ message: error.message })
  }
}

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await staffResponse(req, res, async () => {
    const input = date.safeParse(req.query.date)
    if (!input.success) throw new DeliveryRescheduleError(400, "Choose a valid delivery date.")
    return listDeliveryRescheduleOptions(req.scope, req.params.id!, input.data)
  })
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  await staffResponse(req, res, async () => {
    const input = change.safeParse(req.body)
    if (!input.success) throw new DeliveryRescheduleError(400, "Choose a valid delivery date and window, then try again.")
    return { booking: await rescheduleDelivery(req.scope, req.params.id!, input.data) }
  })
}
