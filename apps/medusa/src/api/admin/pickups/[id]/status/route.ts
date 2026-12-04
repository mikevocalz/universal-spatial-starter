// POST /admin/pickups/:id/status { action: "ready" | "collected" }: the desk
// marks an order ready, or hands it over (a core fulfilment at the pickup
// location, src/pickup.ts advancePickup). Repeating an action is a no-op.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { advancePickup, describePickups } from "../../../../../pickup"

const ACTIONS = ["ready", "collected"] as const

export async function POST(req: MedusaRequest<{ action?: unknown }>, res: MedusaResponse) {
  const action = (req.body as { action?: unknown } | undefined)?.action
  if (!ACTIONS.includes(action as (typeof ACTIONS)[number])) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "action must be ready or collected.")
  }
  const pickup = await advancePickup(req.scope, req.params.id!, action as (typeof ACTIONS)[number])
  const [described] = await describePickups(req.scope, [pickup])
  res.json({ pickup: described })
}
