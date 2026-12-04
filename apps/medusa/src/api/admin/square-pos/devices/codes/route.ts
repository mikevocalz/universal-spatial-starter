import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { audit, PosError, squareKey, staffAt } from "../../../../../modules/square-sync/pos"
import { squareSyncApi, squareSyncDb } from "../../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../../api/admin/square-pos/http"

const createBody = z.object({ square_location_id: ids.location, name: z.string().trim().min(1).max(128), idempotency_key: ids.key }).strict()

/**
 * POST /admin/square-pos/devices/codes (needs manage_staff): a Terminal API
 * pairing code for the location (Devices API CreateDeviceCode, permission
 * DEVICE_CREDENTIAL_MANAGEMENT). Staff type the code on the Square Terminal.
 * The code is a pairing secret: answered once, no-store, never stored or logged.
 */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    res.setHeader("Cache-Control", "no-store")
    const input = parse(createBody, req.body)
    const db = squareSyncDb(req.scope)
    const userId = actorId(req)
    const staff = await staffAt(db, userId, input.square_location_id, "manage_staff")
    const api = squareSyncApi(req.scope)
    if (!api) throw new PosError("square_unavailable", "Square credentials are not available to Medusa.")
    const code = await api.createDeviceCode(staff.merchantId, squareKey(staff.bindingId, "device-code", input.idempotency_key), {
      name: input.name,
      location_id: input.square_location_id,
    })
    if (!code.code) throw new PosError("square_unavailable", "Square did not return a pairing code.")
    await audit(db, staff.bindingId, userId, "pos.device_code.created", code.id, { square_location_id: input.square_location_id, name: input.name })
    res.status(201)
    return {
      device_code: { id: code.id, name: code.name ?? null, status: code.status ?? null, device_id: code.device_id ?? null, pair_by: code.pair_by ?? null, code: code.code },
    }
  })

/** GET /admin/square-pos/devices/codes?square_location_id= (needs manage_staff): the location's Terminal pairing codes and their status, without the codes. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    res.setHeader("Cache-Control", "no-store")
    const q = parse(z.object({ square_location_id: ids.location }), req.query)
    const staff = await staffAt(squareSyncDb(req.scope), actorId(req), q.square_location_id, "manage_staff")
    const api = squareSyncApi(req.scope)
    if (!api) throw new PosError("square_unavailable", "Square credentials are not available to Medusa.")
    const codes = await api.listDeviceCodes(staff.merchantId, q.square_location_id)
    return {
      device_codes: codes.map((c) => ({ id: c.id, name: c.name ?? null, status: c.status ?? null, device_id: c.device_id ?? null, pair_by: null })),
    }
  })
