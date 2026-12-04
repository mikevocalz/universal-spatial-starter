import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { createCheckout, listCheckouts } from "../../../../modules/square-sync/pos"
import { posDeps } from "../../../../square-pos"
import { squareSyncDb } from "../../../../square-sync"
import { actorId, handle, ids, page, parse } from "../../../../api/admin/square-pos/http"

const amount = z.number().int().positive().max(100_000_000)
const tender = z.discriminatedUnion("type", [
  z.object({ type: z.literal("card"), source_id: z.string().min(1).max(512), verification_token: z.string().min(1).max(2048).optional(), amount_minor: amount.optional() }).strict(),
  z.object({ type: z.literal("gift_card"), source_id: z.string().min(1).max(512), amount_minor: amount.optional() }).strict(),
  z.object({ type: z.literal("cash"), amount_tendered_minor: amount, amount_minor: amount.optional() }).strict(),
  z.object({ type: z.literal("terminal"), device_id: z.string().trim().regex(/^[A-Za-z0-9:_-]{1,128}$/) }).strict(),
  z.object({ type: z.literal("mobile_payments_sdk") }).strict(),
])
const body = z
  .object({
    cart_id: ids.medusa,
    square_location_id: ids.location,
    register_id: ids.register.optional(),
    tenders: z.array(tender).min(1).max(4),
    idempotency_key: ids.key,
    square_customer_id: z.string().trim().regex(/^[A-Za-z0-9_-]{1,191}$/).optional(),
    note: z.string().max(500).optional(),
  })
  .strict()

/** POST /admin/square-pos/checkouts: takes payment at Square for a staff cart, then creates the Medusa order once (needs sell). */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => ({ checkout: await createCheckout(posDeps(req.scope), actorId(req), parse(body, req.body)) }))

/** GET /admin/square-pos/checkouts?square_location_id=&status=&limit=&offset= */
export const GET = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const q = parse(page.extend({ square_location_id: ids.location, status: z.string().max(32).optional() }), req.query)
    return listCheckouts(squareSyncDb(req.scope), actorId(req), q.square_location_id, q)
  })
