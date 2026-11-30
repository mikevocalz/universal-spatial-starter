import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { getReport } from "../../../../../reconcile/store"

// Report ids are generateEntityId(_, "precon") values: a prefix and a ULID.
const REPORT_ID = /^precon_[0-9A-Z]{26}$/

/** GET /admin/payload/reconcile/:id: one report with its findings. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const id = String(req.params.id ?? "")
  const report = REPORT_ID.test(id) ? await getReport(req.scope, id) : null
  if (!report) {
    res.status(404).json({ message: "No reconcile report with that id." })
    return
  }
  res.json({ report })
}
