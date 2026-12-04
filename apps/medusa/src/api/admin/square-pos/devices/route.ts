import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { PosError, staffAt } from "../../../../modules/square-sync/pos"
import { squareSyncApi, squareSyncDb } from "../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../api/admin/square-pos/http"

/** GET /admin/square-pos/devices?square_location_id=: Square devices paired to the location (Devices API: DEVICES_READ, and DEVICE_CREDENTIAL_MANAGEMENT for device codes). */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const q = parse(z.object({ square_location_id: ids.location }), req.query)
    const staff = await staffAt(squareSyncDb(req.scope), actorId(req), q.square_location_id, ["sell", "view_reports"])
    const api = squareSyncApi(req.scope)
    if (!api) throw new PosError("square_unavailable", "Square credentials are not available to Medusa.")
    const [devices, codes] = await Promise.all([api.listDevices(staff.merchantId, q.square_location_id), api.listDeviceCodes(staff.merchantId, q.square_location_id)])
    // Terminal checkouts address a device by the id its paired device code reports.
    const paired = codes.filter((c) => c.status === "PAIRED" && c.device_id).map((c) => ({ id: c.device_id!, name: c.name ?? null, status: c.status ?? null, product_type: c.product_type ?? null }))
    const others = devices
      .filter((d) => !paired.some((p) => p.id === d.id))
      .map((d) => ({ id: d.id, name: d.attributes?.name ?? null, status: d.status?.category ?? null, product_type: d.attributes?.type ?? null }))
    return { devices: [...paired, ...others] }
  })
