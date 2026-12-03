// GET /admin/pickups: the showroom desk's queue of pickup and curbside
// orders (src/admin/routes/pickups). Staff-only through Medusa's admin
// authentication on /admin routes.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import type { Pickup } from "../../../modules/pickup/service"
import type { PickupStatus } from "../../../modules/pickup/rules"
import { describePickups, pickups } from "../../../pickup"

const STATUSES: readonly PickupStatus[] = ["preparing", "ready", "arrived", "collected", "canceled"]
const OPEN: PickupStatus[] = ["preparing", "ready", "arrived"]
const LIMIT = 100

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const raw = req.query.status
  const wanted = (Array.isArray(raw) ? raw : typeof raw === "string" ? raw.split(",") : []).filter((s): s is PickupStatus =>
    STATUSES.includes(s as PickupStatus),
  )
  const offset = Math.max(0, Number.parseInt(String(req.query.offset ?? "0"), 10) || 0)
  const [rows, count] = (await pickups(req.scope).listAndCountPickupOrders(
    { status: wanted.length ? wanted : OPEN },
    { take: LIMIT, skip: offset, order: { created_at: "ASC" } },
  )) as unknown as [Pickup[], number]
  res.json({ pickups: await describePickups(req.scope, rows), count, offset, limit: LIMIT })
}
