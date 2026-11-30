import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { infraProbeEnabled } from "../../../infra-probe/enabled"

type Body = {
  module: "caching" | "cache"
  op: "set" | "get" | "clear"
  key?: string
  tags?: string[]
  data?: Record<string, unknown>
  ttl?: number
}

// Test fixture (src/infra-probe/enabled.ts): the Caching module and the
// key-value cache module from this process.
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!infraProbeEnabled()) return res.sendStatus(404)
  const body = req.body as Body
  const { module, op, key, tags, data } = body
  const ttl = body.ttl === undefined ? undefined : Math.min(Math.max(Number(body.ttl) || 1, 1), 3600)
  if (module === "cache") {
    const cache = req.scope.resolve(Modules.CACHE)
    if (op === "set") await cache.set(key!, data, ttl)
    if (op === "clear") await cache.invalidate(key!)
    return res.json({ value: op === "get" ? await cache.get(key!) : null, pid: process.pid })
  }
  const caching = req.scope.resolve(Modules.CACHING)
  if (op === "set") await caching.set({ key: key!, data: data ?? {}, tags, ttl })
  if (op === "clear") await caching.clear({ key, tags })
  return res.json({ value: op === "get" ? await caching.get({ key, tags }) : null, pid: process.pid })
}
