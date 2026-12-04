import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { PosError, staffAt } from "../../../../modules/square-sync/pos"
import { squareSyncApi, squareSyncDb } from "../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../api/admin/square-pos/http"

const isoTime = z.string().refine((v) => !Number.isNaN(Date.parse(v)), "timestamp")

/** GET /admin/square-pos/cash-drawer-shifts?square_location_id=&begin_time=&end_time=&cursor=: Square POS drawer shifts, read only (CASH_DRAWER_READ). */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const q = parse(z.object({ square_location_id: ids.location, begin_time: isoTime.optional(), end_time: isoTime.optional(), cursor: z.string().max(512).optional() }), req.query)
    const staff = await staffAt(squareSyncDb(req.scope), actorId(req), q.square_location_id, ["register_open_close", "view_reports"])
    const api = squareSyncApi(req.scope)
    if (!api) throw new PosError("square_unavailable", "Square credentials are not available to Medusa.")
    const page = await api.listCashDrawerShifts(staff.merchantId, q.square_location_id, q.begin_time, q.end_time, q.cursor)
    return {
      shifts: page.shifts.map((s) => ({
        id: s.id,
        state: s.state ?? "UNKNOWN",
        opened_at: s.opened_at ?? null,
        ended_at: s.ended_at ?? null,
        closed_at: s.closed_at ?? null,
        opened_cash: s.opened_cash_money ?? null,
        expected_cash: s.expected_cash_money ?? null,
        closed_cash: s.closed_cash_money ?? null,
        description: s.description ?? null,
      })),
      cursor: page.cursor ?? null,
    }
  })
