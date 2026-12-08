import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { squareSyncDb } from "../../../square-sync"
import { parseSalesOrderIds, posSalespeople } from "../../../salespeople"

// This is an Admin route: Medusa authenticates staff and Admin API keys before
// invoking it. Store and vendor sessions cannot read the POS attribution.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store")
  const ids = parseSalesOrderIds(req.query.ids)
  if (!ids) {
    res.status(400).json({ message: "Provide up to 21 order IDs." })
    return
  }
  const db = squareSyncDb(req.scope)
  const salespeople = await posSalespeople(db, ids, (ids) =>
    req.scope.resolve(Modules.USER).listUsers({ id: ids }, { select: ["id", "first_name", "last_name"], take: ids.length })
  )
  res.json({ salespeople })
}
