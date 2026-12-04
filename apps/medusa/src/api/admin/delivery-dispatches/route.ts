import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { dispatches } from "../../../delivery/runtime"
import { staffView } from "../../../delivery/views"
import type { Dispatch } from "../../../modules/delivery-dispatch/service"

const STATES = new Set(["pending", "dispatching", "ambiguous", "failed", "awaiting_assignment", "dispatched", "picked_up", "delivered", "cancelled", "returned"])

// GET /admin/delivery-dispatches?state=ambiguous&order_id=...&limit=50 — the dispatch queue.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const states = ([] as unknown[]).concat(req.query.state ?? []).map(String)
  if (states.some((s) => !STATES.has(s))) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Unknown dispatch state.")
  const limit = Math.min(Math.max(Number(req.query.limit ?? 50) || 50, 1), 200)
  const filters: Record<string, unknown> = {}
  if (states.length) filters.state = states
  if (typeof req.query.order_id === "string") filters.order_id = req.query.order_id
  const rows = (await dispatches(req.scope).listDeliveryDispatches(filters, { take: limit, order: { created_at: "DESC" } })) as unknown as Dispatch[]
  res.json({ dispatches: rows.map((d) => staffView(d)) })
}
