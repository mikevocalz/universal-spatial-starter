import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { listReports } from "../../../../reconcile/store"

// Read-only: the reconcile job writes reports; admins only read them. Medusa
// applies its admin authentication to every route under /admin.

const DEFAULT_LIMIT = 30
const MAX_LIMIT = 100

/** GET /admin/payload/reconcile?limit=30: the newest reports, without their findings. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const raw = Number.parseInt(String(req.query.limit ?? DEFAULT_LIMIT), 10)
  const limit = Number.isFinite(raw) ? Math.min(Math.max(raw, 1), MAX_LIMIT) : DEFAULT_LIMIT
  res.json({ reports: await listReports(req.scope, limit) })
}
