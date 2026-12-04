import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { setPosCustomer } from "../../../../../../square-pos"
import { actorId, handle, parse } from "../../../../../../api/admin/square-pos/http"

const body = z.union([
  z.object({ square_customer_id: z.string().trim().regex(/^[A-Za-z0-9_-]{1,191}$/) }).strict(),
  z.object({ email: z.string().trim().email().max(320) }).strict(),
])

/** POST /admin/square-pos/carts/:id/customer: links a Square customer or sets the buyer's email (and Medusa customer, if one has it). */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => ({ cart: await setPosCustomer(req.scope, actorId(req), req.params.id as string, parse(body, req.body)) }))
