import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { dispatches } from "../../../delivery/runtime"
import { staffView } from "../../../delivery/views"
import { isDispatchState, type DispatchState } from "../../../modules/delivery-dispatch/states"

// GET /admin/delivery-dispatches?state=awaiting_assignment&order_id=...&limit=50 — the delivery queue, newest first.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const raw = ([] as unknown[]).concat(req.query.state ?? []).map(String)
  const states: DispatchState[] = raw.filter(isDispatchState)
  if (states.length !== raw.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Unknown delivery state.")
  const limit = Math.min(Math.max(Number(req.query.limit ?? 50) || 50, 1), 200)
  const orderId = typeof req.query.order_id === "string" ? req.query.order_id : undefined
  const rows = await dispatches(req.scope).listDeliveryDispatches(
    { ...(states.length ? { state: states } : {}), ...(orderId ? { order_id: orderId } : {}) },
    { take: limit, order: { created_at: "DESC" } },
  )
  res.json({ dispatches: rows.map((d) => staffView(d)) })
}
