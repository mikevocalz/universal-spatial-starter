import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { PAYLOAD_SYNC_ALL_EVENT } from "../../../../payload-sync"

// POST /admin/payload/sync: starts the full product sync (guide step 7a).
// Admin routes need a signed-in Medusa user. The sync runs in the
// payload-sync-all subscriber; its report goes to the server log.
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const eventBus = req.scope.resolve(Modules.EVENT_BUS)
  await eventBus.emit({ name: PAYLOAD_SYNC_ALL_EVENT, data: {} })
  res.status(202).json({ message: "Syncing products to Payload." })
}
