import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { runSquareSync } from "../../../../jobs/process-square-sync"

/** POST /admin/square-sync/process: runs the inbox and outbox now instead of waiting for the next job tick. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  res.json(await runSquareSync(req.scope))
}
