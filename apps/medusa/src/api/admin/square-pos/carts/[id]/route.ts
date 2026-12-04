import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { getPosCart } from "../../../../../square-pos"
import { actorId, handle } from "../../../../../api/admin/square-pos/http"

/** GET /admin/square-pos/carts/:id */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => handle(res, async () => ({ cart: await getPosCart(req.scope, actorId(req), req.params.id as string) }))
