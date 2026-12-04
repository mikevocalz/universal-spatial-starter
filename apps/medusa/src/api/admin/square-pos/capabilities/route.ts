import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { staffAt } from "../../../../modules/square-sync/pos"
import { squareApplicationId, squareCapabilities, squareSyncApi, squareSyncDb, squareSyncWebhookConfig, squareTokenBroker, WEB_PAYMENTS_SANDBOX_SCRIPT } from "../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../api/admin/square-pos/http"

/** GET /admin/square-pos/capabilities?square_location_id=: which Square features this location may offer, and why not. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const q = parse(z.object({ square_location_id: ids.location }), req.query)
    const staff = await staffAt(squareSyncDb(req.scope), actorId(req), q.square_location_id, ["sell", "view_reports", "manage_staff"])
    const broker = squareTokenBroker(req.scope)
    let granted: string[] = []
    let connected = true
    try {
      granted = broker ? await broker.grantedScopes(staff.merchantId) : []
    } catch {
      connected = false
    }
    let webhookConfigured = false
    try {
      webhookConfigured = Boolean(squareSyncWebhookConfig())
    } catch {
      webhookConfigured = false
    }
    const capabilities = squareCapabilities({ connected, granted, webhookConfigured, apiAvailable: Boolean(squareSyncApi(req.scope)) })
    const applicationId = squareApplicationId()
    const card = capabilities.find((c) => c.name === "payments_card")
    return {
      merchant_id: staff.merchantId,
      square_location_id: q.square_location_id,
      environment: "sandbox",
      capabilities,
      web_payments: card?.enabled && applicationId ? { application_id: applicationId, location_id: q.square_location_id, script_url: WEB_PAYMENTS_SANDBOX_SCRIPT } : null,
    }
  })
