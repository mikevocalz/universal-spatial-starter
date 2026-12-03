import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { connectBinding, overview } from "../../../modules/square-sync/engine"
import { squareSyncApi, squareSyncDb, squareSyncWebhookConfig } from "../../../square-sync"
import { sendSyncError } from "./errors"

// Admin API for the Square sync dashboard. Medusa authenticates every /admin route.

/** GET /admin/square-sync: bindings, selected locations, inbox and outbox counts, open conflicts and recent events. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  let webhook = false
  try {
    webhook = Boolean(squareSyncWebhookConfig())
  } catch {
    webhook = false
  }
  res.json({
    ...(await overview(squareSyncDb(req.scope))),
    capabilities: { webhook, square_api: Boolean(squareSyncApi(req.scope)), environment: "sandbox" },
  })
}

const connectBody = z.object({
  organization_id: z.string().trim().min(1).max(128),
  merchant_id: z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/),
})

/** POST /admin/square-sync: binds a Sandbox merchant (authorized in Payload's Square settings) to its organization. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const body = connectBody.safeParse(req.body)
  if (!body.success) return void res.status(400).json({ message: "Give the organization and the Square merchant id." })
  try {
    const binding = await connectBinding(squareSyncDb(req.scope), { organizationId: body.data.organization_id, merchantId: body.data.merchant_id })
    res.status(200).json({ binding })
  } catch (error) {
    sendSyncError(res, error)
  }
}
