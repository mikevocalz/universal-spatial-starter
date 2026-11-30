import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

import { infraProbeEnabled } from "../../../infra-probe/enabled"
import { PROBE_WORKFLOWS } from "../../../workflows/infra-probe"

type Body = { workflow: keyof typeof PROBE_WORKFLOWS; ref: string; waitMs?: number }

// Test fixture (src/infra-probe/enabled.ts): starts a probe workflow here and,
// with waitMs, waits for it to finish, wherever it finishes.
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  if (!infraProbeEnabled()) return res.sendStatus(404)
  const { workflow, ref, waitMs } = req.body as Body
  const definition = PROBE_WORKFLOWS[workflow]
  if (!definition) return res.status(400).json({ message: "unknown probe workflow" })
  const engine = req.scope.resolve(Modules.WORKFLOW_ENGINE)
  const workflowId = definition.getName()
  const transactionId = `probe-${ref}`

  const finished = waitMs
    ? new Promise<{ state: string; result?: unknown }>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("timed out waiting for the workflow")), waitMs)
        void engine.subscribe({
          workflowId,
          transactionId,
          subscriberId: `probe-wait-${ref}`,
          subscriber: (event: { eventType: string; state?: string; result?: unknown }) => {
            if (event.eventType !== "onFinish") return
            clearTimeout(timer)
            resolve({ state: String(event.state), result: event.result })
          },
        })
      })
    : undefined

  // `run` returns when the transaction stops on this process: finished, or
  // waiting for a retry or a timeout that a pg-boss job will pick up.
  const { transaction } = await engine.run(workflowId, { input: { ref }, transactionId, throwOnError: false })
  const started = { transactionId, state: transaction.getFlow().state, pid: process.pid }
  if (!finished) return res.json(started)
  try {
    res.json({ ...started, finished: await finished })
  } catch (error) {
    res.status(504).json({ ...started, message: (error as Error).message })
  } finally {
    await engine.unsubscribe({ workflowId, transactionId, subscriberOrId: `probe-wait-${ref}` })
  }
}
