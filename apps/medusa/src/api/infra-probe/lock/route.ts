import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { infraProbeEnabled } from "../../../infra-probe/enabled"

type Body = { op: "execute" | "acquire" | "release"; key: string; ownerId?: string; expire?: number; holdMs?: number; timeout?: number }

// Test fixture (src/infra-probe/enabled.ts): the Locking Module from this process.
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!infraProbeEnabled()) return res.sendStatus(404)
  const body = req.body as Body
  const { op, key, ownerId } = body
  // Bounded, so the fixture cannot pin a connection for long.
  const holdMs = Math.min(Math.max(Number(body.holdMs) || 0, 0), 180_000)
  const expire = body.expire === undefined ? undefined : Math.min(Math.max(Number(body.expire) || 1, 1), 600)
  const timeout = body.timeout === undefined ? undefined : Math.min(Math.max(Number(body.timeout) || 1, 1), 300)
  const locking = req.scope.resolve(Modules.LOCKING)
  try {
    if (op === "execute") {
      const window = await locking.execute(
        key,
        async () => {
          const start = Date.now()
          await new Promise((resolve) => setTimeout(resolve, holdMs))
          return { start, end: Date.now() }
        },
        { timeout }
      )
      return res.json({ ok: true, ...window, pid: process.pid })
    }
    if (op === "acquire") {
      await locking.acquire(key, { ownerId, expire })
      return res.json({ ok: true, pid: process.pid })
    }
    const released = await locking.release(key, { ownerId })
    return res.json({ ok: released, pid: process.pid })
  } catch (error) {
    return res.status(409).json({ ok: false, message: (error as Error).message, pid: process.pid })
  }
}
