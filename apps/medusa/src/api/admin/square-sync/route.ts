import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { squareEnvironment } from "../../../modules/square-sync/environment"
import { connectBinding, overview } from "../../../modules/square-sync/engine"
import { audit, PosError, setStaffRole } from "../../../modules/square-sync/pos"
import { squareCatalogApi, squareSyncDb, squareSyncWebhookConfig, squareCatalogBroker } from "../../../square-sync"
import { actorId, handle, managedBindings, parse } from "../../../api/admin/square-pos/http"

// Admin API for the Square sync dashboard. Medusa authenticates every /admin
// route; these answer only for bindings the staff member manages.

/** GET /admin/square-sync: the staff member's bindings, locations, inbox and outbox counts, open conflicts and recent events. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    let webhook = false
    try {
      webhook = Boolean(squareSyncWebhookConfig())
    } catch {
      webhook = false
    }
    const db = squareSyncDb(req.scope)
    return {
      ...(await overview(db, await managedBindings(db, actorId(req)))),
      capabilities: { webhook, square_api: Boolean(squareCatalogApi(req.scope)), environment: squareEnvironment() },
    }
  })

const connectBody = z.object({
  organization_id: z.string().trim().min(1).max(128),
  merchant_id: z.string().trim().regex(/^[A-Za-z0-9_-]{1,64}$/),
})

/**
 * POST /admin/square-sync: binds a Sandbox merchant (authorized in Payload's
 * Square settings) to its organization. When Medusa can reach Payload's
 * Square host, the host must confirm that this organization holds that
 * merchant's grant. The staff member who connects becomes the
 * organization's first POS manager.
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(connectBody, req.body)
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    const broker = squareCatalogBroker(req.scope)
    if (!broker && squareEnvironment() === "production") throw new PosError("square_unavailable", "The live Square connection is not configured.")
    const managers = await db.query<{ user_id: string }>(
      `SELECT user_id FROM square_pos_staff WHERE organization_id = $1 AND role = 'manager' AND deleted_at IS NULL`,
      [input.organization_id]
    )
    if (managers.length && !managers.some((m) => m.user_id === userId)) throw new PosError("not_found", "Ask a manager of this organization to connect it.")
    const binding = await connectBinding(db, { organizationId: input.organization_id, merchantId: input.merchant_id })
    if (broker) {
      try {
        const scopes = await broker.grantedScopes(input.merchant_id)
        if (squareEnvironment() === "production" && !scopes.includes("ITEMS_READ")) throw new Error("Missing catalog permission")
      } catch {
        await db.query(`UPDATE square_binding SET state = 'disconnected', disconnected_at = now(), updated_at = now() WHERE id = $1`, [binding.id])
        throw new PosError("not_connected", "Payload's Square host does not hold this merchant's grant for that organization.")
      }
    }
    if (!managers.length) await setStaffRole(db, input.organization_id, userId, "manager")
    await audit(db, binding.id, userId, "sync.binding.connected", input.merchant_id)
    return { binding }
  })
