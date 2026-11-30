import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { infraProbeEnabled } from "../../../infra-probe/enabled"

// Test fixture (src/infra-probe/enabled.ts): emits an event from this process.
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!infraProbeEnabled()) return res.sendStatus(404)
  const { name, data, options } = req.body as { name: string; data: unknown; options?: Record<string, unknown> }
  if (!/^infra-probe\./.test(String(name))) return res.status(400).json({ message: "probe events only" })
  await req.scope.resolve(Modules.EVENT_BUS).emit({ name, data }, options ?? {})
  res.json({ emitted: name, pid: process.pid })
}
