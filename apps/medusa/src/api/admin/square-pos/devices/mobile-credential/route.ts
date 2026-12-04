import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { issueMobileCredential, PosError } from "../../../../../modules/square-sync/pos"
import { squareSyncDb, squareTokenBroker } from "../../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../../api/admin/square-pos/http"

const body = z.object({ square_location_id: ids.location }).strict()

/**
 * POST /admin/square-pos/devices/mobile-credential: the access token a staff
 * device's Square Mobile Payments SDK signs in with. Cashier or manager at the
 * location, with a register open there. The token expires in 24 hours and holds
 * only MERCHANT_PROFILE_READ, PAYMENTS_WRITE and PAYMENTS_WRITE_IN_PERSON
 * (ObtainToken short_lived + scopes, minted by Payload's Square host). It is
 * answered once with no-store and never logged, cached or stored.
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    res.setHeader("Cache-Control", "no-store")
    const input = parse(body, req.body)
    const broker = squareTokenBroker(req.scope)
    if (!broker) throw new PosError("square_unavailable", "Square credentials are not available to Medusa.")
    return issueMobileCredential(squareSyncDb(req.scope), broker, actorId(req), input.square_location_id)
  })
